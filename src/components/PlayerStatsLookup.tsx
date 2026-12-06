import { useEffect, useState } from "react";
import { Search, AlertCircle } from "lucide-react";
import { PLAYER_DB, QUICK_PLAYERS } from "../data/seedData";
import type { MatchFormat, PlayerProfile } from "../types/cricket";

export function PlayerStatsLookup() {
  const [query, setQuery] = useState("Jasprit Bumrah");
  const [player, setPlayer] = useState<PlayerProfile>(PLAYER_DB["jasprit bumrah"]);
  const [activeTab, setActiveTab] = useState<MatchFormat>("TEST");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const performLookup = async (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;

    setQuery(trimmed);
    setErrorMsg(null);
    setImageFailed(false);

    const localKey = Object.keys(PLAYER_DB).find(
      (k) => k === trimmed.toLowerCase() || PLAYER_DB[k].name.toLowerCase() === trimmed.toLowerCase()
    );

    if (localKey) {
      setPlayer(PLAYER_DB[localKey]);
      setActiveTab("TEST");
    } else {
      setLoading(true);
    }

    try {
      const res = await fetch(`/api/players/lookup?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        if (!localKey) {
          setErrorMsg(data.error || `No profile found for "${trimmed}".`);
        }
        return;
      }
      const profile = data as PlayerProfile;
      setPlayer(profile);
      setImageFailed(false);
      const availableTabs = (["TEST", "ODI", "T20I"] as MatchFormat[]).filter(
        (fmt) => String(profile.stats[fmt]?.matches || "0") !== "0"
      );
      setActiveTab(availableTabs[0] || "ODI");
    } catch {
      if (!localKey) {
        setErrorMsg("Unable to reach the player lookup service. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void performLookup("Jasprit Bumrah");
  }, []);

  const currentStats = player.stats[activeTab] || player.stats.ODI || player.stats.TEST;

  return (
    <section
      id="player-lookup"
      className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#0b0d14] p-5 sm:p-6"
    >
      <div className="mb-4">
        <h2 className="font-display text-xl font-bold text-white">
          ICC Player Stats &amp; Photo Lookup
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Career Test, ODI, and T20I records synced from live Wikipedia &amp; ICC registries
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void performLookup(query);
        }}
        className="mb-3 flex gap-2"
      >
        <label htmlFor="playerSearchInput" className="sr-only">
          Search international cricketer
        </label>
        <input
          id="playerSearchInput"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any cricketer (e.g. MS Dhoni, Steve Smith)..."
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#05060b] px-3.5 py-2.5 text-sm font-medium text-white outline-none transition-colors focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-cyan-300 disabled:opacity-60 cursor-pointer"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{loading ? "Searching..." : "Lookup"}</span>
        </button>
      </form>

      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Featured ICC players">
        {QUICK_PLAYERS.map((name) => {
          const isSelected = player.name.toLowerCase() === name.toLowerCase();
          return (
            <button
              key={name}
              type="button"
              onClick={() => void performLookup(name)}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isSelected
                  ? "border-cyan-400 bg-cyan-400 text-slate-950"
                  : "border-white/10 bg-[#07090f] text-slate-300 hover:border-cyan-400/50 hover:text-white"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div
          data-testid="player-loading"
          className="rounded-xl border border-white/10 bg-[#07090f] p-6 animate-pulse"
        >
          <div className="flex items-center gap-4 mb-5">
            <div className="h-[116px] w-[96px] rounded-xl bg-white/10 shrink-0" />
            <div className="space-y-2.5 flex-1">
              <div className="h-5 w-44 rounded bg-white/10" />
              <div className="h-4 w-32 rounded bg-white/10" />
              <div className="h-3 w-48 rounded bg-white/10" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-white/10" />
            ))}
          </div>
        </div>
      ) : (
        <div
          data-testid="player-card"
          className="rounded-xl border border-white/15 bg-[#07090f] p-5"
        >
          <div className="mb-5 flex items-center gap-4">
            <div className="flex h-[116px] w-[96px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-400/60 bg-[#05060b]">
              {player.image && !imageFailed ? (
                <img
                  src={player.image}
                  alt={player.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <svg
                  viewBox="0 0 100 120"
                  className="h-24 w-20"
                  fill="none"
                  aria-label={`${player.name} profile silhouette`}
                >
                  <circle
                    cx="50"
                    cy="36"
                    r="18"
                    fill="rgba(34,211,238,0.16)"
                    stroke="#22d3ee"
                    strokeWidth="2"
                  />
                  <path
                    d="M18 106C18 82 32 68 50 68C68 68 82 82 82 106"
                    fill="rgba(16,185,129,0.14)"
                    stroke="#fbbf24"
                    strokeWidth="2"
                  />
                </svg>
              )}
            </div>

            <div className="min-w-0">
              <h3 className="font-display text-xl font-extrabold text-white truncate">
                {player.name}
              </h3>
              <p className="mt-1 text-sm font-semibold text-cyan-300">
                <span aria-hidden="true">{player.flag}</span> {player.country}
                {player.role ? ` · ${player.role}` : ""}
              </p>
              {player.style && (
                <p className="mt-1 text-xs text-slate-400 truncate">{player.style}</p>
              )}
              {player.source && (
                <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                  Source: {player.source}
                </p>
              )}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Career format statistics"
            className="mb-4 grid grid-cols-3 gap-2"
          >
            {(["TEST", "ODI", "T20I"] as MatchFormat[]).map((fmt) => {
              const active = activeTab === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(fmt)}
                  className={`rounded-lg border py-2 font-mono text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "border-transparent bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950"
                      : "border-white/10 bg-[#0b0d14] text-slate-400 hover:text-white"
                  }`}
                >
                  {fmt}
                </button>
              );
            })}
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                {currentStats.matches ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Matches
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                {currentStats.primary ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {currentStats.primaryLabel}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                {currentStats.avg ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {currentStats.avgLabel}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                {currentStats.rate ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {currentStats.rateLabel}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                {currentStats.extra1 ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {currentStats.extra1Label}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#0b0d14] p-2.5 text-center">
              <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                {currentStats.extra2 ?? "-"}
              </div>
              <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {currentStats.extra2Label}
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3.5">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
              Recent ICC Form &amp; Milestones
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {(player.recentForm || ["Official ICC Career Stats"]).map((item, idx) => (
                <span
                  key={idx}
                  className="rounded-md border border-white/10 bg-[#0b0d14] px-2.5 py-1 font-mono text-[11px] text-slate-200"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
