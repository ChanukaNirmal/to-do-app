import { redeemApprovalKey } from "@/lib/license-server";
import { readJsonBody, jsonError, jsonOk, errorResponse, clientIp, rateLimit } from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limit = rateLimit(`redeem:${clientIp(request)}`, 30, 10 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse("RATE_LIMITED", "Too many attempts. Please wait a little and try again.", 429);
    }
    const body = await readJsonBody(request);
    const requestKey = typeof body.requestKey === "string" ? body.requestKey : "";
    const approvalKey = typeof body.approvalKey === "string" ? body.approvalKey : "";
    const currentEntitlementToken =
      typeof body.entitlementToken === "string" && body.entitlementToken
        ? body.entitlementToken
        : null;
    if (!requestKey || requestKey.length > 200) {
      return errorResponse("BAD_REQUEST", "requestKey is required.", 400);
    }
    if (!approvalKey || approvalKey.length > 300) {
      return errorResponse("BAD_REQUEST", "approvalKey is required.", 400);
    }
    const now = Date.now();
    const result = redeemApprovalKey({
      requestKey,
      approvalKey,
      currentEntitlementToken,
      nowMs: now,
    });
    return jsonOk({
      success: true,
      serverNow: new Date(now).toISOString(),
      requestKey: result.status.request.requestKey,
      issuedAt: new Date(result.status.request.issuedAtMs).toISOString(),
      trialEndsAt: new Date(result.status.request.trialEndsAtMs).toISOString(),
      trialActive: result.status.trialActive,
      trialDaysLeft: result.status.trialDaysLeft,
      entitlementToken: result.entitlementToken,
      entitlement: result.entitlement,
      extendedExisting: result.extendedExisting,
    });
  } catch (error) {
    return jsonError(error);
  }
}
