"use client";

import type {
  EngineInfo,
  GameConfig,
  GameMode,
  GameStateResponse,
  GameStatus,
  MoveRecord,
  TurnColor,
} from "@/types/game";

export interface GamePanelProps {
  game: GameStateResponse | null;
  engines: EngineInfo[];
  config: GameConfig;
  isLoading: boolean;
  isSubmitting: boolean;
  isAiThinking: boolean;
  error: string | null;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onNewGame: (overrideConfig?: GameConfig) => void;
  onClearError?: () => void;
}

interface MovePair {
  moveNumber: number;
  white: MoveRecord;
  black?: MoveRecord;
}

function pairMoves(moves: MoveRecord[]): MovePair[] {
  const pairs: MovePair[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      moveNumber: i / 2 + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }
  return pairs;
}

const STATUS_LABELS: Record<GameStatus, string> = {
  ongoing: "Đang diễn ra",
  checkmate: "Chiếu hết",
  stalemate: "Hòa (Hết nước đi)",
  draw_insufficient_material: "Hòa (Thiếu lực lượng)",
  draw_fifty_moves: "Hòa (Luật 50 nước)",
  draw_repetition: "Hòa (Lặp 3 lần)",
};

function getGameOutcomeSummary(game: GameStateResponse): {
  title: string;
  detail: string;
  tone: "win" | "draw";
} | null {
  if (game.status === "ongoing") {
    return null;
  }
  if (game.status === "checkmate") {
    const winner = game.result === "1-0" ? "Trắng thắng" : "Đen thắng";
    return {
      title: `Chiếu hết — ${winner}`,
      detail: `Kết quả: ${game.result ?? ""}`,
      tone: "win",
    };
  }
  return {
    title: STATUS_LABELS[game.status],
    detail: `Kết quả: ${game.result ?? "1/2-1/2"}`,
    tone: "draw",
  };
}

function formatErrorMessage(error: string): string {
  const illegalMatch = error.match(/Illegal move '([a-h][1-8])([a-h][1-8])[qrbn]?'/i);
  if (illegalMatch) {
    return `Nước đi ${illegalMatch[1]} → ${illegalMatch[2]} không đúng luật ở thế cờ hiện tại (kiểm tra hướng đi của quân hoặc vua đang bị chiếu).`;
  }
  if (error.includes("Malformed UCI move")) {
    return "Định dạng nước đi không hợp lệ.";
  }
  if (error.includes("already finished")) {
    return "Ván đấu đã kết thúc. Hãy bấm Ván mới để chơi tiếp.";
  }
  return error;
}

export function GamePanel({
  game,
  engines,
  config,
  isLoading,
  isSubmitting,
  isAiThinking,
  error,
  onUpdateConfig,
  onNewGame,
  onClearError,
}: GamePanelProps) {
  const movePairs = game ? pairMoves(game.moves) : [];
  const outcome = game ? getGameOutcomeSummary(game) : null;
  const showCheckWarning = game !== null && game.status === "ongoing" && game.is_check;
  const selectedEngine = engines.find((item) => item.id === config.engine);
  const eloMin = selectedEngine?.elo_min ?? 1320;
  const eloMax = selectedEngine?.elo_max ?? 3190;

  const statusText = isAiThinking
    ? "Máy đang nghĩ..."
    : isSubmitting
      ? "Đang gửi..."
      : game
        ? STATUS_LABELS[game.status]
        : "";

  return (
    <aside className="flex w-full flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl lg:w-88">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Thiết lập ván đấu</h2>
          <p className="text-xs text-slate-400">
            {config.mode === "pve" ? "Đấu với máy" : "2 người cùng máy"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNewGame()}
          disabled={isLoading || isAiThinking}
          className="cursor-pointer rounded-lg bg-sky-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Đang tạo..." : "Ván mới"}
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-slate-800/80 bg-slate-950/60 p-3 text-sm">
        <div className="grid grid-cols-2 gap-2">
          {(["pve", "pvp"] as const).map((modeOption: GameMode) => (
            <button
              key={modeOption}
              type="button"
              onClick={() => onUpdateConfig({ mode: modeOption })}
              className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                config.mode === modeOption
                  ? "bg-sky-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {modeOption === "pve" ? "Đấu với máy" : "2 người"}
            </button>
          ))}
        </div>

        {config.mode === "pve" && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="engine-select" className="text-xs text-slate-400">
                Engine AI
              </label>
              <select
                id="engine-select"
                value={config.engine}
                onChange={(e) => onUpdateConfig({ engine: e.target.value })}
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                {engines.length === 0 ? (
                  <option value={config.engine}>{config.engine}</option>
                ) : (
                  engines.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["white", "black"] as const).map((color: TurnColor) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onUpdateConfig({ playerColor: color })}
                  className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                    config.playerColor === color
                      ? "bg-slate-200 text-slate-900"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {color === "white" ? "Cầm Trắng" : "Cầm Đen"}
                </button>
              ))}
            </div>

            {selectedEngine?.supports_elo ? (
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <label htmlFor="elo-slider">Độ khó (Elo)</label>
                  <span className="font-mono text-slate-200">{config.elo}</span>
                </div>
                <input
                  id="elo-slider"
                  type="range"
                  min={eloMin}
                  max={eloMax}
                  step={50}
                  value={config.elo}
                  onChange={(e) => onUpdateConfig({ elo: Number(e.target.value) })}
                  className="accent-sky-500"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <label htmlFor="depth-slider">Độ sâu Minimax</label>
                  <span className="font-mono text-slate-200">{config.depth}</span>
                </div>
                <input
                  id="depth-slider"
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={config.depth}
                  onChange={(e) => onUpdateConfig({ depth: Number(e.target.value) })}
                  className="accent-sky-500"
                />
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              Đổi cài đặt xong bấm <strong className="text-slate-300">Ván mới</strong> để áp dụng.
            </p>
          </>
        )}
      </div>

      {game && (
        <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-950/70 p-3 text-sm">
          <div>
            <span className="block text-xs text-slate-400">Lượt đi</span>
            <span className="mt-0.5 inline-flex items-center gap-2 font-medium text-slate-100">
              <span
                className={`h-2.5 w-2.5 rounded-full border border-slate-500 ${
                  game.turn === "white" ? "bg-white" : "bg-slate-800"
                }`}
              />
              {game.turn === "white" ? "Trắng" : "Đen"}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-400">Trạng thái</span>
            <span className="mt-0.5 block font-medium text-slate-100">{statusText}</span>
          </div>
        </div>
      )}

      {showCheckWarning && (
        <div
          role="status"
          className="rounded-lg border border-amber-500/50 bg-amber-950/50 px-3 py-2.5 text-sm font-medium text-amber-200"
        >
          Chiếu tướng! Vua {game.turn === "white" ? "Trắng" : "Đen"} đang bị chiếu.
        </div>
      )}

      {outcome && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-3 text-sm ${
            outcome.tone === "win"
              ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-100"
              : "border-sky-500/50 bg-sky-950/50 text-sky-100"
          }`}
        >
          <p className="font-semibold">{outcome.title}</p>
          <p className="mt-0.5 text-xs opacity-90">{outcome.detail}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-2.5 text-sm text-rose-200"
        >
          <div>
            <p className="font-semibold text-rose-100">Thông báo lỗi</p>
            <p className="mt-0.5 text-xs text-rose-200/90">{formatErrorMessage(error)}</p>
          </div>
          {onClearError && (
            <button
              type="button"
              onClick={onClearError}
              aria-label="Đóng thông báo lỗi"
              className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-rose-200 hover:bg-rose-900/60"
            >
              ✕
            </button>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col">
        <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Lịch sử nước đi
        </h3>
        <div className="max-h-72 min-h-36 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/60 p-2">
          {movePairs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Chưa có nước đi nào.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <tbody>
                {movePairs.map((pair) => (
                  <tr key={pair.moveNumber} className="border-b border-slate-900/80 last:border-0">
                    <td className="w-10 px-2 py-1.5 text-slate-500">{pair.moveNumber}.</td>
                    <td className="px-2 py-1.5 font-mono text-slate-100">{pair.white.san}</td>
                    <td className="px-2 py-1.5 font-mono text-slate-300">
                      {pair.black?.san ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </aside>
  );
}
