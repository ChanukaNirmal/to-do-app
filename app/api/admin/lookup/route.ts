import { isAdminRequest } from "@/lib/admin-auth";
import { getLicenseStatus, LicenseError } from "@/lib/license-server";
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
    const limit = rateLimit(`admin-lookup:${clientIp(request)}`, 200, 10 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse("RATE_LIMITED", "Too many requests. Please wait a moment.", 429);
    }
    const body = await readJsonBody(request);
    const rawKey = typeof body.requestKey === "string" ? body.requestKey : "";
    if (!rawKey || rawKey.length > 200) {
      return errorResponse("INVALID_REQUEST_KEY", "Request key is required.", 400);
    }
    const now = Date.now();
    const status = getLicenseStatus({ requestKey: rawKey, nowMs: now });
    return jsonOk({
      serverNow: new Date(now).toISOString(),
      requestKey: status.request.requestKey,
      requestIdShort: status.request.requestIdShort,
      issuedAt: new Date(status.request.issuedAtMs).toISOString(),
      trialEndsAt: new Date(status.request.trialEndsAtMs).toISOString(),
      trialActive: status.trialActive,
      trialExpired: status.trialExpired,
      trialDaysLeft: status.trialDaysLeft,
    });
  } catch (error) {
    if (error instanceof LicenseError) return jsonError(error);
    return jsonError(error);
  }
}
