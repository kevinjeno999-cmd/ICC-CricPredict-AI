import { fetchLiveCricketSnapshot } from "../../server/cricketService.ts";
import type { ApiRequest, ApiResponse } from "../_http.ts";

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");

  try {
    const snap = await fetchLiveCricketSnapshot({ allowGeminiFallback: false });
    res.write(`data: ${JSON.stringify({ type: "init", ...snap, serverless: true })}\n\n`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Feed unavailable";
    res.write(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`);
  }
  res.end();
}
