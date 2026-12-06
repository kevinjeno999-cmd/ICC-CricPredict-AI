import type { MatchFormat, PlayerFormatStats } from "../types/cricket.ts";
import { getCountryFlag, normalizeCountryName, normalizeRole } from "./cricketEngine.ts";

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#8211;|&ndash;/g, "-")
    .replace(/&#8212;|&mdash;/g, "-")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
}

export function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(
    (html || "")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<sup[\s\S]*?<\/sup>/gi, "")
      .replace(/<\/?a[^>]*>/gi, "")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\[\d+\]/g, "")
    .replace(/\[[a-z]\]/gi, "")
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParsedWikiInfobox {
  country: string;
  flag: string;
  role: string;
  style: string;
  stats: Record<MatchFormat, PlayerFormatStats>;
  defaultTab: MatchFormat;
}

export function parseWikipediaInfoboxHtml(html: string): ParsedWikiInfobox | null {
  if (!html) return null;

  // Locate main infobox table
  const infoboxMatch = html.match(/<table[^>]*class="[^"]*\binfobox\b[^"]*"[^>]*>[\s\S]*?<\/table>/i);
  if (!infoboxMatch) return null;

  // Note: nested career stats tables sit inside the infobox, so capture from infobox start to end of page snippet
  const infoboxIdx = html.search(/<table[^>]*class="[^"]*\binfobox\b[^"]*"/i);
  const scopeHtml = infoboxIdx >= 0 ? html.slice(infoboxIdx) : html;

  let country = "ICC International";
  let batting = "";
  let bowling = "";
  let role = "Cricketer";

  // Extract metadata rows (th + td)
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  const allRows: Array<{ cells: string[] }> = [];

  while ((trMatch = trRegex.exec(scopeHtml)) !== null) {
    const rowHtml = trMatch[1];
    const cellRegex = /<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi;
    const cells: string[] = [];
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(rowHtml)) !== null) {
      cells.push(stripHtmlTags(cMatch[2]));
    }
    if (cells.length > 0) {
      allRows.push({ cells });
    }
    if (cells.length >= 2) {
      const th = cells[0].toLowerCase();
      const td = cells[1];
      if (!th || !td) continue;
      if (th === "national side" || th === "country") country = normalizeCountryName(td);
      else if (th === "batting") batting = stripHtmlTags(td.replace(/\(.*?\)/g, ""));
      else if (th === "bowling") bowling = stripHtmlTags(td.replace(/\(.*?\)/g, ""));
      else if (th === "role") role = normalizeRole(td);
    }
  }

  // Find the Competition header row
  const compIdx = allRows.findIndex((r) => r.cells[0]?.toLowerCase() === "competition");
  if (compIdx === -1) return null;

  const compRow = allRows[compIdx];
  const colMap: Partial<Record<MatchFormat, number>> = {};
  compRow.cells.forEach((labelRaw, idx) => {
    if (idx === 0) return;
    const label = labelRaw.toUpperCase();
    if (label === "TEST" || label === "TESTS") colMap.TEST = idx;
    else if (label === "ODI" || label === "ODIS") colMap.ODI = idx;
    else if (label === "T20I" || label === "T20IS") colMap.T20I = idx;
  });

  if (colMap.TEST === undefined && colMap.ODI === undefined && colMap.T20I === undefined) {
    return null;
  }

  const raw: Record<MatchFormat, Record<string, string>> = { TEST: {}, ODI: {}, T20I: {} };
  for (let i = compIdx + 1; i < allRows.length; i++) {
    const cells = allRows[i].cells;
    if (cells.length < 2) continue;
    const metric = cells[0].toLowerCase();
    if (metric === "source" || metric.includes("medals")) break;
    for (const fmt of ["TEST", "ODI", "T20I"] as MatchFormat[]) {
      const cIdx = colMap[fmt];
      if (cIdx !== undefined && cells[cIdx]) {
        raw[fmt][metric] = cells[cIdx];
      }
    }
  }

  const isBowler = role.toLowerCase().includes("bowler") && !role.toLowerCase().includes("all");
  const formatStats = {} as Record<MatchFormat, PlayerFormatStats>;

  for (const fmt of ["TEST", "ODI", "T20I"] as MatchFormat[]) {
    const d = raw[fmt];
    if (!d.matches) {
      formatStats[fmt] = {
        matches: "0",
        primaryLabel: "Runs / Wkts",
        primary: "-",
        avgLabel: "Average",
        avg: "-",
        rateLabel: "Career",
        rate: "Not Played",
        extra1Label: "Best",
        extra1: "-",
        extra2Label: "Milestones",
        extra2: "-",
      };
    } else if (
      isBowler ||
      (parseInt((d.wickets || "0").replace(/,/g, ""), 10) > 40 &&
        parseInt((d.runs || d["runs scored"] || "0").replace(/,/g, ""), 10) < 1500)
    ) {
      formatStats[fmt] = {
        matches: d.matches,
        primaryLabel: "Wickets",
        primary: d.wickets || "0",
        avgLabel: "Bowl Avg",
        avg: d["bowling average"] || "-",
        rateLabel: "Balls Bowled",
        rate: d["balls bowled"] || "-",
        extra1Label: "Best Bowling",
        extra1: d["best bowling"] || "-",
        extra2Label: "5W / 10W",
        extra2: `${d["5 wickets in innings"] || "0"} / ${d["10 wickets in match"] || "0"}`,
      };
    } else {
      formatStats[fmt] = {
        matches: d.matches,
        primaryLabel: "Runs",
        primary: d["runs scored"] || d.runs || "0",
        avgLabel: "Bat Avg",
        avg: d["batting average"] || "-",
        rateLabel: d.wickets && d.wickets !== "0" && d.wickets !== "-" ? "Wickets" : "Catches / St",
        rate: d.wickets && d.wickets !== "0" && d.wickets !== "-" ? d.wickets : d["catches/stumpings"] || "-",
        extra1Label: "High Score",
        extra1: d["top score"] || "-",
        extra2Label: "100s / 50s",
        extra2: d["100s/50s"] || "-",
      };
    }
  }

  const availableTabs = (["TEST", "ODI", "T20I"] as MatchFormat[]).filter(
    (f) => formatStats[f].matches !== "0"
  );

  return {
    country,
    flag: getCountryFlag(country),
    role,
    style: [batting, bowling].filter(Boolean).join(" · "),
    stats: formatStats,
    defaultTab: availableTabs[0] || "ODI",
  };
}
