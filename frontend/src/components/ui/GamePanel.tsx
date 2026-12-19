"use client";

import { Badge, Button, Card, SegmentedControl } from "@/components/ui/primitives";
import { STATUS_LABELS, formatEngineLabel, formatGameOutcomeTitle } from "@/lib/labels";
import type {
  EngineInfo,
  GameConfig,
  GameMode,
  GameStateResponse,
  TurnColor,
} from "@/types/game";

export interface GamePanelProps {
  game: GameStateResponse | null;
  engines: EngineInfo[];
  config: GameConfig;
  isLoading: boolean;
  isSubmitting: boolean;
  isAiThinking: boolean;
  canUndo?: boolean;
  onUpdateConfig: (patch: Partial<GameConfig>) => void;
  onNewGame: (overrideConfig?: GameConfig) => void;
  onRequestStopGame?: () => void;
  onUndo?: () => void;
}

function hasConfigChanged(config: GameConfig, game: GameStateResponse | null): boolean {
  if (!game) {
    return false;
  }
  if (config.mode !== game.mode) {
    return true;
  }
  if (config.mode === "pve") {
    if (config.playerColor !== game.player_color) {
      return true;
    }
    if (config.engine !== (game.engine ?? "stockfish")) {
      return true;
    }
    if (config.engine === "stockfish" && config.elo !== (game.elo ?? 1500)) {
      return true;
    }
  }
  return false;
}

export function GamePanel({
  game,
  engines,
  config,
  isLoading,
  isSubmitting,
  isAiThinking,
  canUndo = false,
  onUpdateConfig,
  onNewGame,
  onRequestStopGame,
  onUndo,
}: GamePanelProps) {
  const isOngoing = game !== null && game.status === "ongoing";
  const showCheckWarning = isOngoing && game.is_check;
  const isSettingsLocked = isOngoing;
  const configDirty = isOngoing && hasConfigChanged(config, game);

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

  const handlePrimaryClick = () => {
    if (isOngoing && onRequestStopGame) {
      onRequestStopGame();
      return;
    }
    onNewGame();
  };

  return (
    <aside className="flex w-full flex-col gap-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Ván hiện tại
          </h2>
          <div className="flex items-center gap-1.5">
            {onUndo && game && (
              <Button
                variant="secondary"
                size="md"
                onClick={onUndo}
                disabled={!canUndo || isLoading || isSubmitting || isAiThinking}
                title="Đi lại nước vừa đi"
              >
                Đi lại
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              onClick={handlePrimaryClick}
              disabled={isLoading || isAiThinking}
            >
              {isLoading ? "Đang tạo..." : isOngoing ? "Ván mới" : "Bắt đầu"}
            </Button>
          </div>
        </div>

        {!game && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-300">
            Hãy chọn chế độ, engine và màu quân bên dưới rồi bấm{" "}
            <strong className="text-sky-600 dark:text-sky-400">Bắt đầu</strong> để chơi.
          </div>
        )}

        {isOngoing && (
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-100 p-3 text-xs dark:bg-slate-950/70">
            <div>
              <span className="block font-medium text-slate-600 dark:text-slate-400">Chế độ</span>
              <span className="mt-0.5 block font-medium text-slate-900 dark:text-slate-100">
                {game.mode === "pve"
                  ? formatEngineLabel(game.engine, game.elo)
                  : "2 người cùng máy"}
              </span>
            </div>
            <div>
              <span className="block font-medium text-slate-600 dark:text-slate-400">Lượt đi</span>
              <span className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                <span
                  className={`h-2.5 w-2.5 rounded-full border border-slate-500 ${
                    game.turn === "white" ? "bg-white" : "bg-slate-800"
                  }`}
                />
                {game.turn === "white" ? "Trắng" : "Đen"}
              </span>
            </div>
            {game.mode === "pve" && (
              <div>
                <span className="block font-medium text-slate-600 dark:text-slate-400">
                  Màu quân
                </span>
                <span className="mt-0.5 block font-medium text-slate-900 dark:text-slate-100">
                  {game.player_color === "white" ? "Cầm Trắng" : "Cầm Đen"}
                </span>
              </div>
            )}
            <div>
              <span className="block font-medium text-slate-600 dark:text-slate-400">
                Trạng thái
              </span>
              <span className="mt-0.5 block font-medium text-slate-900 dark:text-slate-100">
                {statusText}
              </span>
            </div>
          </div>
        )}

        {game && !isOngoing && (
          <div
            role="status"
            className="rounded-lg border border-slate-200 bg-slate-100/80 px-3.5 py-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{formatGameOutcomeTitle(game)}</p>
              {game.result && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    game.status === "checkmate"
                      ? "border border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : "border border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400"
                  }`}
                >
                  {game.result}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Kết quả: {game.result ?? ""}
            </p>
          </div>
        )}

        {showCheckWarning && (
          <div
            role="status"
            className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-amber-400"
          >
            Chiếu tướng! Vua {game.turn === "white" ? "Trắng" : "Đen"} đang bị chiếu.
          </div>
        )}
      </Card>

      <Card className="p-5 dark:bg-slate-900/60">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isOngoing ? "Cài đặt ván mới" : "Cài đặt trận đấu"}
            </h3>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Áp dụng khi bấm {isOngoing ? "Ván mới" : "Bắt đầu"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {configDirty && !isSettingsLocked && <Badge tone="sky">Đã thay đổi</Badge>}
            {isSettingsLocked && <Badge tone="warning">Đang khóa trong ván</Badge>}
          </div>
        </div>

        <div className="space-y-5 text-sm">
          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Chế độ chơi
            </span>
            <SegmentedControl<GameMode>
              ariaLabel="Chế độ chơi"
              className="w-full"
              disabled={isSettingsLocked}
              value={config.mode}
              onChange={(modeOption) => onUpdateConfig({ mode: modeOption })}
              options={[
                { value: "pve", label: "Đấu với máy" },
                { value: "pvp", label: "2 người" },
              ]}
            />
          </div>

          {config.mode === "pve" && (
            <>
              <div>
                <label
                  htmlFor="engine-select"
                  className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  Engine AI
                </label>
                <select
                  id="engine-select"
                  disabled={isSettingsLocked}
                  value={config.engine}
                  onChange={(e) => onUpdateConfig({ engine: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-900 dark:disabled:text-slate-400"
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

              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Màu quân
                </span>
                <SegmentedControl<TurnColor>
                  ariaLabel="Màu quân người chơi"
                  className="w-full"
                  disabled={isSettingsLocked}
                  value={config.playerColor}
                  onChange={(color) => onUpdateConfig({ playerColor: color })}
                  options={[
                    { value: "white", label: "Cầm Trắng" },
                    { value: "black", label: "Cầm Đen" },
                  ]}
                />
              </div>

              {selectedEngine?.supports_elo ? (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="elo-slider"
                      className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                    >
                      Độ khó (Elo)
                    </label>
                    <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {config.elo}
                    </span>
                  </div>
                  <input
                    id="elo-slider"
                    type="range"
                    disabled={isSettingsLocked}
                    min={eloMin}
                    max={eloMax}
                    step={50}
                    value={config.elo}
                    onChange={(e) => onUpdateConfig({ elo: Number(e.target.value) })}
                    className="w-full cursor-pointer accent-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <div className="mt-1 flex justify-between font-mono text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>{eloMin}</span>
                    <span>{eloMax}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="depth-slider"
                      className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                    >
                      Độ sâu Minimax
                    </label>
                    <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {config.depth}
                    </span>
                  </div>
                  <input
                    id="depth-slider"
                    type="range"
                    list="minimax-depth-ticks"
                    disabled={isSettingsLocked}
                    min={1}
                    max={4}
                    step={1}
                    value={config.depth}
                    onChange={(e) => onUpdateConfig({ depth: Number(e.target.value) })}
                    className="w-full cursor-pointer accent-sky-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <datalist id="minimax-depth-ticks">
                    <option value="1" />
                    <option value="2" />
                    <option value="3" />
                    <option value="4" />
                  </datalist>
                  <div className="mt-1.5 flex justify-between px-2 font-mono text-xs font-medium text-slate-600 dark:text-slate-400">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`flex flex-col items-center gap-0.5 ${
                          config.depth === step ? "text-sky-600 dark:text-sky-400" : ""
                        }`}
                      >
                        <span aria-hidden="true" className="h-1.5 w-px bg-slate-300 dark:bg-slate-600" />
                        <span>{step}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Thời gian mỗi bên
            </span>
            <SegmentedControl<string>
              ariaLabel="Thời gian mỗi bên"
              className="w-full"
              disabled={isSettingsLocked}
              value={config.timeControlSeconds ? String(config.timeControlSeconds) : "none"}
              onChange={(val) =>
                onUpdateConfig({
                  timeControlSeconds: val === "none" ? null : Number(val),
                })
              }
              options={[
                { value: "none", label: "Vô hạn" },
                { value: "180", label: "3 phút" },
                { value: "300", label: "5 phút" },
                { value: "600", label: "10 phút" },
              ]}
            />
          </div>
        </div>
      </Card>
    </aside>
  );
}
