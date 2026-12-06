import { lookupPlayerProfile } from "../../server/cricketService.ts";
import { getQueryParam, sendJson, type ApiRequest, type ApiResponse } from "../_http.ts";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const q = getQueryParam(req, "q").trim();
  if (!q) {
    sendJson(res, 400, { error: "Query parameter 'q' is required." });
    return;
  }

  try {
    const profile = await lookupPlayerProfile(q);
    if (!profile) {
      sendJson(res, 404, {
        error: `No official international cricketer profile found for "${q}". Try a full name such as "MS Dhoni", "KL Rahul", or "Steve Smith".`,
      });
      return;
    }
    sendJson(res, 200, profile);
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : "Player lookup failed",
    });
  }
}
