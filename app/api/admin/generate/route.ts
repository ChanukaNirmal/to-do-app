import { isAdminRequest } from "@/lib/admin-auth";
import {
  createApprovalKey,
  LIFETIME_DAYS,
  LicenseError,
  MAX_PLAN_DAYS,
} from "@/lib/license-server";
import {
  clientIp,
  errorResponse,
  jsonError,
  jsonOk,
  rateLimit,
  readJsonBody,
} from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!(await isAdminRequest())) {
      return errorResponse("UNAUTHORIZED", "Admin login required.", 401);
    }
    const limit = rateLimit(`admin-generate:${clientIp(request)}`, 120, 10 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse("RATE_LIMITED", "Too many requests. Please wait a moment.", 429);
    }
    const body = await readJsonBody(request);
    const rawKey = typeof body.requestKey === "string" ? body.requestKey : "";
    const rawDays = typeof body.days === "number" ? body.days : Number(body.days);
    if (!rawKey || rawKey.length > 200) {
      return errorResponse("INVALID_REQUEST_KEY", "Request key is required.", 400);
    }
    if (
      !Number.isInteger(rawDays) ||
      !(rawDays === LIFETIME_DAYS || (rawDays >= 1 && rawDays <= MAX_PLAN_DAYS))
    ) {
      return errorResponse(
        "INVALID_DURATION",
        `Duration must be a whole number of days between 1 and ${MAX_PLAN_DAYS}.`,
        400,
      );
    }
    const now = Date.now();
    const result = createApprovalKey({ requestKey: rawKey, days: rawDays, nowMs: now });
    return jsonOk({
      serverNow: new Date(now).toISOString(),
      approvalKey: result.approvalKey,
      requestKey: result.request.requestKey,
      requestIdShort: result.request.requestIdShort,
      issuedAt: new Date(result.issuedAtMs).toISOString(),
      keyExpiresAt: new Date(result.keyExpiresAtMs).toISOString(),
      durationDays: result.durationDays,
      lifetime: result.lifetime,
      estimatedValidUntil:
        result.customerValidUntilMs === null
          ? null
          : new Date(result.customerValidUntilMs).toISOString(),
      trialEndsAt: new Date(result.request.trialEndsAtMs).toISOString(),
    });
  } catch (error) {
    if (error instanceof LicenseError) return jsonError(error);
    return jsonError(error);
  }
}
