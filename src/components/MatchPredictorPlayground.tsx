import { useMemo, useState } from "react";
import { ArrowLeftRight, RotateCcw, Sparkles, ExternalLink, AlertCircle } from "lucide-react";
import { DEFAULT_PLAYGROUND_INPUT, ICC_NATIONS } from "../data/seedData";
import type {
  AiDeepAnalysis,
  MatchFormat,
  MatchPhase,
  PredictionInput,
  TeamSide,
  TossDecision,
  TossWinner,
  WeatherCondition,
} from "../types/cricket";
import {
  computeRunRates,
  generateWinProbabilityCurve,
  getTeamMeta,
  runMLClassification,
} from "../utils/cricketEngine";
import { WinProbChart } from "./WinProbChart";

interface MatchPredictorPlaygroundProps {
  input: PredictionInput;
  onChange: (next: PredictionInput) => void;
  onReset: () => void;
}

export function MatchPredictorPlayground({
  input,
  onChange,
  onReset,
}: MatchPredictorPlaygroundProps) {
  const [autoSimulate, setAutoSimulate] = useState(true);
  const [manualSnapshot, setManualSnapshot] = useState<PredictionInput>(input);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AiDeepAnalysis | null>(null);

  const activeInput = autoSimulate ? input : manualSnapshot;

  const mlResult = useMemo(() => runMLClassification(activeInput), [activeInput]);
  const curvePoints = useMemo(() => generateWinProbabilityCurve(activeInput), [activeInput]);
  const rates = useMemo(() => computeRunRates(input), [input]);

  const metaA = getTeamMeta(activeInput.teamA);
  const metaB = getTeamMeta(activeInput.teamB);

  const updateField = <K extends keyof PredictionInput>(key: K, value: PredictionInput[K]) => {
    const next = { ...input, [key]: value };
    if (key === "format") {
      const fmt = value as MatchFormat;
      next.maxOvers = fmt === "T20I" ? 20 : fmt === "ODI" ? 50 : 90;
    }
    onChange(next);
    if (autoSimulate) {
      setManualSnapshot(next);
    }
  };

  const handleSwapTeams = () => {
    const next: PredictionInput = {
      ...input,
      teamA: input.teamB,
      teamB: input.teamA,
      h2hScore: -1 * input.h2hScore,
      formA: input.formB,
      formB: input.formA,
      batting: input.batting === "A" ? "B" : "A",
      tossWinner:
        input.tossWinner === "A" ? "B" : input.tossWinner === "B" ? "A" : "PENDING",
    };
    onChange(next);
    if (autoSimulate) setManualSnapshot(next);
    setAiAnalysis(null);
  };

  const handleReset = () => {
    onReset();
    setManualSnapshot(DEFAULT_PLAYGROUND_INPUT);
    setAiAnalysis(null);
    setAiError(null);
  };

  const handleRunSimulationAndAi = async () => {
    setManualSnapshot(input);
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch("/api/predict/deep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to complete AI tactical analysis.");
      }
      setAiAnalysis(data as AiDeepAnalysis);
    } catch (err) {
      setAiAnalysis(null);
      setAiError(
        err instanceof Error ? err.message : "Unable to connect to AI analysis endpoint."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const displayProbA = aiAnalysis ? aiAnalysis.teamAProb : mlResult.teamAProb;
  const displayProbB = aiAnalysis ? aiAnalysis.teamBProb : mlResult.teamBProb;
  const displayConfidence = aiAnalysis ? aiAnalysis.confidence : mlResult.confidence;

  const h2hLabel =
    input.h2hScore === 0
      ? "Balanced (0)"
      : input.h2hScore > 0
      ? `${input.teamA.slice(0, 12)} +${input.h2hScore}`
      : `${input.teamB.slice(0, 12)} +${Math.abs(input.h2hScore)}`;

  return (
    <section
      id="predictor"
      className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#0b0d14] p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            AI Match Predictor Playground
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            XGBoost-weighted live probability sandbox with optional Gemini Search-Grounded analysis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            data-testid="playground-live-summary"
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#05060b] px-3 py-1.5 font-mono text-xs tabular-nums"
          >
            <span className="font-bold text-emerald-400">
              {metaA.code} {displayProbA}%
            </span>
            <span className="text-slate-500">/</span>
            <span className="font-bold text-cyan-400">
              {metaB.code} {displayProbB}%
            </span>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSimulate}
              onChange={(e) => {
                setAutoSimulate(e.target.checked);
                if (e.target.checked) setManualSnapshot(input);
              }}
              className="h-4 w-4 accent-emerald-400 cursor-pointer"
            />
            <span>Live Auto-Simulate</span>
          </label>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Team Pair Row */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div>
          <label htmlFor="teamAInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Team A
          </label>
          <input
            id="teamAInput"
            type="text"
            list="iccNationsList"
            value={input.teamA}
            onChange={(e) => updateField("teamA", e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none transition-colors focus:border-cyan-400"
          />
        </div>

        <button
          type="button"
          onClick={handleSwapTeams}
          aria-label="Swap Team A and Team B"
          title="Swap Team A & Team B"
          className="inline-flex h-[38px] items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 text-cyan-300 transition-colors hover:bg-cyan-400 hover:text-slate-950 cursor-pointer"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <div>
          <label htmlFor="teamBInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Team B
          </label>
          <input
            id="teamBInput"
            type="text"
            list="iccNationsList"
            value={input.teamB}
            onChange={(e) => updateField("teamB", e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none transition-colors focus:border-cyan-400"
          />
        </div>
      </div>

      <datalist id="iccNationsList">
        {ICC_NATIONS.map((nation) => (
          <option key={nation} value={nation} />
        ))}
      </datalist>

      {/* Format, Venue, Innings */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="formatInput" className="mb-1 block text-xs font-semibold text-slate-400">
            ICC Format
          </label>
          <select
            id="formatInput"
            value={input.format}
            onChange={(e) => updateField("format", e.target.value as MatchFormat)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="ODI">ODI (50 Overs)</option>
            <option value="T20I">T20I (20 Overs)</option>
            <option value="TEST">Test (WTC)</option>
          </select>
        </div>

        <div>
          <label htmlFor="venueInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Venue / Stadium
          </label>
          <input
            id="venueInput"
            type="text"
            value={input.venue}
            onChange={(e) => updateField("venue", e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <label htmlFor="inningsInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Innings
          </label>
          <select
            id="inningsInput"
            value={input.innings}
            onChange={(e) => updateField("innings", e.target.value as "1" | "2" | "3")}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="2">2nd Innings (Chase)</option>
            <option value="1">1st Innings</option>
            <option value="3">Test 3rd / 4th Innings</option>
          </select>
        </div>
      </div>

      {/* H2H & Form Sliders */}
      <div className="mb-4 border-t border-white/10 pt-4">
        <p className="mb-3 text-xs font-semibold text-emerald-400">
          Head-to-Head (20%) &amp; Recent 5-Match ICC Form (25%)
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="h2hSlider"
              className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300"
            >
              <span>H2H Edge</span>
              <span className="font-mono text-cyan-300 tabular-nums">{h2hLabel}</span>
            </label>
            <input
              id="h2hSlider"
              type="range"
              min={-10}
              max={10}
              step={1}
              value={input.h2hScore}
              onChange={(e) => updateField("h2hScore", parseInt(e.target.value, 10))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div>
            <label
              htmlFor="formAInput"
              className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300"
            >
              <span>Team A Last 5</span>
              <span className="font-mono text-emerald-400 tabular-nums">{input.formA} / 5</span>
            </label>
            <input
              id="formAInput"
              type="range"
              min={0}
              max={5}
              step={1}
              value={input.formA}
              onChange={(e) => updateField("formA", parseInt(e.target.value, 10))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>

          <div>
            <label
              htmlFor="formBInput"
              className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-300"
            >
              <span>Team B Last 5</span>
              <span className="font-mono text-cyan-400 tabular-nums">{input.formB} / 5</span>
            </label>
            <input
              id="formBInput"
              type="range"
              min={0}
              max={5}
              step={1}
              value={input.formB}
              onChange={(e) => updateField("formB", parseInt(e.target.value, 10))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Pitch, Weather, Toss */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="pitchInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Pitch Type (20% Weight)
          </label>
          <select
            id="pitchInput"
            value={input.pitch}
            onChange={(e) => updateField("pitch", e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="Balanced Sporting Track">Balanced Sporting Track</option>
            <option value="Flat Batting Deck">Flat Batting Deck</option>
            <option value="Pace & Bounce (Seam Friendly)">Pace &amp; Bounce (Seam Friendly)</option>
            <option value="Dry & Spin Friendly">Dry &amp; Spin Friendly</option>
            <option value="Slow / Two-Paced Surface">Slow / Two-Paced Surface</option>
          </select>
        </div>

        <div>
          <label htmlFor="weatherInput" className="mb-1 block text-xs font-semibold text-slate-400">
            Weather / Dew Factor
          </label>
          <select
            id="weatherInput"
            value={input.weather}
            onChange={(e) => updateField("weather", e.target.value as WeatherCondition)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="NEUTRAL">Clear / Neutral Conditions</option>
            <option value="DEW">Heavy Dew (Chasing Advantage)</option>
            <option value="OVERCAST">Overcast Skies (Swing / Seam Help)</option>
            <option value="WORN">Day 4-5 Worn Pitch (Spin / Uneven)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="tossWinnerSelect"
            className="mb-1 block text-xs font-semibold text-slate-400"
          >
            Toss Winner
          </label>
          <select
            id="tossWinnerSelect"
            value={input.tossWinner}
            onChange={(e) => updateField("tossWinner", e.target.value as TossWinner)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="A">Team A Won Toss</option>
            <option value="B">Team B Won Toss</option>
            <option value="PENDING">Toss Pending</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="tossDecisionSelect"
            className="mb-1 block text-xs font-semibold text-slate-400"
          >
            Toss Decision
          </label>
          <select
            id="tossDecisionSelect"
            value={input.tossDecision}
            onChange={(e) => updateField("tossDecision", e.target.value as TossDecision)}
            className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          >
            <option value="BOWL">Chose to Bowl / Chase</option>
            <option value="BAT">Chose to Bat First</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
      </div>

      {/* Live Match State Counter */}
      <div className="mb-5 border-t border-white/10 pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-cyan-300">
            Live Match Counter (35% Model Weight)
          </span>
          <span
            data-testid="live-metrics-preview"
            className="font-mono text-xs font-semibold text-amber-300 tabular-nums"
          >
            CRR: {rates.crr.toFixed(2)}
            {rates.rrr !== null ? ` | RRR: ${rates.rrr.toFixed(2)}` : ""}
            {input.format === "TEST" && input.target > input.runs
              ? ` | Trail: ${input.target - input.runs}`
              : ""}{" "}
            | Wkts: {rates.wicketsInHand}
          </span>
        </div>

        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="battingTeamSelect"
              className="mb-1 block text-xs font-semibold text-slate-400"
            >
              Currently Batting
            </label>
            <select
              id="battingTeamSelect"
              value={input.batting}
              onChange={(e) => updateField("batting", e.target.value as TeamSide)}
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
            >
              <option value="A">Team A ({input.teamA || "Team A"})</option>
              <option value="B">Team B ({input.teamB || "Team B"})</option>
            </select>
          </div>

          <div>
            <label htmlFor="phaseSelect" className="mb-1 block text-xs font-semibold text-slate-400">
              Match Phase
            </label>
            <select
              id="phaseSelect"
              value={input.phase}
              onChange={(e) => updateField("phase", e.target.value as MatchPhase)}
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
            >
              <option value="LIVE_MIDDLE">Middle Overs / Day 2-3</option>
              <option value="PRE_MATCH">Pre-Match (0.0 ov)</option>
              <option value="POWERPLAY">Powerplay / New Ball</option>
              <option value="DEATH">Death Overs / Final Chase</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="momentumSelect"
              className="mb-1 block text-xs font-semibold text-slate-400"
            >
              Live Momentum
            </label>
            <select
              id="momentumSelect"
              value={String(input.momentum)}
              onChange={(e) =>
                updateField("momentum", parseInt(e.target.value, 10) as -1 | 0 | 1)
              }
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-cyan-400"
            >
              <option value="0">Normal Tempo</option>
              <option value="1">Surging / Set Batters (+)</option>
              <option value="-1">Wicket Collapse / Pressure (-)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="runsInput" className="mb-1 block text-xs font-semibold text-slate-400">
              Current Runs
            </label>
            <input
              id="runsInput"
              type="number"
              min={0}
              value={input.runs}
              onChange={(e) => updateField("runs", Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label
              htmlFor="wicketsInput"
              className="mb-1 block text-xs font-semibold text-slate-400"
            >
              Wickets Lost (0-10)
            </label>
            <input
              id="wicketsInput"
              type="number"
              min={0}
              max={10}
              value={input.wickets}
              onChange={(e) =>
                updateField("wickets", Math.max(0, Math.min(10, Number(e.target.value) || 0)))
              }
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="oversInput" className="mb-1 block text-xs font-semibold text-slate-400">
              Overs Bowled
            </label>
            <input
              id="oversInput"
              type="number"
              min={0}
              step={0.1}
              value={input.overs}
              onChange={(e) => updateField("overs", Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="targetInput" className="mb-1 block text-xs font-semibold text-slate-400">
              Target / 1st Inn Score
            </label>
            <input
              id="targetInput"
              type="number"
              min={0}
              value={input.target}
              onChange={(e) => updateField("target", Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label
              htmlFor="partnershipInput"
              className="mb-1 block text-xs font-semibold text-slate-400"
            >
              Partnership Runs
            </label>
            <input
              id="partnershipInput"
              type="number"
              min={0}
              value={input.partnership}
              onChange={(e) =>
                updateField("partnership", Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label
              htmlFor="maxOversInput"
              className="mb-1 block text-xs font-semibold text-slate-400"
            >
              Match Overs Limit
            </label>
            <input
              id="maxOversInput"
              type="number"
              min={1}
              max={450}
              value={input.maxOvers}
              onChange={(e) =>
                updateField("maxOvers", Math.max(1, Number(e.target.value) || 50))
              }
              className="w-full rounded-lg border border-white/15 bg-[#05060b] px-3 py-2 font-mono text-sm font-semibold text-white tabular-nums outline-none focus:border-cyan-400"
            />
          </div>
        </div>
      </div>

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={handleRunSimulationAndAi}
        disabled={aiLoading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
      >
        <Sparkles className={`h-4 w-4 ${aiLoading ? "animate-spin" : ""}`} aria-hidden="true" />
        <span>{aiLoading ? "Running Gemini Search-Grounded Analysis..." : "Run AI Deep Analysis"}</span>
      </button>

      {/* AI Error Banner if Gemini fails or key is missing */}
      {aiError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-amber-100">Deep AI Grounding Unavailable</p>
            <p className="mt-0.5 text-amber-200/90">{aiError}</p>
          </div>
        </div>
      )}

      {/* Prediction Output */}
      <div
        data-testid="prediction-output"
        className="mt-5 space-y-4 border-t border-white/10 pt-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-white">
            Win Probability Split · {activeInput.format}
            {aiAnalysis ? " · Gemini Grounded" : " · ML Engine"}
          </span>
          <span
            className={`font-mono text-xs font-bold uppercase ${
              displayConfidence === "High"
                ? "text-emerald-400"
                : displayConfidence === "Medium"
                ? "text-amber-300"
                : "text-orange-400"
            }`}
          >
            Confidence: {displayConfidence}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-400">
              {metaA.flag} {activeInput.teamA}
            </div>
            <div
              data-testid="team-a-prob"
              className="font-mono text-3xl font-extrabold text-emerald-400 tabular-nums"
            >
              {displayProbA}%
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-400">
              {activeInput.teamB} {metaB.flag}
            </div>
            <div
              data-testid="team-b-prob"
              className="font-mono text-3xl font-extrabold text-cyan-400 tabular-nums"
            >
              {displayProbB}%
            </div>
          </div>
        </div>

        <div className="flex h-3.5 overflow-hidden rounded-full bg-slate-800 border border-white/10">
          <div
            className="bg-emerald-400 transition-all duration-300"
            style={{ width: `${displayProbA}%` }}
          />
          <div
            className="bg-cyan-400 transition-all duration-300"
            style={{ width: `${displayProbB}%` }}
          />
        </div>

        {/* Win Probability Trajectory SVG */}
        <WinProbChart
          points={curvePoints}
          teamA={activeInput.teamA}
          teamB={activeInput.teamB}
        />

        {/* ML Feature Importance */}
        <div className="space-y-2.5 pt-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            ML Feature Importance Breakdown
          </p>
          {mlResult.features.map((f, idx) => {
            const barColor =
              idx === 0
                ? "bg-cyan-400"
                : idx === 1
                ? "bg-emerald-400"
                : idx === 2
                ? "bg-amber-300"
                : "bg-orange-400";
            return (
              <div
                key={f.label}
                className="grid grid-cols-[140px_1fr_52px] items-center gap-3 text-xs"
              >
                <span className="truncate font-medium text-slate-300">{f.label}</span>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${barColor} transition-all duration-300`}
                    style={{ width: `${Math.max(12, Math.min(100, f.pct))}%` }}
                  />
                </div>
                <span className="font-mono text-right font-bold text-slate-200 tabular-nums">
                  {getTeamMeta(f.favors).code}
                </span>
              </div>
            );
          })}
        </div>

        {/* AI Deep Tactical Verdict (if fetched) */}
        {aiAnalysis && (
          <div className="space-y-2.5 rounded-xl border border-cyan-400/30 bg-cyan-400/5 p-4">
            <p className="text-xs font-bold text-cyan-300">Gemini Search-Grounded Verdict</p>
            <p className="text-sm font-semibold text-white">{aiAnalysis.verdict}</p>
            <p className="text-xs text-slate-300">
              Projected Outcome: <span className="font-semibold text-white">{aiAnalysis.projectedOutcome}</span>
            </p>
            {aiAnalysis.keyMatchups.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                {aiAnalysis.keyMatchups.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            )}
            {aiAnalysis.sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <span className="text-slate-400">Sources:</span>
                {aiAnalysis.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                  >
                    <span className="max-w-[180px] truncate">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytical Reasons */}
        <ul className="space-y-2">
          {(aiAnalysis?.reasons.length ? aiAnalysis.reasons : mlResult.reasons).map((reason, idx) => (
            <li
              key={idx}
              className="rounded-lg border border-white/10 bg-[#07090f] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300"
            >
              {reason}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
