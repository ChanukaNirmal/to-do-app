import { createRequestKey, TRIAL_DAYS } from "@/lib/license-server";
import { clientIp, jsonError, jsonOk, rateLimit, errorResponse } from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(`request:${clientIp(request)}`, 40, 60 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse("RATE_LIMITED", "Too many requests. Please try again later.", 429);
    }
    const now = Date.now();
    const info = createRequestKey(now);
    return jsonOk({
      requestKey: info.requestKey,
      issuedAt: new Date(info.issuedAtMs).toISOString(),
      trialEndsAt: new Date(info.trialEndsAtMs).toISOString(),
      trialDays: TRIAL_DAYS,
      serverNow: new Date(now).toISOString(),
    });
  } catch (error) {
    return jsonError(error);
  }
}
