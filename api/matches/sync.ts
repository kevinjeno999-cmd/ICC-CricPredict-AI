import { fetchLiveCricketSnapshot } from "../../server/cricketService.ts";
import { sendJson, type ApiRequest, type ApiResponse } from "../_http.ts";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST" && req.method !== "GET") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }
  try {
    const snap = await fetchLiveCricketSnapshot({
      forceRefresh: true,
      allowGeminiFallback: true,
    });
    sendJson(res, 200, snap);
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : "Failed to sync live ICC feed",
    });
  }
}
