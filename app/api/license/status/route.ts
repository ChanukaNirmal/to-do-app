import { getLicenseStatus, LicenseError } from "@/lib/license-server";
import { readJsonBody, jsonError, jsonOk, errorResponse, clientIp, rateLimit } from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(`status:${clientIp(request)}`, 240, 10 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse("RATE_LIMITED", "Too many requests. Please try again later.", 429);
    }
    const body = await readJsonBody(request);
    const requestKey = typeof body.requestKey === "string" ? body.requestKey : "";
    const entitlementToken =
      typeof body.entitlementToken === "string" && body.entitlementToken
        ? body.entitlementToken
        : null;
    if (!requestKey || requestKey.length > 200) {
      return errorResponse("BAD_REQUEST", "requestKey is required.", 400);
    }
    const now = Date.now();
    const status = getLicenseStatus({ requestKey, entitlementToken, nowMs: now });
    return jsonOk({
      serverNow: new Date(now).toISOString(),
      requestKey: status.request.requestKey,
      issuedAt: new Date(status.request.issuedAtMs).toISOString(),
      trialEndsAt: new Date(status.request.trialEndsAtMs).toISOString(),
      trialActive: status.trialActive,
      trialExpired: status.trialExpired,
      trialDaysLeft: status.trialDaysLeft,
      hasAccess: status.hasAccess,
      entitlement: status.entitlement,
    });
  } catch (error) {
    if (error instanceof LicenseError) return jsonError(error);
    return jsonError(error);
  }
}
