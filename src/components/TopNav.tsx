import { RefreshCw } from "lucide-react";

interface TopNavProps {
  isSyncing: boolean;
  onSyncNow: () => void;
}

export function TopNav({ isSyncing, onSyncNow }: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#05060b]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#live-feed"
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md"
        >
          ICC CricPredict AI
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          <a
            href="#live-feed"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
          >
            Live Feed
          </a>
          <a
            href="#predictor"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
          >
            Win Predictor
          </a>
          <a
            href="#player-lookup"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-white hover:underline underline-offset-4"
          >
            Player Lookup
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 whitespace-nowrap shrink-0 transition-all duration-150 hover:bg-cyan-300 active:scale-[0.98] disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{isSyncing ? "Syncing..." : "Sync Live Feed"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
