import test from "node:test";
import assert from "node:assert/strict";
import {
  computeRunRates,
  generateWinProbabilityCurve,
  isOfficialICCMatch,
  isRecognizedICCNationSide,
  oversToFloat,
  parseEspnHeaderScoreboard,
  parseEspnRssItems,
  runMLClassification,
} from "./cricketEngine";
import { parseWikipediaInfoboxHtml } from "./wikiParser";
import { DEFAULT_PLAYGROUND_INPUT } from "../data/seedData";

test("oversToFloat converts cricket overs notation accurately", () => {
  assert.equal(oversToFloat(30.0), 30);
  assert.ok(Math.abs(oversToFloat(30.3) - 30.5) < 1e-9);
  assert.ok(Math.abs(oversToFloat(19.5) - (19 + 5 / 6)) < 1e-9);
});

test("isOfficialICCMatch and isRecognizedICCNationSide filter domestic and A-teams", () => {
  assert.equal(isOfficialICCMatch("India vs Australia 1st Test"), true);
  assert.equal(isOfficialICCMatch("IPL 2026: MI vs CSK"), false);
  assert.equal(isRecognizedICCNationSide("India"), true);
  assert.equal(isRecognizedICCNationSide("Bangladesh Women"), true);
  assert.equal(isRecognizedICCNationSide("India A"), false);
  assert.equal(isRecognizedICCNationSide("Sydney Sixers"), false);
});

test("runMLClassification sums to 100 and handles chase victory/defeat boundaries", () => {
  const res = runMLClassification(DEFAULT_PLAYGROUND_INPUT);
  assert.equal(res.teamAProb + res.teamBProb, 100);
  assert.equal(res.features.length, 4);

  const wonChase = runMLClassification({
    ...DEFAULT_PLAYGROUND_INPUT,
    runs: 321,
    target: 321,
    wickets: 4,
    overs: 48.2,
    batting: "A",
  });
  assert.equal(wonChase.teamAProb, 99);
  assert.equal(wonChase.teamBProb, 1);

  const allOut = runMLClassification({
    ...DEFAULT_PLAYGROUND_INPUT,
    runs: 250,
    target: 321,
    wickets: 10,
    overs: 44.1,
    batting: "A",
  });
  assert.equal(allOut.teamAProb, 1);
  assert.equal(allOut.teamBProb, 99);
});

test("runMLClassification respects team swap symmetry", () => {
  const inputA = {
    ...DEFAULT_PLAYGROUND_INPUT,
    teamA: "India",
    teamB: "Australia",
    venue: "Neutral Ground",
    pitch: "Balanced Sporting Track",
    weather: "NEUTRAL" as const,
    tossWinner: "PENDING" as const,
    tossDecision: "PENDING" as const,
    phase: "PRE_MATCH" as const,
    runs: 0,
    wickets: 0,
    overs: 0,
    target: 0,
    partnership: 0,
    h2hScore: 4,
    formA: 5,
    formB: 2,
  };
  const inputSwapped = {
    ...inputA,
    teamA: "Australia",
    teamB: "India",
    h2hScore: -4,
    formA: 2,
    formB: 5,
    batting: "B" as const,
  };

  const resA = runMLClassification(inputA);
  const resB = runMLClassification(inputSwapped);
  assert.equal(resA.teamAProb, resB.teamBProb);
  assert.equal(resA.teamBProb, resB.teamAProb);
});

test("computeRunRates computes CRR and RRR for limited overs", () => {
  const rr = computeRunRates({
    runs: 180,
    wickets: 3,
    overs: 30.0,
    target: 300,
    maxOvers: 50,
    format: "ODI",
  });
  assert.equal(rr.crr, 6);
  assert.equal(rr.rrr, 6);
  assert.equal(rr.wicketsInHand, 7);
});

test("generateWinProbabilityCurve returns valid bounded timeline", () => {
  const curve = generateWinProbabilityCurve(DEFAULT_PLAYGROUND_INPUT);
  assert.ok(curve.length >= 2);
  for (const pt of curve) {
    assert.equal(pt.teamAProb + pt.teamBProb, 100);
    assert.ok(pt.teamAProb >= 1 && pt.teamAProb <= 99);
  }
  assert.equal(curve[curve.length - 1].isCurrent, true);
});

test("parseEspnRssItems extracts valid ICC matches and ignores franchise leagues", () => {
  const items = parseEspnRssItems([
    { title: "India 245/3 * v Australia 240", description: "India lead by 5 runs" },
    { title: "Mumbai Indians 180/4 * v Chennai Super Kings 175/8", description: "IPL match" },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].teamA, "India");
  assert.equal(items[0].teamB, "Australia");
  assert.equal(items[0].status, "LIVE");
});

test("parseWikipediaInfoboxHtml parses cricket infobox table", () => {
  const sampleHtml = `
    <table class="infobox vcard">
      <tr><th>National side</th><td>India (2004–2019)</td></tr>
      <tr><th>Batting</th><td>Right-handed</td></tr>
      <tr><th>Role</th><td>Wicket-keeper-batter</td></tr>
      <tr>
        <td colspan="2">
          <table>
            <tr><th>Competition</th><th>Test</th><th>ODI</th><th>T20I</th></tr>
            <tr><td>Matches</td><td>90</td><td>350</td><td>98</td></tr>
            <tr><td>Runs scored</td><td>4,876</td><td>10,773</td><td>1,617</td></tr>
            <tr><td>Batting average</td><td>38.09</td><td>50.57</td><td>37.60</td></tr>
            <tr><td>100s/50s</td><td>6/33</td><td>10/73</td><td>0/2</td></tr>
            <tr><td>Top score</td><td>224</td><td>183*</td><td>56</td></tr>
            <tr><td>Catches/<a href="/wiki/Stumped">stumpings</a></td><td>256/38</td><td>321/123</td><td>57/34</td></tr>
          </table>
        </td>
      </tr>
    </table>
  `;
  const parsed = parseWikipediaInfoboxHtml(sampleHtml);
  assert.ok(parsed);
  assert.equal(parsed.country, "India");
  assert.equal(parsed.stats.ODI.matches, "350");
  assert.equal(parsed.stats.ODI.primary, "10,773");
  assert.equal(parsed.stats.ODI.avg, "50.57");
  assert.equal(parsed.stats.TEST.extra1, "224");
  assert.equal(parsed.stats.TEST.rate, "256/38");
});

test("parseEspnHeaderScoreboard extracts official ICC matches and filters domestic fixtures", () => {
  const matches = parseEspnHeaderScoreboard({
    sports: [
      {
        leagues: [
          {
            name: "ICC Cricket World Cup Qualifier Play-off",
            events: [
              {
                id: "1561105",
                location: "Mulpani Cricket Ground",
                status: "post",
                class: {
                  internationalClassId: "2",
                  generalClassCard: "ODI",
                  eventType: "ODI",
                },
                fullStatus: { summary: "Namibia won by 159 runs" },
                competitors: [
                  { displayName: "Italy", score: "112 (24.4/47 ov, target 272)" },
                  { displayName: "Namibia", score: "271/4 (47/47 ov)" },
                ],
              },
            ],
          },
          {
            name: "Sheffield Shield",
            events: [
              {
                id: "9999",
                location: "Adelaide Oval",
                status: "post",
                class: {
                  internationalClassId: "0",
                  generalClassCard: "First-class",
                  eventType: "Test",
                },
                fullStatus: { summary: "South Aust won by 139 runs" },
                competitors: [
                  { displayName: "South Australia", score: "277" },
                  { displayName: "Tasmania", score: "221" },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0].teamA, "Italy");
  assert.equal(matches[0].teamB, "Namibia");
  assert.equal(matches[0].format, "ODI");
  assert.equal(matches[0].status, "RECENT");
  assert.equal(matches[0].liveState.target, 272);
});

