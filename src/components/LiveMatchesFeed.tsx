import { ArrowUpRight, Pause, Play, Radio, Zap } from "lucide-react";
import type { IccMatch, MatchFormat, PredictionResult } from "../types/cricket";
import { getTeamMeta } from "../utils/cricketEngine";

interface LiveMatchesFeedProps {
  matches: IccMatch[];
  changedIds: string[];
  activeFilter: "ALL" | MatchFormat;
  onFilterChange: (fmt: "ALL" | MatchFormat) => void;
  autoPoll: boolean;
  onToggleAutoPoll: () => void;
  countdownSec: number;
  streamConnected: boolean;
  sourceLabel: string;
  feedError?: string | null;
  lastSyncedAt: string;
  cardPredictions: Record<string, PredictionResult>;
  onPredictCard: (match: IccMatch) => void;
  onLoadIntoPlayground: (match: IccMatch) => void;
}

const FORMAT_FILTERS: Array<{ value: "ALL" | MatchFormat; label: string }> = [
  { value: "ALL", label: "All Formats" },
  { value: "T20I", label: "T20I" },
  { value: "ODI", label: "ODI" },
  { value: "TEST", label: "Test" },
];

export function LiveMatchesFeed({
  matches,
  changedIds,
  activeFilter,
  onFilterChange,
  autoPoll,
  onToggleAutoPoll,
  countdownSec,
  streamConnected,
  sourceLabel,
  feedError,
  lastSyncedAt,
  cardPredictions,
  onPredictCard,
  onLoadIntoPlayground,
}: LiveMatchesFeedProps) {
  const filteredMatches = matches.filter((m) =>
    activeFilter === "ALL" ? true : m.format === activeFilter
  );

  const formattedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "";

  return (
    <section id="live-feed" className="mb-8 scroll-mt-20">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
            Official ICC Live Matches
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
              {streamConnected && autoPoll ? (
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              ) : (
                <Radio className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              )}
              <span>{streamConnected ? sourceLabel : "Reconnecting stream..."}</span>
            </span>
            {formattedTime && (
              <>
                <span aria-hidden="true">·</span>
                <span>Updated {formattedTime}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleAutoPoll}
            aria-pressed={autoPoll}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              autoPoll
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                : "border-white/15 bg-[#0b0d14] text-slate-300 hover:border-white/30"
            }`}
          >
            {autoPoll ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Auto-Sync ({countdownSec}s)</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stream Paused</span>
              </>
            )}
          </button>

          <div
            role="group"
            aria-label="Filter matches by ICC format"
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d14] p-1"
          >
            {FORMAT_FILTERS.map((item) => {
              const active = activeFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onFilterChange(item.value)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-cyan-400 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {feedError && (
        <div
          role="status"
          className="mb-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200"
        >
          {feedError}
        </div>
      )}

      {filteredMatches.length === 0 ? (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0d14] p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-white">
              No official ICC {activeFilter} fixtures in the current feed.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Switch back to All Formats to inspect live WTC Tests and bilateral series.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFilterChange("ALL")}
            className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-400/20 cursor-pointer whitespace-nowrap shrink-0"
          >
            Show All Formats
          </button>
        </div>
      ) : (
        <div
          data-testid="matches-feed"
          className={
            filteredMatches.length <= 3
              ? "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              : "matches-scroll grid grid-flow-col auto-cols-[minmax(310px,350px)] gap-4 overflow-x-auto pb-3"
          }
        >
          {filteredMatches.map((m) => {
            const metaA = getTeamMeta(m.teamA);
            const metaB = getTeamMeta(m.teamB);
            const pred = cardPredictions[m.id];
            const isChanged = changedIds.includes(m.id);

            return (
              <article
                key={m.id}
                data-testid={`match-card-${m.id}`}
                className={`flex flex-col justify-between gap-3 rounded-xl border bg-[#0b0d14] p-4 transition-colors duration-200 ${
                  isChanged
                    ? "border-emerald-400 ring-1 ring-emerald-400/40"
                    : "border-white/10 hover:border-cyan-400/45"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-cyan-300">
                      {m.format}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider ${
                        m.status === "LIVE"
                          ? "text-amber-400"
                          : m.status === "RECENT"
                          ? "text-emerald-400"
                          : "text-slate-300"
                      }`}
                    >
                      {m.status === "LIVE" && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse"
                          aria-hidden="true"
                        />
                      )}
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-xs text-slate-400" title={m.series}>
                    {m.series}
                  </p>
                </div>

                <div className="space-y-2 border-y border-white/5 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold text-white">
                    <span className="flex items-center gap-2 truncate">
                      <span aria-hidden="true">{metaA.flag}</span>
                      <span className="truncate">{m.teamA}</span>
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-200 tabular-nums shrink-0">
                      {m.scoreA}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold text-white">
                    <span className="flex items-center gap-2 truncate">
                      <span aria-hidden="true">{metaB.flag}</span>
                      <span className="truncate">{m.teamB}</span>
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-200 tabular-nums shrink-0">
                      {m.scoreB}
                    </span>
                  </div>
                </div>

                <p className="min-h-[20px] text-xs font-medium text-cyan-300 line-clamp-2">
                  {m.summary}
                </p>

                {pred && (
                  <div
                    data-testid={`card-pred-${m.id}`}
                    className="rounded-lg border border-emerald-500/30 bg-[#07090f] p-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-xs font-bold tabular-nums">
                      <span className="text-emerald-400">
                        {metaA.code} {pred.teamAProb}%
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {pred.confidence} Conf.
                      </span>
                      <span className="text-cyan-400">
                        {pred.teamBProb}% {metaB.code}
                      </span>
                    </div>
                    <div className="mb-1.5 flex h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="bg-emerald-400 transition-all duration-300"
                        style={{ width: `${pred.teamAProb}%` }}
                      />
                      <div
                        className="bg-cyan-400 transition-all duration-300"
                        style={{ width: `${pred.teamBProb}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{pred.topDriver}</p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="truncate text-xs text-slate-400" title={m.venue}>
                    {m.venue}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadIntoPlayground(m)}
                      aria-label={`Load ${m.teamA} vs ${m.teamB} into Predictor Playground`}
                      title="Load into Predictor Playground"
                      className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white cursor-pointer"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Load</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPredictCard(m)}
                      aria-label={`Predict ${m.teamA} vs ${m.teamB}`}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-400/10 px-2.5 py-1.5 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-400 hover:text-slate-950 cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Predict</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
