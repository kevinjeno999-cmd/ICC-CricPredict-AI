import { GeminiRequestError, generateAiDeepAnalysis } from "../../server/cricketService.ts";
import type { PredictionInput } from "../../src/types/cricket.ts";
import { readJsonBody, sendJson, type ApiRequest, type ApiResponse } from "../_http.ts";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  const input = await readJsonBody<PredictionInput>(req);
  if (!input || !input.teamA?.trim() || !input.teamB?.trim() || !input.format) {
    sendJson(res, 400, { error: "teamA, teamB, and format are required." });
    return;
  }

  try {
    const analysis = await generateAiDeepAnalysis(input);
    sendJson(res, 200, analysis);
  } catch (err) {
    if (err instanceof GeminiRequestError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : "AI deep analysis failed",
    });
  }
}
