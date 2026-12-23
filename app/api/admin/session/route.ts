import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  hasValidConfig,
  verifyAdminSession,
} from "@/lib/license-server";
import { jsonOk } from "@/lib/api-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = hasValidConfig() && Boolean(process.env.ADMIN_PASSWORD);
  const store = await cookies();
  const authenticated = configured && verifyAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value);
  return jsonOk({ configured, authenticated });
}
