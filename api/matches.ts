import { fetchLiveCricketSnapshot } from "../server/cricketService.ts";
import { sendJson, type ApiRequest, type ApiResponse } from "./_http.ts";

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  try {
    const snap = await fetchLiveCricketSnapshot({ allowGeminiFallback: false });
    sendJson(res, 200, snap);
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : "Unable to fetch live ICC matches",
    });
  }
}
