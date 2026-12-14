"use client";

import { Badge } from "@/components/ui/primitives";
import { formatEngineLabel } from "@/lib/labels";
import type { UserStatsResponse } from "@/types/game";

export interface StatsPanelProps {
  stats: UserStatsResponse | null;
}

export function StatsPanel({ stats }: StatsPanelProps) {
  if (!stats || stats.total_games === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-6 text-center text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
        Chưa có ván đấu với máy nào kết thúc để thống kê.
      </div>
    );
  }

  const winRate =
    stats.total_games > 0 ? Math.round((stats.wins / stats.total_games) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Elo ước lượng
          </span>
          <span className="mt-0.5 block font-mono text-base font-bold text-sky-600 dark:text-sky-400">
            {stats.estimated_elo}
          </span>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Tỉ lệ thắng
          </span>
          <span className="mt-0.5 block font-mono text-base font-bold text-slate-900 dark:text-slate-100">
            {winRate}% ({stats.total_games} ván)
          </span>
        </div>
        <div className="col-span-2 flex flex-wrap gap-1.5 pt-1">
          <Badge tone="success">Thắng: {stats.wins}</Badge>
          <Badge tone="warning">Hòa: {stats.draws}</Badge>
          <Badge tone="error">Thua: {stats.losses}</Badge>
        </div>
      </div>

      {stats.by_engine.length > 0 && (
        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
          <ul className="divide-y divide-slate-200/80 text-xs dark:divide-slate-800/80">
            {stats.by_engine.map((item) => (
              <li
                key={`${item.engine}-${item.elo ?? "default"}`}
                className="flex items-center justify-between gap-2 px-3 py-2"
              >
                <div>
                  <span className="block font-medium text-slate-800 dark:text-slate-200">
                    {formatEngineLabel(item.engine, item.elo)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {item.wins}T · {item.draws}H · {item.losses}B
                  </span>
                </div>
                <Badge tone={item.win_rate >= 50 ? "success" : "neutral"}>
                  {item.win_rate}%
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
