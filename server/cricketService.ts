import { GoogleGenAI } from "@google/genai";
import { INITIAL_ICC_MATCHES, PLAYER_DB } from "../src/data/seedData.ts";
import type {
  AiDeepAnalysis,
  GroundingSource,
  IccMatch,
  MatchFormat,
  MatchStatus,
  PlayerProfile,
  PredictionInput,
} from "../src/types/cricket.ts";
import {
  extractRwFromScoreStr,
  isOfficialICCMatch,
  isRecognizedICCNationSide,
  parseEspnHeaderScoreboard,
  parseEspnRssItems,
  type EspnHeaderScoreboardPayload,
} from "../src/utils/cricketEngine.ts";
import { parseWikipediaInfoboxHtml } from "../src/utils/wikiParser.ts";

const POLL_INTERVAL_SEC = 15;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

interface FetchResult<T> {
  data: T | null;
  error: string | null;
}

async function fetchJsonDetailed<T>(
  url: string,
  timeoutMs = 7000,
  extraHeaders: Record<string, string> = {}
): Promise<FetchResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        ...BROWSER_HEADERS,
        Accept: "application/json, */*",
        ...extraHeaders,
      },
    });
    if (!res.ok) {
      return { data: null, error: `HTTP ${res.status} (${res.statusText || "error"})` };
    }
    return { data: (await res.json()) as T, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { data: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextDetailed(
  url: string,
  timeoutMs = 7000,
  extraHeaders: Record<string, string> = {}
): Promise<FetchResult<string>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        ...BROWSER_HEADERS,
        Accept: "text/xml, application/xml, text/plain, */*",
        ...extraHeaders,
      },
    });
    if (!res.ok) {
      return { data: null, error: `HTTP ${res.status} (${res.statusText || "error"})` };
    }
    return { data: await res.text(), error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { data: null, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

const WIKI_HEADERS = {
  "User-Agent": "ICC-CricPredict-AI/1.0 (https://icc-cricpredictor-ai.vercel.app)",
  Accept: "application/json",
};

async function fetchWikiJson<T>(url: string, timeoutMs = 6000): Promise<T | null> {
  const res = await fetchJsonDetailed<T>(url, timeoutMs, WIKI_HEADERS);
  return res.data;
}

interface EspnConsumerMatch {
  objectId?: number;
  slug?: string;
  format?: string;
  state?: string;
  statusText?: string;
  series?: { name?: string };
  ground?: { name?: string; town?: { name?: string } };
  teams?: Array<{
    isLive?: boolean;
    score?: string;
    scoreInfo?: string;
    team?: { name?: string };
  }>;
}

async function fetchEspnHeaderMatches(): Promise<{ matches: IccMatch[] | null; error: string | null }> {
  const url = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket";
  const res = await fetchJsonDetailed<EspnHeaderScoreboardPayload>(url, 7000);
  if (!res.data) {
    return { matches: null, error: res.error ? `ESPN Scoreboard: ${res.error}` : null };
  }
  const parsed = parseEspnHeaderScoreboard(res.data);
  return { matches: parsed.length ? parsed : null, error: null };
}

async function fetchEspnConsumerLiveJson(): Promise<{ matches: IccMatch[] | null; error: string | null }> {
  const url =
    "https://hs-consumer-api.espncricinfo.com/v1/pages/matches/current?lang=en&latest=true";
  const res = await fetchJsonDetailed<{ matches?: EspnConsumerMatch[] }>(url, 5500, {
    Referer: "https://www.espncricinfo.com/",
    Origin: "https://www.espncricinfo.com",
  });
  if (!res.data?.matches?.length) {
    return { matches: null, error: res.error ? `ESPNcricinfo API: ${res.error}` : null };
  }

  const out: IccMatch[] = [];
  for (const m of res.data.matches) {
    const fmt = (m.format || "").toUpperCase();
    if (fmt !== "TEST" && fmt !== "ODI" && fmt !== "T20I") continue;
    const tA = m.teams?.[0];
    const tB = m.teams?.[1];
    if (!tA?.team?.name || !tB?.team?.name) continue;
    if (!isOfficialICCMatch(`${m.series?.name || ""} ${tA.team.name} ${tB.team.name}`)) continue;
    if (!isRecognizedICCNationSide(tA.team.name) || !isRecognizedICCNationSide(tB.team.name)) {
      continue;
    }

    const scoreA = tA.score ? `${tA.score}${tA.scoreInfo ? ` (${tA.scoreInfo})` : ""}` : "Yet to bat";
    const scoreB = tB.score ? `${tB.score}${tB.scoreInfo ? ` (${tB.scoreInfo})` : ""}` : "Yet to bat";
    const status: MatchStatus =
      m.state === "LIVE" ? "LIVE" : m.state === "POST" ? "RECENT" : "UPCOMING";
    const batting = tB.isLive ? "B" : "A";
    const activeScoreStr = batting === "B" ? scoreB : scoreA;
    const otherScoreStr = batting === "B" ? scoreA : scoreB;
    const activeRW = extractRwFromScoreStr(activeScoreStr);
    const otherRW = extractRwFromScoreStr(otherScoreStr);

    out.push({
      id: `espn-${m.objectId || m.slug || out.length}`,
      format: fmt as MatchFormat,
      status,
      series: m.series?.name || "ICC International Match",
      venue: m.ground?.name
        ? `${m.ground.name}${m.ground.town?.name ? `, ${m.ground.town.name}` : ""}`
        : "ICC Ground",
      pitch: "Balanced Sporting Track",
      weather: "NEUTRAL",
      tossWinner: "PENDING",
      tossDecision: "PENDING",
      teamA: tA.team.name,
      teamB: tB.team.name,
      scoreA,
      scoreB,
      summary:
        m.statusText || (status === "LIVE" ? "Play in progress" : "Official ICC Fixture"),
      liveState: {
        innings: otherRW.runs > 0 && activeRW.runs > 0 ? "2" : "1",
        batting,
        phase: status === "LIVE" ? "LIVE_MIDDLE" : status === "RECENT" ? "DEATH" : "PRE_MATCH",
        runs: activeRW.runs,
        wickets: activeRW.wickets,
        overs: activeRW.overs || (status === "LIVE" ? (fmt === "TEST" ? 45 : 12) : 0),
        target: otherRW.runs > 0 ? otherRW.runs + 1 : 0,
        maxOvers: fmt === "T20I" ? 20 : fmt === "ODI" ? 50 : 90,
        partnership: 25,
        momentum: 0,
      },
    });
  }
  return { matches: out.length ? out : null, error: null };
}

function parseXmlItems(xml: string): Array<{ title: string; description: string }> {
  const items: Array<{ title: string; description: string }> = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleMatch = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const descMatch = block.match(
      /<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i
    );
    items.push({
      title: (titleMatch?.[1] || "").trim(),
      description: (descMatch?.[1] || "").trim(),
    });
  }
  return items;
}

async function fetchLiveEspnRssMatches(): Promise<{ matches: IccMatch[] | null; error: string | null }> {
  const res = await fetchTextDetailed("https://static.cricinfo.com/rss/livescores.xml", 6500);
  if (!res.data) {
    return { matches: null, error: res.error ? `ESPNcricinfo RSS: ${res.error}` : null };
  }
  const parsed = parseEspnRssItems(parseXmlItems(res.data));
  return { matches: parsed.length ? parsed : null, error: null };
}

async function fetchLiveMatchesViaGemini(): Promise<IccMatch[] | null> {
  const ai = getGeminiClient();
  if (!ai) return null;
  try {
    const prompt = `Search for official ICC international cricket matches (Tests, ODIs, T20Is, WTC, World Cup) live right now, finished today, or upcoming in the next 7 days. STRICTLY EXCLUDE domestic/franchise leagues (IPL, BBL, PSL, CPL, etc.). Return ONLY a valid JSON array of up to 6 matches with keys: id, format ("TEST"|"ODI"|"T20I"), status ("LIVE"|"RECENT"|"UPCOMING"), series, venue, pitch, teamA, teamB, scoreA, scoreB, summary, liveState ({ innings: "1"|"2", batting: "A"|"B", phase: "PRE_MATCH"|"POWERPLAY"|"LIVE_MIDDLE"|"DEATH", runs: number, wickets: number, overs: number, target: number, maxOvers: number, partnership: number, momentum: -1|0|1 }).`;
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
    const text = response.text || "";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return null;
    const rawList = JSON.parse(jsonMatch[0]) as IccMatch[];
    const cleaned = rawList.filter((m) =>
      isOfficialICCMatch(`${m.series} ${m.teamA} ${m.teamB}`)
    );
    return cleaned.length ? cleaned : null;
  } catch {
    return null;
  }
}

function mergeMatchesWithExtras(liveMatches: IccMatch[]): IccMatch[] {
  const pairs = new Set(
    liveMatches.map((m) => `${m.teamA.toLowerCase()}|${m.teamB.toLowerCase()}`)
  );
  const extras = INITIAL_ICC_MATCHES.filter((m) => {
    const pair = `${m.teamA.toLowerCase()}|${m.teamB.toLowerCase()}`;
    const revPair = `${m.teamB.toLowerCase()}|${m.teamA.toLowerCase()}`;
    return (
      (m.status === "UPCOMING" || m.status === "LIVE") &&
      !pairs.has(pair) &&
      !pairs.has(revPair)
    );
  });
  return [...liveMatches, ...extras].slice(0, 6);
}

export interface StatelessFeedSnapshot {
  matches: IccMatch[];
  changedIds: string[];
  source: string;
  lastError: string | null;
  syncedAt: string;
  nextSyncInSec: number;
  pollIntervalSec: number;
}

let cachedSnapshot: { data: StatelessFeedSnapshot; expiresAt: number } | null = null;
let lastStatelessGeminiAt = 0;

export async function fetchLiveCricketSnapshot(
  options: { forceRefresh?: boolean; allowGeminiFallback?: boolean } = {}
): Promise<StatelessFeedSnapshot> {
  const { forceRefresh = false, allowGeminiFallback = true } = options;
  const now = Date.now();
  if (!forceRefresh && cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }

  let nextMatches: IccMatch[] | null = null;
  let nextSource = "ICC Grounded Baseline";
  const errors: string[] = [];

  // 1. Primary: ESPN Public Scoreboard Header API (reliable from cloud/deployed servers)
  const headerRes = await fetchEspnHeaderMatches();
  if (headerRes.matches?.length) {
    nextMatches = mergeMatchesWithExtras(headerRes.matches);
    nextSource = "Live · ESPN Cricket API";
  } else if (headerRes.error) {
    errors.push(headerRes.error);
  }

  // 2. Fallback: ESPNcricinfo Live Scores RSS
  if (!nextMatches) {
    const rssRes = await fetchLiveEspnRssMatches();
    if (rssRes.matches?.length) {
      nextMatches = mergeMatchesWithExtras(rssRes.matches);
      nextSource = "Live · ESPNcricinfo RSS";
    } else if (rssRes.error) {
      errors.push(rssRes.error);
    }
  }

  // 3. Fallback: ESPNcricinfo Consumer JSON (may return 403 on datacenter IPs)
  if (!nextMatches) {
    const consumerRes = await fetchEspnConsumerLiveJson();
    if (consumerRes.matches?.length) {
      nextMatches = consumerRes.matches;
      nextSource = "Live · ESPNcricinfo Feed";
    } else if (consumerRes.error) {
      errors.push(consumerRes.error);
    }
  }

  // 4. Fallback: Gemini Search Grounding (rate-limited to avoid quota burn)
  if (!nextMatches && allowGeminiFallback && now - lastStatelessGeminiAt > 180_000) {
    lastStatelessGeminiAt = now;
    const geminiMatches = await fetchLiveMatchesViaGemini();
    if (geminiMatches?.length) {
      nextMatches = geminiMatches;
      nextSource = "Live · Gemini Search Grounding";
    }
  }

  const snapshot: StatelessFeedSnapshot = {
    matches: nextMatches || [...INITIAL_ICC_MATCHES],
    changedIds: [],
    source: nextSource,
    lastError: nextMatches
      ? null
      : errors.length
      ? `ESPN live feeds unreachable (${errors[0]}). Showing grounded ICC fixtures.`
      : null,
    syncedAt: new Date().toISOString(),
    nextSyncInSec: POLL_INTERVAL_SEC,
    pollIntervalSec: POLL_INTERVAL_SEC,
  };

  cachedSnapshot = {
    data: snapshot,
    expiresAt: Date.now() + 8000,
  };
  return snapshot;
}

export class LiveCricketFeedService {
  private matches: IccMatch[] = [...INITIAL_ICC_MATCHES];
  private prevScoreSignatures: Record<string, string> = {};
  private lastChangedIds: string[] = [];
  private source = "ICC Grounded Live Baseline";
  private lastError: string | null = null;
  private syncedAt = new Date().toISOString();
  private countdown = POLL_INTERVAL_SEC;
  private isSyncing = false;
  private listeners = new Set<(event: string, payload: unknown) => void>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    for (const m of this.matches) {
      this.prevScoreSignatures[m.id] = `${m.scoreA}|${m.scoreB}|${m.summary}`;
    }
  }

  public start() {
    if (this.timer) return;
    // Run initial async sync on startup without blocking boot
    void this.syncNow(false);

    this.timer = setInterval(() => {
      this.countdown -= 1;
      if (this.countdown <= 0) {
        this.countdown = POLL_INTERVAL_SEC;
        void this.syncNow(false);
      } else {
        this.broadcast("heartbeat", this.getSnapshot());
      }
    }, 1000);
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public subscribe(fn: (event: string, payload: unknown) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private broadcast(event: string, payload: unknown) {
    for (const listener of this.listeners) {
      try {
        listener(event, payload);
      } catch {
        // Ignore disconnected client
      }
    }
  }

  public getSnapshot() {
    return {
      matches: this.matches,
      changedIds: this.lastChangedIds,
      source: this.source,
      lastError: this.lastError,
      syncedAt: this.syncedAt,
      nextSyncInSec: this.countdown,
      pollIntervalSec: POLL_INTERVAL_SEC,
    };
  }

  public async syncNow(allowGeminiFallback = true) {
    if (this.isSyncing) return this.getSnapshot();
    this.isSyncing = true;
    this.countdown = POLL_INTERVAL_SEC;

    try {
      const fresh = await fetchLiveCricketSnapshot({
        forceRefresh: true,
        allowGeminiFallback,
      });

      if (!fresh.lastError) {
        const changed: string[] = [];
        for (const m of fresh.matches) {
          const sig = `${m.scoreA}|${m.scoreB}|${m.summary}`;
          if (this.prevScoreSignatures[m.id] && this.prevScoreSignatures[m.id] !== sig) {
            changed.push(m.id);
          }
          this.prevScoreSignatures[m.id] = sig;
        }
        this.matches = fresh.matches;
        this.lastChangedIds = changed;
        this.source = fresh.source;
        this.lastError = null;
      } else {
        this.lastChangedIds = [];
        this.source = fresh.source;
        this.lastError = fresh.lastError;
      }

      this.syncedAt = fresh.syncedAt;
      const snap = this.getSnapshot();
      this.broadcast("matches:update", snap);
      return snap;
    } finally {
      this.isSyncing = false;
    }
  }
}

interface WikiSummaryResponse {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
}

async function resolveCricketerWikiPage(playerName: string, wikiTitleHint?: string) {
  const trySummary = async (title: string) => {
    const data = await fetchWikiJson<WikiSummaryResponse>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      5000
    );
    if (!data || data.type === "disambiguation") return null;
    const context = `${data.description || ""} ${data.extract || ""}`.toLowerCase();
    if (!context.includes("cricket")) return null;
    return {
      title: data.title || playerName,
      wikiSlug: title,
      description: data.description || "International Cricketer",
      image: data.thumbnail?.source || data.originalimage?.source || null,
    };
  };

  if (wikiTitleHint) {
    const direct = await trySummary(wikiTitleHint);
    if (direct) return direct;
  }

  const guessSlug = playerName.trim().replace(/\s+/g, "_");
  if (guessSlug) {
    const directGuess = await trySummary(guessSlug);
    if (directGuess) return directGuess;
  }

  const searchData = await fetchWikiJson<{
    query?: { search?: Array<{ title: string }> };
  }>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${playerName} cricketer`
    )}&srlimit=5&format=json`,
    5000
  );

  const hits = (searchData?.query?.search || []).filter(
    (item) =>
      !item.title.toLowerCase().startsWith("list of") &&
      !item.title.toLowerCase().includes("(disambiguation)")
  );

  for (const hit of hits) {
    const resolved = await trySummary(hit.title.replace(/\s+/g, "_"));
    if (resolved) return resolved;
  }
  return null;
}

const playerCache = new Map<string, { data: PlayerProfile; expiresAt: number }>();

export async function lookupPlayerProfile(rawQuery: string): Promise<PlayerProfile | null> {
  const q = (rawQuery || "").trim();
  if (!q) return null;

  const cacheKey = q.toLowerCase();
  const cached = playerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const localKey = Object.keys(PLAYER_DB).find(
    (k) => k === cacheKey || PLAYER_DB[k].name.toLowerCase() === cacheKey
  );

  if (localKey) {
    const base = { ...PLAYER_DB[localKey], source: "Verified ICC Profile" };
    const wikiPage = await resolveCricketerWikiPage(base.name, base.wikiTitle);
    if (wikiPage?.image) {
      base.image = wikiPage.image;
    }
    playerCache.set(cacheKey, { data: base, expiresAt: Date.now() + 1000 * 60 * 30 });
    return base;
  }

  const wikiPage = await resolveCricketerWikiPage(q);
  let wikiStats = null;
  if (wikiPage) {
    const parseJson = await fetchWikiJson<{ parse?: { text?: { "*"?: string } } }>(
      `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(
        wikiPage.wikiSlug
      )}&prop=text&section=0&format=json`,
      6000
    );
    const html = parseJson?.parse?.text?.["*"];
    if (html) {
      wikiStats = parseWikipediaInfoboxHtml(html);
    }
  }

  if (wikiPage && wikiStats) {
    const profile: PlayerProfile = {
      name: wikiPage.title,
      country: wikiStats.country,
      flag: wikiStats.flag,
      role: wikiStats.role,
      style: wikiStats.style,
      image: wikiPage.image,
      stats: wikiStats.stats,
      recentForm: [
        `Test Matches: ${wikiStats.stats.TEST.matches}`,
        `ODI Matches: ${wikiStats.stats.ODI.matches}`,
        `T20I Matches: ${wikiStats.stats.T20I.matches}`,
      ],
      source: "Live Wikipedia Infobox",
    };
    playerCache.set(cacheKey, { data: profile, expiresAt: Date.now() + 1000 * 60 * 30 });
    return profile;
  }

  // Try Gemini Search Grounding if Wikipedia infobox isn't available and API key exists
  const ai = getGeminiClient();
  if (ai) {
    try {
      const prompt = `Look up official ICC international career statistics (STRICTLY Test, ODI, T20I — ignore IPL/domestic) for cricketer "${
        wikiPage?.title || q
      }". Return ONLY valid JSON: { "name": "${
        wikiPage?.title || q
      }", "country": "Country", "flag": "Emoji Flag", "role": "Role", "style": "Batting & Bowling style", "stats": { "TEST": {"matches": 0, "primaryLabel": "Runs or Wickets", "primary": "0", "avgLabel": "Average", "avg": "0.00", "rateLabel": "SR or Econ", "rate": "0.00", "extra1Label": "HS or Best", "extra1": "-", "extra2Label": "100s/50s or 5W", "extra2": "-"}, "ODI": {"matches": 0, "primaryLabel": "Runs or Wickets", "primary": "0", "avgLabel": "Average", "avg": "0.00", "rateLabel": "SR or Econ", "rate": "0.00", "extra1Label": "HS or Best", "extra1": "-", "extra2Label": "100s/50s or 5W", "extra2": "-"}, "T20I": {"matches": 0, "primaryLabel": "Runs or Wickets", "primary": "0", "avgLabel": "Average", "avg": "0.00", "rateLabel": "SR or Econ", "rate": "0.00", "extra1Label": "HS or Best", "extra1": "-", "extra2Label": "100s/50s or 5W", "extra2": "-"} }, "recentForm": ["Recent ICC match 1", "Recent ICC match 2", "Recent ICC match 3"] }`;
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      });
      const match = (response.text || "").match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as PlayerProfile;
        parsed.image = wikiPage?.image || null;
        parsed.source = "Gemini Search Grounding";
        playerCache.set(cacheKey, { data: parsed, expiresAt: Date.now() + 1000 * 60 * 30 });
        return parsed;
      }
    } catch {
      // Fall through
    }
  }

  if (wikiPage) {
    return {
      name: wikiPage.title,
      country: "ICC International",
      flag: "🏏",
      role: wikiPage.description || "Cricketer",
      style: "",
      image: wikiPage.image,
      stats: {
        TEST: { matches: "-", primaryLabel: "Runs / Wkts", primary: "-", avgLabel: "Average", avg: "-", rateLabel: "SR / Econ", rate: "-", extra1Label: "Best", extra1: "-", extra2Label: "Milestones", extra2: "-" },
        ODI: { matches: "-", primaryLabel: "Runs / Wkts", primary: "-", avgLabel: "Average", avg: "-", rateLabel: "SR / Econ", rate: "-", extra1Label: "Best", extra1: "-", extra2Label: "Milestones", extra2: "-" },
        T20I: { matches: "-", primaryLabel: "Runs / Wkts", primary: "-", avgLabel: "Average", avg: "-", rateLabel: "SR / Econ", rate: "-", extra1Label: "Best", extra1: "-", extra2Label: "Milestones", extra2: "-" },
      },
      recentForm: ["Wikipedia profile matched — career table unavailable"],
      source: "Wikipedia Summary",
    };
  }

  return null;
}

export class GeminiRequestError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

function parseGeminiApiError(err: unknown): GeminiRequestError {
  const raw = err instanceof Error ? err.message : String(err || "Unknown Gemini error");
  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string; status?: string };
    };
    const code = parsed?.error?.code;
    const statusText = parsed?.error?.status;
    if (code === 429 || statusText === "RESOURCE_EXHAUSTED") {
      return new GeminiRequestError(
        "Gemini API quota or rate limit reached (429). Real-time XGBoost ML modeling and live ESPNcricinfo scores remain fully active.",
        429
      );
    }
    if (code === 400 || code === 403) {
      return new GeminiRequestError(
        "Gemini API key could not be verified. Check your GEMINI_API_KEY in Settings > Secrets.",
        code
      );
    }
    if (parsed?.error?.message) {
      return new GeminiRequestError(parsed.error.message, code || 502);
    }
  } catch {
    // Non-JSON error message
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return new GeminiRequestError(
      "Gemini API quota or rate limit reached (429). Real-time XGBoost ML modeling and live ESPNcricinfo scores remain fully active.",
      429
    );
  }
  return new GeminiRequestError(raw, 502);
}

export async function generateAiDeepAnalysis(input: PredictionInput): Promise<AiDeepAnalysis> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiRequestError(
      "GEMINI_API_KEY is not configured in server secrets. Real-time mathematical ML modeling remains active; configure GEMINI_API_KEY in Settings > Secrets for live Gemini Search-Grounded deep analysis.",
      503
    );
  }

  const battingName = input.batting === "A" ? input.teamA : input.teamB;
  const prompt = `Act as an ICC Cricket Tactical & Win-Probability Analyst. Ground team form and venue stats using Google Search where helpful.
Analyze this official ICC ${input.format} match state:
- Team A: ${input.teamA} (Recent 5-match form: ${input.formA}/5)
- Team B: ${input.teamB} (Recent 5-match form: ${input.formB}/5)
- H2H Edge: ${input.h2hScore} (scale -10 Team B to +10 Team A)
- Venue: ${input.venue} | Pitch: ${input.pitch} | Weather/Dew: ${input.weather}
- Toss: ${input.tossWinner} ${input.tossDecision}
- Innings: ${input.innings} | Batting: ${battingName} | Phase: ${input.phase}
- Score: ${input.runs}/${input.wickets} in ${input.overs}/${input.maxOvers} overs | Target: ${input.target || "N/A"} | Partnership: ${input.partnership} | Momentum: ${input.momentum}

Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "teamAProb": number (1-99),
  "teamBProb": number (100 - teamAProb),
  "confidence": "Low" | "Medium" | "High",
  "verdict": "Concise 1-sentence headline verdict",
  "projectedOutcome": "Projected final total or chase margin",
  "keyMatchups": ["Specific tactical matchup 1", "Specific tactical matchup 2"],
  "reasons": ["Analytical point 1", "Analytical point 2", "Analytical point 3"]
}`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });
  } catch (err) {
    throw parseGeminiApiError(err);
  }

  const text = response.text || "";
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error("Model did not return a structured prediction payload.");
  }

  const parsed = JSON.parse(match[0]) as Omit<AiDeepAnalysis, "sources" | "generatedAt">;
  const teamAProb = Math.max(1, Math.min(99, Math.round(Number(parsed.teamAProb) || 50)));
  const teamBProb = 100 - teamAProb;

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources: GroundingSource[] = [];
  const seen = new Set<string>();
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: title || uri, url: uri });
    }
  }

  return {
    teamAProb,
    teamBProb,
    confidence: parsed.confidence || "Medium",
    verdict: parsed.verdict || `${teamAProb >= teamBProb ? input.teamA : input.teamB} holds the tactical advantage.`,
    projectedOutcome: parsed.projectedOutcome || "Contested finish expected",
    keyMatchups: Array.isArray(parsed.keyMatchups) ? parsed.keyMatchups.slice(0, 3) : [],
    reasons: Array.isArray(parsed.reasons) ? parsed.reasons.slice(0, 3) : [],
    sources: sources.slice(0, 4),
    generatedAt: new Date().toISOString(),
  };
}
