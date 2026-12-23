import crypto from "node:crypto";
import {
  RAW_BYTES,
  decodeKey,
  encodeKey,
  type KeyKind,
} from "./license-format";

export const TRIAL_DAYS = 3;
export const TRIAL_MS = TRIAL_DAYS * 86_400_000;
export const APPROVAL_KEY_VALID_MS = 7 * 86_400_000;
export const LIFETIME_DAYS = 0xffff;
export const MAX_PLAN_DAYS = 3650;
const MIN_LEASE_SECONDS = 1_700_000_000; // 2023-11-14 — sanity floor for issued timestamps

const DOMAIN = {
  request: "dailywin:request:v1:",
  approval: "dailywin:approval:v1:",
  entitlement: "dailywin:entitlement:v1:",
  adminSession: "dailywin:admin-session:v1:",
} as const;

const TAG_BYTES = 8;

export type LicenseErrorCode =
  | "SERVER_CONFIG"
  | "INVALID_REQUEST_KEY"
  | "INVALID_APPROVAL_KEY"
  | "APPROVAL_KEY_EXPIRED"
  | "APPROVAL_KEY_NOT_YET_VALID"
  | "REQUEST_MISMATCH"
  | "INVALID_DURATION"
  | "BAD_REQUEST";

export class LicenseError extends Error {
  code: LicenseErrorCode;
  status: number;

  constructor(code: LicenseErrorCode, message: string, status = 400) {
    super(message);
    this.name = "LicenseError";
    this.code = code;
    this.status = status;
  }
}

export class LicenseConfigError extends LicenseError {
  constructor(message: string) {
    super("SERVER_CONFIG", message, 503);
    this.name = "LicenseConfigError";
  }
}

function getSecret(): string {
  const secret = process.env.LICENSE_SECRET;
  if (!secret || secret.length < 32) {
    throw new LicenseConfigError("LICENSE_SECRET is not configured (minimum 32 characters).");
  }
  return secret;
}

function tag(domain: string, payload: Uint8Array): Buffer {
  return crypto
    .createHmac("sha256", getSecret())
    .update(domain)
    .update(payload)
    .digest()
    .subarray(0, TAG_BYTES);
}

function verifyTag(domain: string, payload: Uint8Array, received: Uint8Array): boolean {
  const expected = tag(domain, payload);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

function hasValidConfig(): boolean {
  try {
    getSecret();
    return true;
  } catch {
    return false;
  }
}

export { hasValidConfig };

function nowSeconds(nowMs: number): number {
  return Math.floor(nowMs / 1000);
}

// ---------------------------------------------------------------------------
// Request keys (3-day free trial)
// ---------------------------------------------------------------------------

export interface RequestInfo {
  requestKey: string;
  requestIdHex: string;
  requestIdShort: string;
  issuedAtMs: number;
  trialEndsAtMs: number;
}

function buildRequestInfo(payload: Buffer, requestKey: string): RequestInfo {
  const issuedAtSec = payload.readUInt32BE(0);
  const reqId = payload.subarray(4, 12);
  return {
    requestKey,
    requestIdHex: reqId.toString("hex"),
    requestIdShort: reqId.toString("hex").slice(0, 8).toUpperCase(),
    issuedAtMs: issuedAtSec * 1000,
    trialEndsAtMs: issuedAtSec * 1000 + TRIAL_MS,
  };
}

export function createRequestKey(nowMs: number = Date.now()): RequestInfo {
  const payload = Buffer.alloc(12);
  payload.writeUInt32BE(nowSeconds(nowMs), 0);
  crypto.randomBytes(8).copy(payload, 4);
  const raw = Buffer.concat([payload, tag(DOMAIN.request, payload)]);
  const requestKey = encodeKey("request", raw);
  return buildRequestInfo(payload, requestKey);
}

export function parseRequestKey(raw: string, nowMs: number = Date.now()): RequestInfo | null {
  const bytes = decodeKey(raw, "request");
  if (!bytes || bytes.length !== RAW_BYTES.request) return null;
  const buf = Buffer.from(bytes);
  const payload = buf.subarray(0, 12);
  const receivedTag = buf.subarray(12);
  if (receivedTag.length !== TAG_BYTES) return null;
  if (!verifyTag(DOMAIN.request, payload, receivedTag)) return null;
  const issuedAtSec = payload.readUInt32BE(0);
  if (issuedAtSec < MIN_LEASE_SECONDS || issuedAtSec * 1000 > nowMs + 15 * 60_000) return null;
  const requestKey = encodeKey("request", bytes);
  return buildRequestInfo(payload, requestKey);
}

// ---------------------------------------------------------------------------
// Approval keys (issued from /adxix)
// ---------------------------------------------------------------------------

export interface ApprovalInfo {
  durationDays: number; // LIFETIME_DAYS means lifetime
  lifetime: boolean;
  issuedAtMs: number;
  requestIdHex: string;
}

export function createApprovalKey(options: {
  requestKey: string;
  days: number;
  nowMs?: number;
}): {
  approvalKey: string;
  request: RequestInfo;
  durationDays: number;
  lifetime: boolean;
  issuedAtMs: number;
  keyExpiresAtMs: number;
  /** Server-side estimate assuming the customer has no paid time yet. */
  customerValidUntilMs: number | null;
} {
  const nowMs = options.nowMs ?? Date.now();
  const request = parseRequestKey(options.requestKey, nowMs);
  if (!request) {
    throw new LicenseError("INVALID_REQUEST_KEY", "Request key is not valid.", 400);
  }
  const days = options.days;
  const lifetime = days === LIFETIME_DAYS;
  if (!lifetime && (!Number.isInteger(days) || days < 1 || days > MAX_PLAN_DAYS)) {
    throw new LicenseError("INVALID_DURATION", "Duration must be between 1 and 3650 days.", 400);
  }

  const payload = Buffer.alloc(17);
  payload.writeUInt16BE(days, 0);
  payload.writeUInt32BE(nowSeconds(nowMs), 2);
  Buffer.from(request.requestIdHex, "hex").copy(payload, 6);
  crypto.randomBytes(3).copy(payload, 14);
  const raw = Buffer.concat([payload, tag(DOMAIN.approval, payload)]);
  const approvalKey = encodeKey("approval", raw);
  const validUntilMs = lifetime
    ? null
    : Math.max(nowMs, request.trialEndsAtMs) + days * 86_400_000;

  return {
    approvalKey,
    request,
    durationDays: days,
    lifetime,
    issuedAtMs: nowMs,
    keyExpiresAtMs: nowMs + APPROVAL_KEY_VALID_MS,
    customerValidUntilMs: validUntilMs,
  };
}

export function parseApprovalKey(raw: string): (ApprovalInfo & { nonceHex: string }) | null {
  const bytes = decodeKey(raw, "approval");
  if (!bytes || bytes.length !== RAW_BYTES.approval) return null;
  const buf = Buffer.from(bytes);
  const payload = buf.subarray(0, 17);
  const receivedTag = buf.subarray(17);
  if (!verifyTag(DOMAIN.approval, payload, receivedTag)) return null;
  const durationDays = payload.readUInt16BE(0);
  const issuedAtSec = payload.readUInt32BE(2);
  const reqId = payload.subarray(6, 14);
  const nonce = payload.subarray(14, 17);
  return {
    durationDays,
    lifetime: durationDays === LIFETIME_DAYS,
    issuedAtMs: issuedAtSec * 1000,
    requestIdHex: reqId.toString("hex"),
    nonceHex: nonce.toString("hex"),
  };
}

// ---------------------------------------------------------------------------
// Entitlement tokens (returned to the app after redeeming an approval key)
// ---------------------------------------------------------------------------

export interface EntitlementInfo {
  active: boolean;
  lifetime: boolean;
  validUntil: string | null;
  grantedAt: string;
  planDays: number;
}

export interface EntitlementPayload {
  requestIdHex: string;
  validUntilMs: number | null;
  grantedAtMs: number;
  planDays: number;
}

const LIFETIME_SECONDS = 0xffffffff;

export function createEntitlementToken(payloadData: EntitlementPayload): string {
  const payload = Buffer.alloc(18);
  Buffer.from(payloadData.requestIdHex, "hex").copy(payload, 0);
  payload.writeUInt32BE(
    payloadData.validUntilMs === null ? LIFETIME_SECONDS : Math.floor(payloadData.validUntilMs / 1000),
    8,
  );
  payload.writeUInt32BE(nowSeconds(payloadData.grantedAtMs), 12);
  payload.writeUInt16BE(payloadData.planDays, 16);
  const raw = Buffer.concat([payload, tag(DOMAIN.entitlement, payload)]);
  return encodeKey("entitlement", raw);
}

export function parseEntitlementToken(raw: string): EntitlementPayload | null {
  const bytes = decodeKey(raw, "entitlement");
  if (!bytes || bytes.length !== RAW_BYTES.entitlement) return null;
  const buf = Buffer.from(bytes);
  const payload = buf.subarray(0, 18);
  const receivedTag = buf.subarray(18);
  if (!verifyTag(DOMAIN.entitlement, payload, receivedTag)) return null;
  const requestIdHex = payload.subarray(0, 8).toString("hex");
  const validUntilSec = payload.readUInt32BE(8);
  const grantedAtSec = payload.readUInt32BE(12);
  const planDays = payload.readUInt16BE(16);
  return {
    requestIdHex,
    validUntilMs: validUntilSec === LIFETIME_SECONDS ? null : validUntilSec * 1000,
    grantedAtMs: grantedAtSec * 1000,
    planDays,
  };
}

export function entitlementInfoFromPayload(payload: EntitlementPayload, nowMs: number): EntitlementInfo {
  const lifetime = payload.validUntilMs === null;
  const active = lifetime || payload.validUntilMs! > nowMs;
  return {
    active,
    lifetime,
    validUntil: payload.validUntilMs === null ? null : new Date(payload.validUntilMs).toISOString(),
    grantedAt: new Date(payload.grantedAtMs).toISOString(),
    planDays: payload.planDays,
  };
}

// ---------------------------------------------------------------------------
// Status & redemption
// ---------------------------------------------------------------------------

export interface LicenseStatus {
  serverNowMs: number;
  request: RequestInfo;
  trialActive: boolean;
  trialExpired: boolean;
  trialDaysLeft: number;
  entitlement: EntitlementInfo | null;
  hasAccess: boolean;
}

function daysLeftUntil(targetMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((targetMs - nowMs) / 86_400_000));
}

export function getLicenseStatus(input: {
  requestKey: string;
  entitlementToken?: string | null;
  nowMs?: number;
}): LicenseStatus {
  const nowMs = input.nowMs ?? Date.now();
  const request = parseRequestKey(input.requestKey, nowMs);
  if (!request) {
    throw new LicenseError("INVALID_REQUEST_KEY", "Request key is not valid.", 400);
  }
  let entitlement: EntitlementInfo | null = null;
  if (input.entitlementToken) {
    const payload = parseEntitlementToken(input.entitlementToken);
    if (payload && payload.requestIdHex === request.requestIdHex) {
      entitlement = entitlementInfoFromPayload(payload, nowMs);
    }
  }
  const trialActive = nowMs < request.trialEndsAtMs;
  return {
    serverNowMs: nowMs,
    request,
    trialActive,
    trialExpired: !trialActive,
    trialDaysLeft: trialActive ? daysLeftUntil(request.trialEndsAtMs, nowMs) : 0,
    entitlement,
    hasAccess: trialActive || Boolean(entitlement?.active),
  };
}

export function redeemApprovalKey(input: {
  requestKey: string;
  approvalKey: string;
  currentEntitlementToken?: string | null;
  nowMs?: number;
}): {
  status: LicenseStatus;
  entitlementToken: string;
  entitlement: EntitlementInfo;
  extendedExisting: boolean;
} {
  const nowMs = input.nowMs ?? Date.now();
  const request = parseRequestKey(input.requestKey, nowMs);
  if (!request) {
    throw new LicenseError("INVALID_REQUEST_KEY", "Request key is not valid.", 400);
  }
  const approval = parseApprovalKey(input.approvalKey);
  if (!approval) {
    throw new LicenseError("INVALID_APPROVAL_KEY", "Approval key is not valid.", 400);
  }
  if (approval.requestIdHex !== request.requestIdHex) {
    throw new LicenseError(
      "REQUEST_MISMATCH",
      "This approval key belongs to a different request key.",
      400,
    );
  }
  if (nowMs < approval.issuedAtMs - 5 * 60_000) {
    throw new LicenseError("APPROVAL_KEY_NOT_YET_VALID", "Approval key is not valid yet.", 400);
  }
  if (nowMs > approval.issuedAtMs + APPROVAL_KEY_VALID_MS) {
    throw new LicenseError(
      "APPROVAL_KEY_EXPIRED",
      "Approval key has expired. Please request a new approval key.",
      400,
    );
  }

  let baseMs = Math.max(nowMs, request.trialEndsAtMs);
  let existingLifetime = false;
  let extendedExisting = false;
  if (input.currentEntitlementToken) {
    const current = parseEntitlementToken(input.currentEntitlementToken);
    if (current && current.requestIdHex === request.requestIdHex) {
      if (current.validUntilMs === null && nowMs >= current.grantedAtMs) {
        existingLifetime = true;
      } else if (current.validUntilMs !== null && current.validUntilMs > baseMs) {
        baseMs = current.validUntilMs;
        extendedExisting = true;
      }
    }
  }

  if (existingLifetime) {
    // Already on lifetime access — return the strongest existing entitlement.
    const payload: EntitlementPayload = {
      requestIdHex: request.requestIdHex,
      validUntilMs: null,
      grantedAtMs: nowMs,
      planDays: LIFETIME_DAYS,
    };
    const token = createEntitlementToken(payload);
    const entitlement = entitlementInfoFromPayload(payload, nowMs);
    return {
      status: {
        serverNowMs: nowMs,
        request,
        trialActive: nowMs < request.trialEndsAtMs,
        trialExpired: nowMs >= request.trialEndsAtMs,
        trialDaysLeft: daysLeftUntil(request.trialEndsAtMs, nowMs),
        entitlement,
        hasAccess: true,
      },
      entitlementToken: token,
      entitlement,
      extendedExisting: false,
    };
  }

  // uint32 epoch seconds max (2106). Clamp generously for very long purchases.
  const maxValidMs = 0xfffffffe * 1000;
  const validUntilMs = approval.lifetime
    ? null
    : Math.min(baseMs + approval.durationDays * 86_400_000, maxValidMs);

  const payload: EntitlementPayload = {
    requestIdHex: request.requestIdHex,
    validUntilMs,
    grantedAtMs: nowMs,
    planDays: approval.durationDays,
  };
  const entitlementToken = createEntitlementToken(payload);
  const entitlement = entitlementInfoFromPayload(payload, nowMs);
  const status: LicenseStatus = {
    serverNowMs: nowMs,
    request,
    trialActive: nowMs < request.trialEndsAtMs,
    trialExpired: nowMs >= request.trialEndsAtMs,
    trialDaysLeft: daysLeftUntil(request.trialEndsAtMs, nowMs),
    entitlement,
    hasAccess: true,
  };
  return { status, entitlementToken, entitlement, extendedExisting };
}

// ---------------------------------------------------------------------------
// Admin auth
// ---------------------------------------------------------------------------

export function verifyAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new LicenseConfigError("ADMIN_PASSWORD is not configured.");
  }
  const a = crypto.createHash("sha256").update(password, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export const ADMIN_SESSION_COOKIE = "dailywin_admin_session";
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function createAdminSession(nowMs: number = Date.now()): string {
  const expiresAt = nowMs + ADMIN_SESSION_TTL_MS;
  const payload = String(expiresAt);
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(DOMAIN.adminSession)
    .update(payload)
    .digest("hex");
  return `${expiresAt}.${sig}`;
}

export function verifyAdminSession(token: string | undefined | null, nowMs: number = Date.now()): boolean {
  if (!token) return false;
  let secret: string;
  try {
    secret = getSecret();
  } catch {
    return false;
  }
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt <= nowMs) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(DOMAIN.adminSession)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
}
