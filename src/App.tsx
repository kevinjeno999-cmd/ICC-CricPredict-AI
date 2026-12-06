import { useCallback, useEffect, useRef, useState } from "react";
import { LiveMatchesFeed } from "./components/LiveMatchesFeed";
import { MatchPredictorPlayground } from "./components/MatchPredictorPlayground";
import { PlayerStatsLookup } from "./components/PlayerStatsLookup";
import { TopNav } from "./components/TopNav";
import { DEFAULT_PLAYGROUND_INPUT, INITIAL_ICC_MATCHES } from "./data/seedData";
import type {
  IccMatch,
  MatchFormat,
  MatchesStreamPayload,
  PredictionInput,
  PredictionResult,
} from "./types/cricket";
import {
  computeMatchCardPrediction,
  matchToPredictionInput,
} from "./utils/cricketEngine";

export default function App() {
  const [matches, setMatches] = useState<IccMatch[]>(INITIAL_ICC_MATCHES);
  const [changedIds, setChangedIds] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<"ALL" | MatchFormat>("ALL");
  const [autoPoll, setAutoPoll] = useState(true);
  const [countdownSec, setCountdownSec] = useState(15);
  const [streamConnected, setStreamConnected] = useState(false);
  const [sourceLabel, setSourceLabel] = useState("Connecting stream...");
  const [feedError, setFeedError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [cardPredictions, setCardPredictions] = useState<Record<string, PredictionResult>>({});
  const [playgroundInput, setPlaygroundInput] = useState<PredictionInput>(
    DEFAULT_PLAYGROUND_INPUT
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const autoPollRef = useRef(autoPoll);
  autoPollRef.current = autoPoll;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  const applyServerSnapshot = useCallback((payload: MatchesStreamPayload) => {
    if (!autoPollRef.current && payload.type !== "init") {
      return;
    }

    setCountdownSec(payload.nextSyncInSec);

    if (payload.type === "heartbeat") {
      return;
    }

    setMatches(payload.matches);
    setSourceLabel(payload.source);
    setFeedError(payload.lastError || null);
    setLastSyncedAt(payload.syncedAt);

    if (payload.changedIds?.length) {
      setChangedIds(payload.changedIds);
      setTimeout(() => setChangedIds([]), 2500);
    }

    // Recompute any opened inline card predictions with fresh scores
    setCardPredictions((prev) => {
      const next: Record<string, PredictionResult> = {};
      for (const m of payload.matches) {
        if (prev[m.id]) {
          next[m.id] = computeMatchCardPrediction(m);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pollingTimer: ReturnType<typeof setInterval> | null = null;
    let disposed = false;
    let pollingCountdown = 15;
    let isServerlessPolling = false;
    let sseFailureCount = 0;

    const pollSnapshot = async () => {
      try {
        const res = await fetch("/api/matches");
        if (!res.ok) return false;
        const data = (await res.json()) as Omit<MatchesStreamPayload, "type">;
        setStreamConnected(true);
        applyServerSnapshot({ type: "matches:update", ...data });
        return true;
      } catch {
        return false;
      }
    };

    const startHttpPolling = () => {
      if (isServerlessPolling || disposed) return;
      isServerlessPolling = true;
      es?.close();
      es = null;
      pollingCountdown = 15;
      setCountdownSec(pollingCountdown);

      pollingTimer = setInterval(() => {
        if (!autoPollRef.current) return;
        pollingCountdown -= 1;
        if (pollingCountdown <= 0) {
          pollingCountdown = 15;
          setCountdownSec(15);
          void pollSnapshot();
        } else {
          setCountdownSec(pollingCountdown);
        }
      }, 1000);
    };

    const connect = () => {
      if (disposed || isServerlessPolling) return;
      es = new EventSource("/api/matches/stream");

      es.onopen = () => {
        sseFailureCount = 0;
        setStreamConnected(true);
      };

      es.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as MatchesStreamPayload;
          setStreamConnected(true);
          applyServerSnapshot(payload);
          if (payload.serverless) {
            startHttpPolling();
          }
        } catch {
          // Ignore malformed keepalive frames
        }
      };

      es.onerror = () => {
        es?.close();
        sseFailureCount += 1;
        if (sseFailureCount >= 2) {
          startHttpPolling();
          return;
        }
        setStreamConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    // Initial HTTP snapshot fetch ensures immediate hydration even if SSE proxy buffers
    void pollSnapshot();

    return () => {
      disposed = true;
      es?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollingTimer) clearInterval(pollingTimer);
    };
  }, [applyServerSnapshot]);

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/matches/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Sync failed");
      }
      setMatches(data.matches);
      setSourceLabel(data.source);
      setFeedError(data.lastError || null);
      setLastSyncedAt(data.syncedAt);
      setCountdownSec(data.nextSyncInSec);
      showToast(
        data.lastError
          ? data.lastError
          : `Synced ${data.matches.length} official ICC fixtures (${data.source})`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unable to sync live feed");
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePredictCard = (match: IccMatch) => {
    const result = computeMatchCardPrediction(match);
    setCardPredictions((prev) => ({
      ...prev,
      [match.id]: result,
    }));
    showToast(
      `${match.teamA} ${result.teamAProb}% — ${match.teamB} ${result.teamBProb}% (${result.confidence} Confidence)`
    );
  };

  const handleLoadIntoPlayground = (match: IccMatch) => {
    const nextInput = matchToPredictionInput(match);
    setPlaygroundInput(nextInput);
    showToast(`Loaded ${match.teamA} vs ${match.teamB} into Predictor Playground`);
    document.getElementById("predictor")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleResetPlayground = () => {
    setPlaygroundInput({
      ...DEFAULT_PLAYGROUND_INPUT,
      h2hScore: 0,
      formA: 3,
      formB: 3,
      tossWinner: "PENDING",
      tossDecision: "PENDING",
      phase: "PRE_MATCH",
      runs: 0,
      wickets: 0,
      overs: 0,
      target: 0,
      partnership: 0,
      maxOvers: 50,
    });
    showToast("Playground reset to balanced 50/50 baseline");
  };

  return (
    <div className="min-h-screen bg-[#05060b] text-slate-100">
      <TopNav isSyncing={isSyncing} onSyncNow={() => void handleManualSync()} />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        <LiveMatchesFeed
          matches={matches}
          changedIds={changedIds}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          autoPoll={autoPoll}
          onToggleAutoPoll={() => setAutoPoll((v) => !v)}
          countdownSec={countdownSec}
          streamConnected={streamConnected}
          sourceLabel={sourceLabel}
          feedError={feedError}
          lastSyncedAt={lastSyncedAt}
          cardPredictions={cardPredictions}
          onPredictCard={handlePredictCard}
          onLoadIntoPlayground={handleLoadIntoPlayground}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <MatchPredictorPlayground
              input={playgroundInput}
              onChange={setPlaygroundInput}
              onReset={handleResetPlayground}
            />
          </div>

          <div className="lg:col-span-5">
            <PlayerStatsLookup />
          </div>
        </div>
      </main>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-cyan-400/50 bg-[#0b0d14] px-4 py-3 text-xs font-semibold text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
