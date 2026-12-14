import type { GameStateResponse, GameStatus, GameSummaryItem } from "@/types/game";

export const STATUS_LABELS: Record<GameStatus, string> = {
  ongoing: "Đang diễn ra",
  checkmate: "Chiếu hết",
  stalemate: "Hòa — Hết nước đi",
  draw_insufficient_material: "Hòa — Thiếu lực lượng",
  draw_fifty_moves: "Hòa — Luật 50 nước",
  draw_repetition: "Hòa — Lặp 3 lần",
  timeout: "Hết giờ",
};

export function formatEngineLabel(engine: string | null | undefined, elo?: number | null): string {
  if (!engine) {
    return "2 người";
  }
  if (engine === "stockfish") {
    return elo ? `Stockfish 17 (Elo ${elo})` : "Stockfish 17";
  }
  if (engine === "minimax") {
    return "Minimax";
  }
  return engine;
}

export function formatGameOutcomeTitle(game: GameStateResponse): string {
  if (game.status === "checkmate") {
    const winner = game.result === "1-0" ? "Trắng thắng" : "Đen thắng";
    return `${winner} — Chiếu hết`;
  }
  if (game.status === "timeout") {
    const winner = game.result === "1-0" ? "Trắng thắng" : "Đen thắng";
    return `${winner} — Hết giờ`;
  }
  return STATUS_LABELS[game.status];
}

export function formatClockTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatSavedGameResult(item: GameSummaryItem): {
  label: string;
  tone: "neutral" | "success" | "warning" | "sky";
} {
  if (item.status === "ongoing") {
    return { label: STATUS_LABELS.ongoing, tone: "sky" };
  }
  if (item.status === "checkmate") {
    return {
      label: item.result ? `${item.result} · Chiếu hết` : "Chiếu hết",
      tone: "success",
    };
  }
  return {
    label: item.result ? `${item.result} · ${STATUS_LABELS[item.status]}` : STATUS_LABELS[item.status],
    tone: "warning",
  };
}

export function formatDateTimeVi(isoString?: string | null): string | null {
  if (!isoString) {
    return null;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
