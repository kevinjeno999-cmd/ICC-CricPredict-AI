import { fetchLiveCricketSnapshot } from "../server/cricketService.ts";
import { sendJson, type ApiRequest, type ApiResponse } from "./_http.ts";

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  try {
    const snap = await fetchLiveCricketSnapshot({ allowGeminiFallback: false });
    sendJson(res, 200, {
      ok: true,
      source: snap.source,
      lastError: snap.lastError,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : "Health check failed",
    });
  }
}
