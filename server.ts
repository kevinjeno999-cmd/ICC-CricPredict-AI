import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  GeminiRequestError,
  generateAiDeepAnalysis,
  LiveCricketFeedService,
  lookupPlayerProfile,
} from "./server/cricketService.ts";
import type { PredictionInput } from "./src/types/cricket.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  const feedService = new LiveCricketFeedService();
  feedService.start();

  app.get("/api/health", (_req, res) => {
    const snap = feedService.getSnapshot();
    res.json({
      ok: true,
      source: snap.source,
      lastError: snap.lastError,
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/matches", (_req, res) => {
    res.json(feedService.getSnapshot());
  });

  app.post("/api/matches/sync", async (_req, res) => {
    try {
      const snapshot = await feedService.syncNow(true);
      res.json(snapshot);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to sync live ICC feed";
      res.status(502).json({ error: message });
    }
  });

  app.get("/api/matches/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendEvent = (type: string, payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify({ type, ...payload })}\n\n`);
    };

    sendEvent("init", feedService.getSnapshot());

    const unsubscribe = feedService.subscribe((event, payload) => {
      sendEvent(event, payload as Record<string, unknown>);
    });

    req.on("close", () => {
      unsubscribe();
      res.end();
    });
  });

  app.post("/api/predict/deep", async (req, res) => {
    const input = req.body as PredictionInput | undefined;
    if (!input || !input.teamA?.trim() || !input.teamB?.trim() || !input.format) {
      res.status(400).json({ error: "teamA, teamB, and format are required." });
      return;
    }
    try {
      const analysis = await generateAiDeepAnalysis(input);
      res.json(analysis);
    } catch (err) {
      if (err instanceof GeminiRequestError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : "AI deep analysis failed";
      res.status(502).json({ error: message });
    }
  });

  app.get("/api/players/lookup", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      res.status(400).json({ error: "Query parameter 'q' is required." });
      return;
    }
    try {
      const profile = await lookupPlayerProfile(q);
      if (!profile) {
        res.status(404).json({
          error: `No official international cricketer profile found for "${q}". Try a full name such as "MS Dhoni", "KL Rahul", or "Steve Smith".`,
        });
        return;
      }
      res.json(profile);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Player lookup failed";
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ICC CricPredict AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
