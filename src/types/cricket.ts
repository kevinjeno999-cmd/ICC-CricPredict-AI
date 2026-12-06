export type MatchFormat = "TEST" | "ODI" | "T20I";
export type MatchStatus = "LIVE" | "RECENT" | "UPCOMING";
export type WeatherCondition = "NEUTRAL" | "DEW" | "OVERCAST" | "WORN";
export type MatchPhase = "PRE_MATCH" | "POWERPLAY" | "LIVE_MIDDLE" | "DEATH";
export type TeamSide = "A" | "B";
export type TossWinner = "A" | "B" | "PENDING";
export type TossDecision = "BAT" | "BOWL" | "PENDING";

export interface LiveMatchState {
  innings: "1" | "2" | "3";
  batting: TeamSide;
  phase: MatchPhase;
  runs: number;
  wickets: number;
  overs: number;
  target: number;
  maxOvers: number;
  partnership: number;
  momentum: -1 | 0 | 1;
}

export interface IccMatch {
  id: string;
  format: MatchFormat;
  status: MatchStatus;
  series: string;
  venue: string;
  pitch: string;
  weather: WeatherCondition;
  tossWinner: TossWinner;
  tossDecision: TossDecision;
  teamA: string;
  teamB: string;
  scoreA: string;
  scoreB: string;
  summary: string;
  liveState: LiveMatchState;
}

export interface PredictionInput {
  teamA: string;
  teamB: string;
  format: MatchFormat;
  venue: string;
  innings: "1" | "2" | "3";
  h2hScore: number;
  formA: number;
  formB: number;
  pitch: string;
  weather: WeatherCondition;
  tossWinner: TossWinner;
  tossDecision: TossDecision;
  batting: TeamSide;
  phase: MatchPhase;
  momentum: -1 | 0 | 1;
  runs: number;
  wickets: number;
  overs: number;
  target: number;
  partnership: number;
  maxOvers: number;
}

export interface PredictionFeature {
  label: string;
  pct: number;
  favors: string;
}

export interface PredictionResult {
  teamAProb: number;
  teamBProb: number;
  confidence: "Low" | "Medium" | "High";
  favored: string;
  topDriver: string;
  reasons: string[];
  features: PredictionFeature[];
}

export interface WinProbPoint {
  over: number;
  label: string;
  teamAProb: number;
  teamBProb: number;
  isCurrent?: boolean;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface AiDeepAnalysis {
  teamAProb: number;
  teamBProb: number;
  confidence: "Low" | "Medium" | "High";
  verdict: string;
  projectedOutcome: string;
  keyMatchups: string[];
  reasons: string[];
  sources: GroundingSource[];
  generatedAt: string;
}

export interface PlayerFormatStats {
  matches: number | string;
  primaryLabel: string;
  primary: string;
  avgLabel: string;
  avg: string;
  rateLabel: string;
  rate: string;
  extra1Label: string;
  extra1: string;
  extra2Label: string;
  extra2: string;
}

export interface PlayerProfile {
  name: string;
  wikiTitle?: string;
  country: string;
  flag: string;
  role: string;
  style: string;
  image: string | null;
  stats: Record<MatchFormat, PlayerFormatStats>;
  recentForm: string[];
  source?: string;
}

export interface MatchesStreamPayload {
  type: "init" | "matches:update" | "heartbeat";
  matches: IccMatch[];
  changedIds: string[];
  source: string;
  lastError?: string | null;
  serverless?: boolean;
  syncedAt: string;
  nextSyncInSec: number;
  pollIntervalSec: number;
}
