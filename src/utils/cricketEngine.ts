import type {
  IccMatch,
  MatchFormat,
  PredictionInput,
  PredictionResult,
  WinProbPoint,
} from "../types/cricket.ts";

export interface TeamMeta {
  code: string;
  flag: string;
  ratings: Record<MatchFormat, number>;
  form5: number;
}

export const TEAM_META: Record<string, TeamMeta> = {
  India: { code: "IND", flag: "🇮🇳", ratings: { TEST: 91, ODI: 95, T20I: 94 }, form5: 4 },
  Australia: { code: "AUS", flag: "🇦🇺", ratings: { TEST: 93, ODI: 91, T20I: 89 }, form5: 3 },
  England: { code: "ENG", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", ratings: { TEST: 86, ODI: 87, T20I: 88 }, form5: 3 },
  "New Zealand": { code: "NZ", flag: "🇳🇿", ratings: { TEST: 87, ODI: 85, T20I: 84 }, form5: 3 },
  "South Africa": { code: "SA", flag: "🇿🇦", ratings: { TEST: 88, ODI: 86, T20I: 85 }, form5: 4 },
  Pakistan: { code: "PAK", flag: "🇵🇰", ratings: { TEST: 80, ODI: 82, T20I: 81 }, form5: 3 },
  "Sri Lanka": { code: "SL", flag: "🇱🇰", ratings: { TEST: 79, ODI: 80, T20I: 79 }, form5: 3 },
  Bangladesh: { code: "BAN", flag: "🇧🇩", ratings: { TEST: 73, ODI: 75, T20I: 74 }, form5: 2 },
  Afghanistan: { code: "AFG", flag: "🇦🇫", ratings: { TEST: 68, ODI: 81, T20I: 84 }, form5: 4 },
  "West Indies": { code: "WI", flag: "🌴", ratings: { TEST: 71, ODI: 74, T20I: 82 }, form5: 2 },
  Zimbabwe: { code: "ZIM", flag: "🇿🇼", ratings: { TEST: 65, ODI: 67, T20I: 69 }, form5: 3 },
  Ireland: { code: "IRE", flag: "🇮🇪", ratings: { TEST: 64, ODI: 70, T20I: 73 }, form5: 2 },
  Scotland: { code: "SCO", flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", ratings: { TEST: 60, ODI: 69, T20I: 71 }, form5: 3 },
  Netherlands: { code: "NED", flag: "🇳🇱", ratings: { TEST: 58, ODI: 68, T20I: 70 }, form5: 3 },
  UAE: { code: "UAE", flag: "🇦🇪", ratings: { TEST: 55, ODI: 64, T20I: 68 }, form5: 3 },
  Thailand: { code: "THA", flag: "🇹🇭", ratings: { TEST: 50, ODI: 58, T20I: 66 }, form5: 2 },
};

export const COUNTRY_FLAGS: Record<string, string> = {
  india: "🇮🇳",
  australia: "🇦🇺",
  england: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
  "new zealand": "🇳🇿",
  "south africa": "🇿🇦",
  pakistan: "🇵🇰",
  "sri lanka": "🇱🇰",
  bangladesh: "🇧🇩",
  afghanistan: "🇦🇫",
  "west indies": "🌴",
  zimbabwe: "🇿🇼",
  ireland: "🇮🇪",
  scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  netherlands: "🇳🇱",
  nepal: "🇳🇵",
  usa: "🇺🇸",
  uae: "🇦🇪",
  "united arab emirates": "🇦🇪",
  thailand: "🇹🇭",
  "papua new guinea": "🇵🇬",
  png: "🇵🇬",
  namibia: "🇳🇦",
  oman: "🇴🇲",
  canada: "🇨🇦",
  malaysia: "🇲🇾",
  china: "🇨🇳",
  italy: "🇮🇹",
  bermuda: "🇧🇲",
  jersey: "🇯🇪",
  guernsey: "🇬🇬",
  denmark: "🇩🇰",
  bahrain: "🇧🇭",
  kuwait: "🇰🇼",
  qatar: "🇶🇦",
  "saudi arabia": "🇸🇦",
  tanzania: "🇹🇿",
  nigeria: "🇳🇬",
  rwanda: "🇷🇼",
  botswana: "🇧🇼",
  malawi: "🇲🇼",
  vanuatu: "🇻🇺",
  fiji: "🇫🇯",
  samoa: "🇼🇸",
};

export const ICC_NATIONS_WHITELIST = [
  "india",
  "australia",
  "england",
  "new zealand",
  "south africa",
  "pakistan",
  "sri lanka",
  "bangladesh",
  "afghanistan",
  "west indies",
  "zimbabwe",
  "ireland",
  "scotland",
  "netherlands",
  "nepal",
  "united states",
  "usa",
  "united arab emirates",
  "uae",
  "papua new guinea",
  "png",
  "thailand",
  "namibia",
  "oman",
  "canada",
  "hong kong",
  "malaysia",
  "singapore",
  "uganda",
  "kenya",
  "china",
  "japan",
  "italy",
  "bermuda",
  "jersey",
  "guernsey",
  "denmark",
  "bahrain",
  "kuwait",
  "qatar",
  "saudi arabia",
  "tanzania",
  "nigeria",
  "rwanda",
  "botswana",
  "malawi",
  "vanuatu",
  "fiji",
  "samoa",
];

export function getCountryFlag(countryName: string): string {
  const low = (countryName || "").toLowerCase();
  for (const [k, flag] of Object.entries(COUNTRY_FLAGS)) {
    if (low.includes(k)) return flag;
  }
  return "🏏";
}

export function getTeamMeta(name: string): TeamMeta {
  const base = (name || "").replace(/\s+women$/i, "").trim();
  const key = Object.keys(TEAM_META).find((k) => k.toLowerCase() === base.toLowerCase());
  if (key) return TEAM_META[key];
  return {
    code: base.slice(0, 3).toUpperCase() || "TM",
    flag: getCountryFlag(name),
    ratings: { TEST: 75, ODI: 75, T20I: 75 },
    form5: 3,
  };
}

export function normalizeCountryName(rawCountry: string): string {
  const cleaned = (rawCountry || "ICC International")
    .replace(/\(.*?\)/g, "")
    .replace(/\[\d+\]/g, "")
    .replace(/\bcap\s*\d+/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  for (const nation of Object.keys(COUNTRY_FLAGS)) {
    if (cleaned.toLowerCase().includes(nation)) {
      return nation.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }
  return cleaned.split(/[,/•]/)[0].trim() || "ICC International";
}

export function normalizeRole(rawRole: string): string {
  return (rawRole || "Cricketer")
    .replace(/\(.*?\)/g, "")
    .replace(/\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isOfficialICCMatch(text: string): boolean {
  const lower = (text || "").toLowerCase();
  const banned = [
    "ipl",
    "bbl",
    "wbbl",
    "big bash",
    "psl",
    "cpl",
    "sa20",
    "ilt20",
    "hundred",
    "syed mushtaq",
    "ranji",
    "sheffield",
    "vitality blast",
    "county",
    "wpl",
    "mlc",
    "bpl",
    "nepal premier",
    "unofficial",
    "xi",
  ];
  return !banned.some((term) => lower.includes(term));
}

export function isRecognizedICCNationSide(sideName: string): boolean {
  const clean = (sideName || "")
    .toLowerCase()
    .replace(/\bwomen\b|\bmen\b/g, "")
    .trim();
  if (!clean || /\ba\b|\bu19\b|\bemerging\b|\bacademy\b/.test(clean)) return false;
  return ICC_NATIONS_WHITELIST.some(
    (n) => clean === n || clean === n.replace("united arab emirates", "uae")
  );
}

export function oversToFloat(overs: number): number {
  const safe = Math.max(0, overs || 0);
  const whole = Math.floor(safe);
  const balls = Math.round((safe - whole) * 10);
  return whole + Math.min(balls, 5) / 6;
}

export function computeRunRates(input: Pick<PredictionInput, "runs" | "wickets" | "overs" | "target" | "maxOvers" | "format">) {
  const oversDecimal = oversToFloat(input.overs);
  const crr = oversDecimal > 0 ? input.runs / oversDecimal : 0;
  const maxOv = input.maxOvers || (input.format === "T20I" ? 20 : input.format === "ODI" ? 50 : 90);
  const remOvers = Math.max(0, maxOv - oversDecimal);
  const wicketsInHand = Math.max(0, 10 - (input.wickets || 0));
  const runsNeeded = Math.max(0, (input.target || 0) - (input.runs || 0));
  const rrr =
    input.target > input.runs && oversDecimal < maxOv && input.format !== "TEST"
      ? runsNeeded / Math.max(0.1, remOvers)
      : null;

  return {
    oversDecimal,
    crr,
    rrr,
    remOvers,
    wicketsInHand,
    runsNeeded,
  };
}

export function runMLClassification(input: PredictionInput): PredictionResult {
  const metaA = getTeamMeta(input.teamA);
  const metaB = getTeamMeta(input.teamB);
  const fmt = input.format;

  const h2hEdgeA = Math.max(-1, Math.min(1, (input.h2hScore || 0) / 10));
  const formEdgeA = Math.max(-1, Math.min(1, ((input.formA ?? 3) - (input.formB ?? 3)) / 5));

  let pitchEdgeA = 0;
  const vLow = (input.venue || "").toLowerCase();
  if (
    vLow.includes("johannesburg") ||
    vLow.includes("centurion") ||
    vLow.includes("perth") ||
    vLow.includes("wellington")
  ) {
    if (["South Africa", "Australia", "New Zealand", "England"].includes(input.teamA)) pitchEdgeA += 0.25;
    if (["South Africa", "Australia", "New Zealand", "England"].includes(input.teamB)) pitchEdgeA -= 0.25;
  }
  if ((input.pitch || "").includes("Spin")) {
    if (["India", "Afghanistan", "Sri Lanka", "Pakistan"].includes(input.teamA)) pitchEdgeA += 0.25;
    if (["India", "Afghanistan", "Sri Lanka", "Pakistan"].includes(input.teamB)) pitchEdgeA -= 0.25;
  }

  const chasingTeam =
    input.innings === "2"
      ? input.batting
      : input.tossDecision === "BOWL" && input.tossWinner !== "PENDING"
      ? input.tossWinner
      : null;

  if (input.weather === "DEW" && chasingTeam) {
    pitchEdgeA += chasingTeam === "A" ? 0.35 : -0.35;
  }
  if (input.weather === "OVERCAST" && input.tossDecision === "BOWL" && input.tossWinner !== "PENDING") {
    pitchEdgeA += input.tossWinner === "A" ? 0.25 : -0.25;
  }
  if (input.weather === "WORN" && fmt === "TEST" && input.tossDecision === "BAT" && input.tossWinner !== "PENDING") {
    pitchEdgeA += input.tossWinner === "A" ? 0.25 : -0.25;
  }
  if (input.tossWinner === "A") pitchEdgeA += 0.12;
  if (input.tossWinner === "B") pitchEdgeA -= 0.12;
  pitchEdgeA = Math.max(-1, Math.min(1, pitchEdgeA));

  let liveEdgeA = 0;
  const oversDec = oversToFloat(input.overs || 0);
  const wktsInHand = Math.max(0, 10 - (input.wickets || 0));
  const crr = oversDec > 0 ? input.runs / oversDec : 0;
  const maxOv = input.maxOvers || (fmt === "T20I" ? 20 : fmt === "ODI" ? 50 : 90);

  if (input.phase !== "PRE_MATCH" || input.runs > 0 || input.wickets > 0 || input.target > 0) {
    const parCRR = fmt === "T20I" ? 8.5 : fmt === "ODI" ? 5.7 : 3.5;
    let batAdv = oversDec > 0 ? ((crr - parCRR) / parCRR) * 0.45 : 0;
    batAdv += (wktsInHand - 6) * 0.11;
    batAdv += Math.min(0.25, (input.partnership || 0) / 300);
    batAdv += (input.momentum || 0) * 0.22;

    if (input.target > 0) {
      if (fmt === "TEST") {
        const deficit = input.target - input.runs;
        if (deficit <= 0 && wktsInHand > 0) batAdv += 0.65;
        else if (deficit <= 120 && wktsInHand >= 5) batAdv += 0.32;
        else if (deficit > 220 && wktsInHand <= 5) batAdv -= 0.55;
        else batAdv -= Math.min(0.4, deficit / 600);
      } else {
        const remOv = Math.max(0.15, maxOv - oversDec);
        const rrr = (input.target - input.runs) / remOv;
        if (input.runs >= input.target) batAdv = 1.0;
        else if (input.wickets >= 10 || oversDec >= maxOv) batAdv = -1.0;
        else batAdv += Math.max(-0.9, Math.min(0.9, (parCRR - rrr) * 0.22));
      }
    }
    batAdv = Math.max(-1, Math.min(1, batAdv));
    liveEdgeA = input.batting === "A" ? batAdv : -batAdv;
  }

  const compositeScore = 0.2 * h2hEdgeA + 0.25 * formEdgeA + 0.2 * pitchEdgeA + 0.35 * liveEdgeA;
  let probA = Math.round(Math.max(4, Math.min(96, 50 + compositeScore * 45)));
  if (input.target > 0 && fmt !== "TEST") {
    if (input.runs >= input.target) probA = input.batting === "A" ? 99 : 1;
    else if (input.wickets >= 10 || oversDec >= maxOv) probA = input.batting === "A" ? 1 : 99;
  }
  const probB = 100 - probA;

  const margin = Math.abs(probA - probB);
  const confidence = margin >= 28 ? "High" : margin >= 12 ? "Medium" : "Low";
  const favored = probA >= probB ? input.teamA : input.teamB;

  const liveDesc =
    input.phase === "PRE_MATCH" && input.runs === 0 && input.wickets === 0
      ? "Pre-match state (0.0 ov); toss, H2H, and recent 5-match form dominate baseline odds."
      : `${input.batting === "A" ? input.teamA : input.teamB} are ${input.runs}/${input.wickets} (${input.overs} ov, CRR ${crr.toFixed(2)}) with ${wktsInHand} wkts in hand.`;

  return {
    teamAProb: probA,
    teamBProb: probB,
    confidence,
    favored,
    topDriver:
      input.phase !== "PRE_MATCH" || input.runs > 0
        ? `${metaA.code} vs ${metaB.code} · ${input.runs}/${input.wickets} (${wktsInHand} wkts left)`
        : `Baseline H2H + Form · ${favored} edge`,
    reasons: [
      `Live Match State (35% weight): ${liveDesc}`,
      `H2H & Recent 5-Match ICC Form (45% combined): ${input.teamA} (${input.formA}/5 wins) vs ${input.teamB} (${input.formB}/5 wins) with H2H edge ${input.h2hScore >= 0 ? "+" : ""}${input.h2hScore}.`,
      `Pitch, Weather & Toss (20% weight): ${input.pitch} (${input.weather}) at ${input.venue || "ICC Venue"} favors ${pitchEdgeA >= 0 ? input.teamA : input.teamB}.`,
    ],
    features: [
      { label: "Live Match State (35%)", pct: Math.round(50 + liveEdgeA * 45), favors: liveEdgeA >= 0 ? input.teamA : input.teamB },
      { label: "Last 5 ICC Form (25%)", pct: Math.round(50 + formEdgeA * 45), favors: formEdgeA >= 0 ? input.teamA : input.teamB },
      { label: "Format H2H (20%)", pct: Math.round(50 + h2hEdgeA * 45), favors: h2hEdgeA >= 0 ? input.teamA : input.teamB },
      { label: "Pitch, Dew & Toss (20%)", pct: Math.round(50 + pitchEdgeA * 45), favors: pitchEdgeA >= 0 ? input.teamA : input.teamB },
    ],
  };
}

export function matchToPredictionInput(m: IccMatch): PredictionInput {
  const metaA = getTeamMeta(m.teamA);
  const metaB = getTeamMeta(m.teamB);
  const rDiff = (metaA.ratings[m.format] || 78) - (metaB.ratings[m.format] || 78);
  const ls = m.liveState || {
    innings: "1" as const,
    batting: "A" as const,
    phase: "PRE_MATCH" as const,
    runs: 0,
    wickets: 0,
    overs: 0,
    target: 0,
    maxOvers: m.format === "T20I" ? 20 : m.format === "ODI" ? 50 : 90,
    partnership: 0,
    momentum: 0 as const,
  };

  return {
    teamA: m.teamA,
    teamB: m.teamB,
    format: m.format,
    venue: m.venue,
    pitch: m.pitch || "Balanced Sporting Track",
    weather: m.weather || "NEUTRAL",
    tossWinner: m.tossWinner || "PENDING",
    tossDecision: m.tossDecision || "PENDING",
    h2hScore: Math.max(-10, Math.min(10, Math.round(rDiff / 2))),
    formA: metaA.form5,
    formB: metaB.form5,
    ...ls,
  };
}

export function computeMatchCardPrediction(m: IccMatch): PredictionResult {
  return runMLClassification(matchToPredictionInput(m));
}

export function generateWinProbabilityCurve(input: PredictionInput): WinProbPoint[] {
  const maxOv = input.maxOvers || (input.format === "T20I" ? 20 : input.format === "ODI" ? 50 : 90);
  const curOvers = Math.max(0, Math.min(maxOv, oversToFloat(input.overs)));
  const baseline = runMLClassification({
    ...input,
    phase: "PRE_MATCH",
    runs: 0,
    wickets: 0,
    overs: 0,
    partnership: 0,
    momentum: 0,
  });

  const currentResult = runMLClassification(input);

  if (curOvers <= 0.1) {
    // Pre-match projection from over 0 to end
    const points: WinProbPoint[] = [];
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const ov = Math.round((i / steps) * maxOv);
      const drift = Math.sin(i * 0.7) * 3;
      const pA = Math.round(Math.max(5, Math.min(95, baseline.teamAProb + (i === 0 ? 0 : drift))));
      points.push({
        over: ov,
        label: `${ov} ov`,
        teamAProb: pA,
        teamBProb: 100 - pA,
        isCurrent: i === 0,
      });
    }
    return points;
  }

  const points: WinProbPoint[] = [];
  const historySteps = 6;
  for (let i = 0; i <= historySteps; i++) {
    const ratio = i / historySteps;
    const ov = Number((curOvers * ratio).toFixed(1));
    const simRuns = Math.round(input.runs * ratio);
    const simWickets = Math.min(input.wickets, Math.round(input.wickets * Math.pow(ratio, 0.85)));
    const simPartnership = Math.round(input.partnership * ratio);
    const simRes = runMLClassification({
      ...input,
      phase: i === 0 ? "PRE_MATCH" : input.phase,
      runs: simRuns,
      wickets: simWickets,
      overs: ov,
      partnership: simPartnership,
      momentum: i === historySteps ? input.momentum : 0,
    });
    points.push({
      over: ov,
      label: `${ov} ov`,
      teamAProb: i === historySteps ? currentResult.teamAProb : simRes.teamAProb,
      teamBProb: i === historySteps ? currentResult.teamBProb : simRes.teamBProb,
      isCurrent: i === historySteps,
    });
  }
  return points;
}

export function extractRwFromScoreStr(scoreStr: string): { runs: number; wickets: number; overs: number } {
  const latest = (scoreStr || "").split("&").pop()?.trim() || "";
  const rw = latest.match(/(\d+)(?:\/(\d+))?/);
  const ov = latest.match(/\(([\d.]+)\s*ov/i);
  return {
    runs: rw ? parseInt(rw[1], 10) || 0 : 0,
    wickets: rw ? (rw[2] !== undefined ? parseInt(rw[2], 10) : 10) : 0,
    overs: ov ? parseFloat(ov[1]) || 0 : 0,
  };
}

export function parseRssSide(sideText: string) {
  const hasStar = sideText.includes("*");
  const cleaned = sideText.replace(/\*/g, "").trim();
  const scoreMatch = cleaned.match(/(\d+(?:\/\d+)?(?:\s*&\s*\d+(?:\/\d+)?)?(?:\s*\([^)]*\))?)$/);
  let team = cleaned;
  let score = "Scheduled";
  let runs = 0;
  let wickets = 0;

  if (scoreMatch && /\d/.test(scoreMatch[1])) {
    score = scoreMatch[1].trim();
    team = cleaned.slice(0, scoreMatch.index).trim();
    const rw = extractRwFromScoreStr(score);
    runs = rw.runs;
    wickets = rw.wickets;
  }
  return { team, score, runs, wickets, isBatting: hasStar };
}

export function decodeBasicEntities(text: string): string {
  return (text || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function parseEspnRssItems(items: Array<{ title?: string; description?: string }>): IccMatch[] {
  const parsed: IccMatch[] = [];
  for (let i = 0; i < items.length; i++) {
    const title = decodeBasicEntities(items[i].title || "");
    const desc = decodeBasicEntities(items[i].description || "");
    if (!title || !isOfficialICCMatch(title)) continue;
    const parts = title.split(/\s+v(?:s)?\s+/i);
    if (parts.length !== 2) continue;

    const sideA = parseRssSide(parts[0]);
    const sideB = parseRssSide(parts[1]);
    if (!isRecognizedICCNationSide(sideA.team) || !isRecognizedICCNationSide(sideB.team)) continue;

    const isLive = sideA.isBatting || sideB.isBatting;
    const hasScores = sideA.score !== "Scheduled" || sideB.score !== "Scheduled";
    const isTest = title.includes("&") || sideA.runs > 380 || sideB.runs > 380;
    const format: MatchFormat = isTest ? "TEST" : "T20I";
    const batting = sideB.isBatting ? "B" : "A";
    const activeSide = batting === "B" ? sideB : sideA;
    const otherSide = batting === "B" ? sideA : sideB;

    parsed.push({
      id: `rss-${sideA.team.toLowerCase().replace(/\s+/g, "")}-${sideB.team.toLowerCase().replace(/\s+/g, "")}`,
      format,
      status: isLive ? "LIVE" : hasScores ? "RECENT" : "UPCOMING",
      series: "Official ICC International · Live Feed",
      venue: "ICC International Ground",
      pitch: "Balanced Sporting Track",
      weather: "NEUTRAL",
      tossWinner: "PENDING",
      tossDecision: "PENDING",
      teamA: sideA.team,
      teamB: sideB.team,
      scoreA: sideA.score,
      scoreB: sideB.score,
      summary: isLive
        ? `LIVE · ${activeSide.team} batting (${activeSide.score})`
        : desc && desc !== title
        ? desc
        : hasScores
        ? "Completed / Innings Break"
        : "Upcoming ICC Fixture",
      liveState: {
        innings: otherSide.runs > 0 && activeSide.runs > 0 ? "2" : "1",
        batting,
        phase: isLive ? "LIVE_MIDDLE" : hasScores ? "DEATH" : "PRE_MATCH",
        runs: activeSide.runs,
        wickets: activeSide.wickets,
        overs: isLive ? (isTest ? 40 : 12) : 0,
        target: otherSide.runs > 0 ? otherSide.runs + 1 : 0,
        maxOvers: isTest ? 90 : 20,
        partnership: 20,
        momentum: 0,
      },
    });
  }
  return parsed;
}

export interface EspnHeaderScoreboardPayload {
  sports?: Array<{
    leagues?: Array<{
      name?: string;
      events?: Array<{
        id?: string;
        name?: string;
        location?: string;
        status?: string;
        class?: {
          internationalClassId?: string;
          generalClassCard?: string;
          name?: string;
          eventType?: string;
        };
        fullStatus?: {
          summary?: string;
          longSummary?: string;
          type?: { state?: string };
        };
        competitors?: Array<{
          name?: string;
          displayName?: string;
          score?: string;
          winner?: boolean;
        }>;
      }>;
    }>;
  }>;
}

function mapEspnHeaderFormat(cls?: {
  internationalClassId?: string;
  generalClassCard?: string;
  name?: string;
  eventType?: string;
}): MatchFormat | null {
  const card = (cls?.generalClassCard || "").toUpperCase();
  const type = (cls?.eventType || "").toUpperCase();
  const clsName = (cls?.name || "").toLowerCase();

  if (card.includes("TEST") || type === "TEST" || clsName.includes("test")) return "TEST";
  if (card.includes("ODI") || type === "ODI" || clsName.includes("one-day")) return "ODI";
  if (card.includes("T20") || type === "T20" || type === "T20I" || clsName.includes("twenty20")) {
    return "T20I";
  }
  return null;
}

export function parseEspnHeaderScoreboard(payload: EspnHeaderScoreboardPayload): IccMatch[] {
  const leagues = payload?.sports?.[0]?.leagues || [];
  const out: IccMatch[] = [];
  const seenIds = new Set<string>();

  for (const league of leagues) {
    const seriesName = decodeBasicEntities(league.name || "Official ICC International");
    for (const ev of league.events || []) {
      const format = mapEspnHeaderFormat(ev.class);
      if (!format) continue;

      const cA = ev.competitors?.[0];
      const cB = ev.competitors?.[1];
      const teamA = decodeBasicEntities(cA?.displayName || cA?.name || "");
      const teamB = decodeBasicEntities(cB?.displayName || cB?.name || "");
      if (!teamA || !teamB) continue;

      const isOfficialIntlClass = Boolean(
        ev.class?.internationalClassId && ev.class.internationalClassId !== "0"
      );
      if (!isOfficialICCMatch(`${seriesName} ${teamA} ${teamB}`)) continue;
      if (
        !isOfficialIntlClass &&
        (!isRecognizedICCNationSide(teamA) || !isRecognizedICCNationSide(teamB))
      ) {
        continue;
      }
      if (!isRecognizedICCNationSide(teamA) || !isRecognizedICCNationSide(teamB)) {
        continue;
      }

      const id = `espn-hdr-${ev.id || `${teamA}-${teamB}`.toLowerCase().replace(/\s+/g, "-")}`;
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const rawState = (ev.status || ev.fullStatus?.type?.state || "").toLowerCase();
      const status: "LIVE" | "RECENT" | "UPCOMING" =
        rawState === "in" ? "LIVE" : rawState === "post" ? "RECENT" : "UPCOMING";

      const scoreA = decodeBasicEntities(cA?.score || "") || (status === "UPCOMING" ? "Scheduled" : "Yet to bat");
      const scoreB = decodeBasicEntities(cB?.score || "") || (status === "UPCOMING" ? "Scheduled" : "Yet to bat");
      const summary =
        decodeBasicEntities(ev.fullStatus?.summary || ev.fullStatus?.longSummary || "") ||
        (status === "LIVE" ? "Match in progress" : status === "RECENT" ? "Completed" : "Upcoming ICC Fixture");

      const rwA = extractRwFromScoreStr(scoreA);
      const rwB = extractRwFromScoreStr(scoreB);
      const targetMatch = `${scoreA} ${scoreB}`.match(/target\s+(\d+)/i);
      const parsedTarget = targetMatch ? parseInt(targetMatch[1], 10) : 0;

      const batting: "A" | "B" =
        scoreB.includes("target") || (rwB.runs > 0 && scoreB !== "Yet to bat" && scoreB !== "Scheduled")
          ? "B"
          : "A";
      const activeRW = batting === "B" ? rwB : rwA;
      const otherRW = batting === "B" ? rwA : rwB;

      out.push({
        id,
        format,
        status,
        series: seriesName,
        venue: decodeBasicEntities(ev.location || "") || "ICC International Ground",
        pitch: "Balanced Sporting Track",
        weather: "NEUTRAL",
        tossWinner: "PENDING",
        tossDecision: "PENDING",
        teamA,
        teamB,
        scoreA,
        scoreB,
        summary,
        liveState: {
          innings: otherRW.runs > 0 && activeRW.runs > 0 ? "2" : "1",
          batting,
          phase: status === "LIVE" ? "LIVE_MIDDLE" : status === "RECENT" ? "DEATH" : "PRE_MATCH",
          runs: activeRW.runs,
          wickets: activeRW.wickets,
          overs: activeRW.overs || (status === "LIVE" ? (format === "TEST" ? 45 : 12) : 0),
          target: parsedTarget || (otherRW.runs > 0 ? otherRW.runs + 1 : 0),
          maxOvers: format === "T20I" ? 20 : format === "ODI" ? 50 : 90,
          partnership: 25,
          momentum: 0,
        },
      });
    }
  }

  return out;
}

