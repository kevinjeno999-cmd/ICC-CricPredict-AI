# ICC CricPredict AI

> **Real-Time ICC Cricket Analytics & ML Win-Probability Predictor**  
> A full-stack web application that streams official ICC live matches (Tests, ODIs, T20Is, WTC, and World Cups), computes real-time win probabilities with an XGBoost-weighted analytics engine, runs optional Gemini Search-Grounded tactical analysis, and looks up international player career records.

---

## Features

* **Real-Time Official ICC Match Stream:** Server-Sent Events (`/api/matches/stream`) push live score updates, score-change highlights, and countdown syncs from official ESPNcricinfo live feeds (filtering out domestic franchise leagues) with format filters (`All Formats`, `T20I`, `ODI`, `Test`) and instant card predictions.
* **AI Match Predictor Playground:** Interactive live sandbox to customize Teams, Format, Venue, Innings, H2H Edge, Recent 5-Match Form, Pitch Type, Weather/Dew, Toss, Match Phase, Momentum, Runs, Wickets, Overs, Target, and Partnership with live CRR/RRR calculations and an over-by-over Win Probability Trajectory chart.
* **ML Feature Importance Breakdown:** Transparent real-time weighting across:
  * **Live Match State (35%):** Current score, wickets in hand, CRR vs. RRR/par, partnership, and momentum.
  * **Recent 5-Match ICC Form (25%):** Momentum from recent international outings.
  * **Format Head-to-Head (20%):** Historical matchup edge between sides.
  * **Pitch, Dew & Toss (20%):** Venue characteristics, dew/overcast/worn pitch conditions, and toss advantage.
* **Gemini Search-Grounded Deep Analysis:** Server-side `@google/genai` integration (`/api/predict/deep`) for contextual tactical verdicts, projected outcomes, key matchups, and grounded web citations.
* **ICC Player Stats & Photo Lookup:** Server-backed player lookup (`/api/players/lookup`) combining verified ICC profiles with live Wikipedia infobox parsing for Test, ODI, and T20I career stats and player portraits.

---

## Tech Stack

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
* **Backend & Real-Time:** Node.js, Express, Server-Sent Events (SSE)
* **AI & Data Sources:** `@google/genai` (Google Search Grounding), ESPNcricinfo Live JSON / RSS, Wikipedia REST & Action APIs
* **Testing:** `node:test` + `tsx` unit test suite (`src/utils/cricketEngine.test.ts`)

---

## Getting Started Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/icc-cricpredict-ai.git
   cd icc-cricpredict-ai
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional for Gemini AI Deep Analysis):**
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` if you want to enable the **Run AI Deep Analysis** button. Live ICC score streaming, ML win-probability predictions, and player career lookup work out of the box.

4. **Start the development server (port 3000):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

5. **Run checks & production build:**
   ```bash
   npx tsx --test src/utils/cricketEngine.test.ts
   npm run lint
   npm run build
   NODE_ENV=production npm start
   ```

---

## Project Structure

```text
├── server.ts                       # Express HTTP + SSE server & Vite dev middleware
├── server/
│   └── cricketService.ts           # Live ICC polling service, Wikipedia parser, Gemini AI client
├── src/
│   ├── App.tsx                     # Root client state & SSE stream listener
│   ├── components/
│   │   ├── TopNav.tsx              # Header navigation & manual live sync action
│   │   ├── LiveMatchesFeed.tsx     # Real-time ICC match cards, filters, inline predictions
│   │   ├── MatchPredictorPlayground.tsx # ML sandbox, CRR/RRR metrics, Gemini deep analysis
│   │   ├── WinProbChart.tsx        # Over-by-over SVG win probability trajectory chart
│   │   └── PlayerStatsLookup.tsx   # International cricketer career & portrait lookup
│   ├── data/
│   │   └── seedData.ts             # Grounded ICC fixtures & featured player baseline
│   ├── types/
│   │   └── cricket.ts              # Shared TypeScript domain interfaces
│   └── utils/
│       ├── cricketEngine.ts        # ML scoring, run-rate math, curve & RSS parsers
│       ├── wikiParser.ts           # Wikipedia infobox HTML career stats parser
│       └── cricketEngine.test.ts   # Unit tests
├── .env.example
├── .gitignore
└── package.json
```
