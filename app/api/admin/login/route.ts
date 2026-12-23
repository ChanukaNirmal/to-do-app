import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  createAdminSession,
  hasValidConfig,
  verifyAdminPassword,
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
    if (!hasValidConfig() || !process.env.ADMIN_PASSWORD) {
      return errorResponse(
        "SERVER_CONFIG",
        "Admin portal is not configured. Set LICENSE_SECRET and ADMIN_PASSWORD in the environment.",
        503,
      );
    }
    const ip = clientIp(request);
    const limit = rateLimit(`admin-login:${ip}`, 8, 10 * 60 * 1000);
    if (!limit.ok) {
      return errorResponse(
        "RATE_LIMITED",
        `Too many login attempts. Try again in ${limit.retryAfterSec} seconds.`,
        429,
      );
    }
    const body = await readJsonBody(request);
    const password = typeof body.password === "string" ? body.password : "";
    if (!password || password.length > 200) {
      return errorResponse("INVALID_PASSWORD", "Incorrect password.", 401);
    }
    if (!verifyAdminPassword(password)) {
      return errorResponse("INVALID_PASSWORD", "Incorrect password.", 401);
    }
    const now = Date.now();
    const token = createAdminSession(now);
    const proto = request.headers.get("x-forwarded-proto");
    const response = jsonOk({
      authenticated: true,
      expiresAt: new Date(now + ADMIN_SESSION_TTL_MS).toISOString(),
    });
    response.cookies.set({
      name: ADMIN_SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "strict",
      secure: proto === "https",
      path: "/",
      maxAge: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
    });
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
