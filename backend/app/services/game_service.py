from typing import cast
from uuid import uuid4

import chess
import chess.pgn
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from app.models.chess_models import GameModel, MoveModel
from app.schemas.game import (
    EngineStatsItem,
    GameMode,
    GameResult,
    GameReviewResponse,
    GameStateResponse,
    GameStatus,
    GameSummaryItem,
    MoveRecord,
    TurnColor,
    UserStatsResponse,
)
from app.services.engine_registry import create_engine, is_registered_engine
from app.services.review_service import review_game_stockfish


class GameNotFoundError(Exception):
    """Raised when a requested game ID does not exist."""


class InvalidFenError(Exception):
    """Raised when a provided FEN string is invalid."""


class GameAlreadyOverError(Exception):
    """Raised when a move is attempted on a finished game."""


class InvalidMoveError(Exception):
    """Raised when a move is malformed or illegal in the current position."""


class UnsupportedEngineError(Exception):
    """Raised when a requested engine ID is not registered."""


def _resolve_status(board: chess.Board) -> tuple[GameStatus, GameResult]:
    """Determine the current game status and result from a python-chess Board."""
    if board.is_checkmate():
        winner: GameResult = "1-0" if board.turn == chess.BLACK else "0-1"
        return "checkmate", winner
    if board.is_stalemate():
        return "stalemate", "1/2-1/2"
    if board.is_insufficient_material():
        return "draw_insufficient_material", "1/2-1/2"
    if board.is_fifty_moves():
        return "draw_fifty_moves", "1/2-1/2"
    if board.is_repetition(3):
        return "draw_repetition", "1/2-1/2"
    return "ongoing", None


def _resolve_game_status(
    game_model: GameModel, board: chess.Board
) -> tuple[GameStatus, GameResult]:
    """Resolve effective status, respecting persisted non-board terminal states like timeout."""
    if game_model.status == "timeout":
        return "timeout", cast(GameResult, game_model.result)
    return _resolve_status(board)


def _replay_board(game_model: GameModel) -> chess.Board:
    """Reconstruct a python-chess Board with full move history from DB."""
    board = chess.Board(game_model.initial_fen)
    for move_model in game_model.moves:
        board.push(chess.Move.from_uci(move_model.uci))
    return board


def _build_state_response(
    game_model: GameModel,
    board: chess.Board,
    *,
    last_move: str | None = None,
    san: str | None = None,
    ai_move: str | None = None,
) -> GameStateResponse:
    """Serialize a GameModel and Board into a GameStateResponse."""
    status, result = _resolve_game_status(game_model, board)
    turn: TurnColor = "white" if board.turn == chess.WHITE else "black"
    legal_moves = [] if status != "ongoing" else [move.uci() for move in board.legal_moves]
    moves = [MoveRecord(uci=m.uci, san=m.san, fen_after=m.fen_after) for m in game_model.moves]
    return GameStateResponse(
        game_id=game_model.id,
        fen=board.fen(),
        initial_fen=game_model.initial_fen,
        turn=turn,
        status=status,
        result=result,
        is_check=board.is_check(),
        legal_moves=legal_moves,
        moves=moves,
        mode=cast(GameMode, game_model.mode),
        player_color=cast(TurnColor, game_model.player_color),
        engine=game_model.engine,
        elo=game_model.elo,
        time_control_seconds=game_model.time_control_seconds,
        last_move=last_move,
        san=san,
        ai_move=ai_move,
    )


class GameService:
    """Service managing persisted chess games and rule validation via python-chess."""

    def __init__(
        self,
        default_think_time_ms: int = 1000,
        stockfish_path: str = "/usr/local/bin/stockfish",
    ) -> None:
        self._default_think_time_ms = default_think_time_ms
        self._stockfish_path = stockfish_path

    def create_game(
        self,
        db: Session,
        *,
        fen: str | None = None,
        think_time_ms: int | None = None,
        time_control_seconds: int | None = None,
        mode: GameMode = "pvp",
        player_color: TurnColor = "white",
        engine: str = "stockfish",
        elo: int | None = None,
        depth: int | None = None,
        user_id: str | None = None,
    ) -> GameStateResponse:
        """Create and persist a new game from the starting position or an optional FEN."""
        try:
            board = chess.Board(fen) if fen is not None else chess.Board()
        except ValueError as exc:
            raise InvalidFenError(f"Invalid FEN string: {fen}") from exc

        if not board.is_valid():
            raise InvalidFenError(f"Illegal board position in FEN: {fen}")

        if mode == "pve" and not is_registered_engine(engine):
            raise UnsupportedEngineError(f"Engine '{engine}' is not available.")

        status, result = _resolve_status(board)
        initial_fen = board.fen()
        game_model = GameModel(
            id=str(uuid4()),
            user_id=user_id,
            initial_fen=initial_fen,
            current_fen=initial_fen,
            mode=mode,
            player_color=player_color,
            engine=engine if mode == "pve" else None,
            elo=elo if mode == "pve" else None,
            depth=depth if mode == "pve" else None,
            think_time_ms=think_time_ms or self._default_think_time_ms,
            time_control_seconds=time_control_seconds,
            status=status,
            result=result,
        )
        db.add(game_model)
        db.commit()
        db.refresh(game_model)
        return _build_state_response(game_model, board)

    def get_game(self, db: Session, game_id: str) -> GameStateResponse:
        """Return the current state of an existing game."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        last = game_model.moves[-1] if game_model.moves else None
        return _build_state_response(
            game_model,
            board,
            last_move=last.uci if last else None,
            san=last.san if last else None,
        )

    def list_games(
        self,
        db: Session,
        *,
        user_id: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> list[GameSummaryItem]:
        """List saved games ordered from newest to oldest."""
        stmt = (
            select(GameModel)
            .options(selectinload(GameModel.moves))
            .order_by(desc(GameModel.created_at))
            .limit(limit)
            .offset(offset)
        )
        if user_id is not None:
            stmt = stmt.where(GameModel.user_id == user_id)

        rows = db.scalars(stmt).all()
        return [
            GameSummaryItem(
                game_id=row.id,
                mode=cast(GameMode, row.mode),
                player_color=cast(TurnColor, row.player_color),
                engine=row.engine,
                elo=row.elo,
                time_control_seconds=row.time_control_seconds,
                status=cast(GameStatus, row.status),
                result=cast(GameResult, row.result),
                move_count=len(row.moves),
                created_at=row.created_at,
            )
            for row in rows
        ]

    def export_pgn(self, db: Session, game_id: str) -> str:
        """Export a persisted game as a standard PGN string."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        pgn_game = chess.pgn.Game.from_board(board)
        pgn_game.headers["Event"] = "Chess AI Web Game"
        pgn_game.headers["Date"] = game_model.created_at.strftime("%Y.%m.%d")
        if game_model.mode == "pve":
            ai_label = f"{game_model.engine or 'AI'}"
            if game_model.elo is not None:
                ai_label = f"{ai_label} (Elo {game_model.elo})"
            if game_model.player_color == "white":
                pgn_game.headers["White"] = "Player"
                pgn_game.headers["Black"] = ai_label
            else:
                pgn_game.headers["White"] = ai_label
                pgn_game.headers["Black"] = "Player"
        else:
            pgn_game.headers["White"] = "Player 1"
            pgn_game.headers["Black"] = "Player 2"

        pgn_game.headers["Result"] = game_model.result or "*"
        return str(pgn_game)

    def make_move(self, db: Session, game_id: str, uci_move: str) -> GameStateResponse:
        """Validate, apply, and persist a UCI move."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        san, normalized = self._apply_uci_move(db, game_model, board, uci_move)
        return _build_state_response(game_model, board, last_move=normalized, san=san)

    def make_ai_move(
        self,
        db: Session,
        game_id: str,
        *,
        engine: str | None = None,
        elo: int | None = None,
        depth: int | None = None,
        think_time_ms: int | None = None,
    ) -> GameStateResponse:
        """Request a move from the selected AI engine and persist it."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        status, _ = _resolve_game_status(game_model, board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_id} is already finished ({status}).")

        engine_id = engine or game_model.engine or "stockfish"
        if not is_registered_engine(engine_id):
            raise UnsupportedEngineError(f"Engine '{engine_id}' is not available.")

        resolved_elo = elo if elo is not None else game_model.elo
        resolved_depth = depth if depth is not None else game_model.depth
        resolved_time = think_time_ms or game_model.think_time_ms

        ai_engine = create_engine(
            engine_id,
            stockfish_path=self._stockfish_path,
            elo=resolved_elo,
            depth=resolved_depth,
        )
        try:
            selected_uci = ai_engine.get_move(board.fen(), resolved_time)
        finally:
            close_fn = getattr(ai_engine, "close", None)
            if callable(close_fn):
                close_fn()

        san, normalized = self._apply_uci_move(db, game_model, board, selected_uci)
        return _build_state_response(
            game_model,
            board,
            last_move=normalized,
            san=san,
            ai_move=normalized,
        )

    def _apply_uci_move(
        self,
        db: Session,
        game_model: GameModel,
        board: chess.Board,
        uci_move: str,
    ) -> tuple[str, str]:
        status, _ = _resolve_game_status(game_model, board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_model.id} is already finished ({status}).")

        normalized = uci_move.strip().lower()
        try:
            move = chess.Move.from_uci(normalized)
        except ValueError as exc:
            raise InvalidMoveError(f"Malformed UCI move: {uci_move}") from exc

        if move not in board.legal_moves:
            raise InvalidMoveError(f"Illegal move '{normalized}' for current position.")

        san = board.san(move)
        board.push(move)
        new_status, new_result = _resolve_status(board)
        new_fen = board.fen()

        move_model = MoveModel(
            game_id=game_model.id,
            ply=len(game_model.moves) + 1,
            uci=normalized,
            san=san,
            fen_after=new_fen,
        )
        game_model.moves.append(move_model)
        game_model.current_fen = new_fen
        game_model.status = new_status
        game_model.result = new_result
        db.add(move_model)
        db.commit()
        db.refresh(game_model)
        return san, normalized

    def undo_move(self, db: Session, game_id: str) -> GameStateResponse:
        """Undo the last move (1 ply in PvP, or back to the player's turn in PvE)."""
        game_model = self._get_game_model(db, game_id)
        if not game_model.moves:
            raise InvalidMoveError("No moves to undo.")

        board_before = _replay_board(game_model)
        current_turn: TurnColor = "white" if board_before.turn == chess.WHITE else "black"
        plies_to_remove = 1
        if (
            game_model.mode == "pve"
            and current_turn == game_model.player_color
            and len(game_model.moves) >= 2
        ):
            plies_to_remove = 2

        for _ in range(plies_to_remove):
            removed = game_model.moves.pop()
            db.delete(removed)

        board_after = _replay_board(game_model)
        status, result = _resolve_status(board_after)
        game_model.current_fen = board_after.fen()
        game_model.status = status
        game_model.result = result
        db.commit()
        db.refresh(game_model)

        last = game_model.moves[-1] if game_model.moves else None
        return _build_state_response(
            game_model,
            board_after,
            last_move=last.uci if last else None,
            san=last.san if last else None,
        )

    def timeout_game(self, db: Session, game_id: str, loser: TurnColor) -> GameStateResponse:
        """Mark an ongoing game as finished due to time expiration."""
        game_model = self._get_game_model(db, game_id)
        board = _replay_board(game_model)
        status, _ = _resolve_game_status(game_model, board)
        if status != "ongoing":
            raise GameAlreadyOverError(f"Game {game_id} is already finished ({status}).")

        game_model.status = "timeout"
        game_model.result = "0-1" if loser == "white" else "1-0"
        db.commit()
        db.refresh(game_model)
        last = game_model.moves[-1] if game_model.moves else None
        return _build_state_response(
            game_model,
            board,
            last_move=last.uci if last else None,
            san=last.san if last else None,
        )

    def fork_game(
        self,
        db: Session,
        game_id: str,
        *,
        ply: int,
        mode: GameMode | None = None,
        player_color: TurnColor | None = None,
        engine: str | None = None,
        elo: int | None = None,
        depth: int | None = None,
        time_control_seconds: int | None = None,
        user_id: str | None = None,
    ) -> GameStateResponse:
        """Create a new game branched from an existing game at the given ply."""
        source = self._get_game_model(db, game_id)
        if ply < 0 or ply > len(source.moves):
            raise InvalidMoveError(f"Invalid ply {ply} for game with {len(source.moves)} moves.")

        resolved_mode = cast(GameMode, mode or source.mode)
        resolved_color = cast(TurnColor, player_color or source.player_color)
        resolved_engine = engine or source.engine or "stockfish"
        if resolved_mode == "pve" and not is_registered_engine(resolved_engine):
            raise UnsupportedEngineError(f"Engine '{resolved_engine}' is not available.")

        board = chess.Board(source.initial_fen)
        copied_moves = source.moves[:ply]
        for move_model in copied_moves:
            board.push(chess.Move.from_uci(move_model.uci))

        status, result = _resolve_status(board)
        new_game_id = str(uuid4())
        new_game = GameModel(
            id=new_game_id,
            user_id=user_id if user_id is not None else source.user_id,
            initial_fen=source.initial_fen,
            current_fen=board.fen(),
            mode=resolved_mode,
            player_color=resolved_color,
            engine=resolved_engine if resolved_mode == "pve" else None,
            elo=(elo if elo is not None else source.elo) if resolved_mode == "pve" else None,
            depth=(depth if depth is not None else source.depth)
            if resolved_mode == "pve"
            else None,
            think_time_ms=source.think_time_ms,
            time_control_seconds=(
                time_control_seconds
                if time_control_seconds is not None
                else source.time_control_seconds
            ),
            status=status,
            result=result,
        )
        for item in copied_moves:
            new_game.moves.append(
                MoveModel(
                    game_id=new_game_id,
                    ply=item.ply,
                    uci=item.uci,
                    san=item.san,
                    fen_after=item.fen_after,
                )
            )
        db.add(new_game)
        db.commit()
        db.refresh(new_game)
        last = new_game.moves[-1] if new_game.moves else None
        return _build_state_response(
            new_game,
            board,
            last_move=last.uci if last else None,
            san=last.san if last else None,
        )

    def review_game(self, db: Session, game_id: str) -> GameReviewResponse:
        """Analyze all moves of a persisted game using Stockfish."""
        game_model = self._get_game_model(db, game_id)
        return review_game_stockfish(
            game_model.id,
            game_model.initial_fen,
            list(game_model.moves),
            self._stockfish_path,
        )

    def get_user_stats(
        self,
        db: Session,
        *,
        user_id: str | None = None,
    ) -> UserStatsResponse:
        """Aggregate W/D/L statistics and estimated Elo from finished games."""
        stmt = (
            select(GameModel)
            .where(GameModel.status != "ongoing", GameModel.result.is_not(None))
            .order_by(GameModel.created_at.asc())
        )
        if user_id is not None:
            stmt = stmt.where(GameModel.user_id == user_id)

        rows = db.scalars(stmt).all()
        total_wins = 0
        total_draws = 0
        total_losses = 0
        estimated_elo = 1200
        buckets: dict[tuple[str, int | None], dict[str, int]] = {}

        for row in rows:
            if row.mode != "pve" or row.result not in ("1-0", "0-1", "1/2-1/2"):
                continue

            if row.result == "1/2-1/2":
                outcome = "draw"
                score = 0.5
                total_draws += 1
            elif (row.player_color == "white" and row.result == "1-0") or (
                row.player_color == "black" and row.result == "0-1"
            ):
                outcome = "win"
                score = 1.0
                total_wins += 1
            else:
                outcome = "loss"
                score = 0.0
                total_losses += 1

            default_elo = 1400 if row.engine == "minimax" else 1500
            opp_elo = row.elo if row.elo is not None else default_elo
            expected = 1.0 / (1.0 + 10.0 ** ((opp_elo - estimated_elo) / 400.0))
            estimated_elo = max(400, min(3200, round(estimated_elo + 32.0 * (score - expected))))

            key = (row.engine or "unknown", row.elo)
            if key not in buckets:
                buckets[key] = {"wins": 0, "draws": 0, "losses": 0}
            if outcome == "win":
                buckets[key]["wins"] += 1
            elif outcome == "draw":
                buckets[key]["draws"] += 1
            else:
                buckets[key]["losses"] += 1

        by_engine: list[EngineStatsItem] = []
        for (eng, elo_val), counts in sorted(
            buckets.items(), key=lambda item: (item[0][0], item[0][1] or 0)
        ):
            g_count = counts["wins"] + counts["draws"] + counts["losses"]
            win_rate = round((counts["wins"] / g_count) * 100, 1) if g_count > 0 else 0.0
            by_engine.append(
                EngineStatsItem(
                    engine=eng,
                    elo=elo_val,
                    games=g_count,
                    wins=counts["wins"],
                    draws=counts["draws"],
                    losses=counts["losses"],
                    win_rate=win_rate,
                )
            )

        return UserStatsResponse(
            total_games=total_wins + total_draws + total_losses,
            wins=total_wins,
            draws=total_draws,
            losses=total_losses,
            estimated_elo=estimated_elo,
            by_engine=by_engine,
        )

    def _get_game_model(self, db: Session, game_id: str) -> GameModel:
        stmt = (
            select(GameModel).options(selectinload(GameModel.moves)).where(GameModel.id == game_id)
        )
        game_model = db.scalar(stmt)
        if game_model is None:
            raise GameNotFoundError(f"Game '{game_id}' not found.")
        return game_model
