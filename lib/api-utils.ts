import { NextResponse } from "next/server";
import { LicenseConfigError, LicenseError } from "./license-server";

export const NO_STORE = { "Cache-Control": "no-store, max-age=0" } as const;

export function jsonOk<T extends Record<string, unknown>>(data: T, init?: { status?: number }) {
  return NextResponse.json(data, { status: init?.status ?? 200, headers: NO_STORE });
}

export function jsonError(error: unknown) {
  if (error instanceof LicenseError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers: NO_STORE },
    );
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Request body is not valid JSON." } },
      { status: 400, headers: NO_STORE },
    );
  }
  console.error("[api] unexpected error", error);
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Something went wrong. Please try again." } },
    { status: 500, headers: NO_STORE },
  );
}

export function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (!text || text.length > 20_000) throw new LicenseError("BAD_REQUEST", "Invalid request body.", 400);
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new LicenseError("BAD_REQUEST", "Invalid request body.", 400);
  }
  return parsed as Record<string, unknown>;
}

export function isMissingConfig(err: unknown): err is LicenseConfigError {
  return err instanceof LicenseConfigError;
}

/** Best-effort client IP on Vercel / local. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") || "local";
}

const buckets = new Map<string, number[]>();

/** Small in-memory limiter. Per-instance only — good enough to slow casual abuse. */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (prev.length >= limit) {
    buckets.set(key, prev);
    return { ok: false, retryAfterSec: Math.ceil((prev[0]! + windowMs - now) / 1000) };
  }
  prev.push(now);
  buckets.set(key, prev);
  if (buckets.size > 2000) {
    for (const [k, times] of buckets) {
      if (!times.some((t) => t > cutoff)) buckets.delete(k);
    }
  }
  return { ok: true, retryAfterSec: 0 };
}
