"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EntitlementInfo } from "./types";

const LICENSE_KEY = "dailywin-license-v1";
const DAY_MS = 86_400_000;

export interface StoredLicense {
  requestKey: string;
  issuedAt: string;
  trialEndsAt: string;
  entitlementToken: string | null;
  entitlement: EntitlementInfo | null;
}

export type LicensePhase = "loading" | "error" | "ready";

export interface ActivateSuccess {
  ok: true;
  entitlement: EntitlementInfo;
  extendedExisting: boolean;
}

export interface ActivateFailure {
  ok: false;
  code: string;
  message: string;
}

export type ActivateResult = ActivateSuccess | ActivateFailure;

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_APPROVAL_KEY:
    "Approval key එක වැරදියි. Admin ගෙන් ලැබුණු key එක නැවත පරීක්ෂා කරලා paste කරන්න.",
  APPROVAL_KEY_EXPIRED:
    "මේ approval key එකේ වලංගු කාලය ඉවරයි. Admin ගෙන් අලුත් key එකක් ඉල්ලන්න.",
  APPROVAL_KEY_NOT_YET_VALID:
    "මේ approval key එක තවම සක්‍රීය නෑ. ටිකකින් නැවත උත්සාහ කරන්න.",
  REQUEST_MISMATCH:
    "මේ approval key එක වෙනත් request key එකකට හදපු එකක්. ඔබේ request key එක admin ට යවලා තියෙනවද බලන්න.",
  INVALID_REQUEST_KEY:
    "ඔබේ request key එක අවලංගුයි. App එක නැවත පටන් ගන්න හෝ admin ට කියන්න.",
  INVALID_DURATION: "Approval key එකේ කාලසීමාව වැරදියි. Admin ට කියන්න.",
  RATE_LIMITED: "උත්සාහ කිරීම් ගොඩක් වැඩියි. මිනිත්තු කිහිපයකින් නැවත උත්සාහ කරන්න.",
  NETWORK: "අන්තර්ජාල සම්බන්ධතාවය නැති වෙලා. Internet එක පරීක්ෂා කරලා නැවත උත්සාහ කරන්න.",
  SERVER_CONFIG: "App එකේ server settings සකස් වෙලා නෑ. කරුණාකර admin ට දන්වන්න.",
  INTERNAL: "Server එකේ ගැටලුවක් ආවා. ටිකකින් නැවත උත්සාහ කරන්න.",
  REQUEST_FAILED: "Request key එක හදාගන්න බැරි වුණා. නැවත උත්සාහ කරන්න.",
};

export function licenseErrorMessage(code: string): string {
  return ERROR_MESSAGES[code] ?? "යම් ගැටලුවක් ආවා. නැවත උත්සාහ කරන්න.";
}

function isEntitlement(value: unknown): value is EntitlementInfo {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.active === "boolean" &&
    typeof e.lifetime === "boolean" &&
    (e.validUntil === null || typeof e.validUntil === "string")
  );
}

export function readStoredLicense(): StoredLicense | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LICENSE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const p = parsed as Record<string, unknown>;
    if (
      typeof p.requestKey !== "string" ||
      typeof p.issuedAt !== "string" ||
      typeof p.trialEndsAt !== "string" ||
      Number.isNaN(Date.parse(p.issuedAt)) ||
      Number.isNaN(Date.parse(p.trialEndsAt))
    ) {
      return null;
    }
    const entitlementToken = typeof p.entitlementToken === "string" ? p.entitlementToken : null;
    return {
      requestKey: p.requestKey,
      issuedAt: p.issuedAt,
      trialEndsAt: p.trialEndsAt,
      entitlementToken,
      entitlement: isEntitlement(p.entitlement) ? p.entitlement : null,
    };
  } catch {
    return null;
  }
}

function writeStoredLicense(value: StoredLicense): void {
  try {
    window.localStorage.setItem(LICENSE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private browsing; session still works.
  }
}

function clearStoredLicense(): void {
  try {
    window.localStorage.removeItem(LICENSE_KEY);
  } catch {
    // ignore
  }
}

async function postJson(url: string, body?: Record<string, unknown>) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { res, data };
}

export interface LicenseView {
  phase: LicensePhase;
  errorCode: string | null;
  requestKey: string;
  issuedAt: string | null;
  trialEndsAt: string | null;
  entitlementToken: string | null;
  entitlement: EntitlementInfo | null;
  nowMs: number;
  trialActive: boolean;
  trialDaysLeft: number;
  trialMsLeft: number;
  paidActive: boolean;
  lifetime: boolean;
  hasAccess: boolean;
  mode: "loading" | "error" | "trial" | "active" | "lifetime" | "locked";
  offline: boolean;
  refreshing: boolean;
}

export interface UseLicenseResult extends LicenseView {
  activate: (approvalKey: string) => Promise<ActivateResult>;
  refresh: () => Promise<void>;
  retryInit: () => void;
  startFreshRequest: () => void;
}

export function useLicense(): UseLicenseResult {
  const [phase, setPhase] = useState<LicensePhase>("loading");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [stored, setStored] = useState<StoredLicense | null>(null);
  const storedRef = useRef<StoredLicense | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const initRunRef = useRef(0);

  const commit = useCallback((next: StoredLicense) => {
    storedRef.current = next;
    setStored(next);
    writeStoredLicense(next);
    setNowMs(Date.now());
  }, []);

  const refreshWith = useCallback(
    async (current: StoredLicense) => {
      setRefreshing(true);
      try {
        const { res, data } = await postJson("/api/license/status", {
          requestKey: current.requestKey,
          entitlementToken: current.entitlementToken ?? undefined,
        });
        const latest = storedRef.current;
        if (!latest || latest.requestKey !== current.requestKey) return;
        if (res.ok && data && typeof data.requestKey === "string") {
          const entitlement = isEntitlement(data.entitlement) ? data.entitlement : null;
          commit({
            requestKey: data.requestKey,
            issuedAt: typeof data.issuedAt === "string" ? data.issuedAt : latest.issuedAt,
            trialEndsAt: typeof data.trialEndsAt === "string" ? data.trialEndsAt : latest.trialEndsAt,
            entitlementToken: entitlement ? latest.entitlementToken : null,
            entitlement,
          });
          setOffline(false);
          setPhase("ready");
          setErrorCode(null);
        } else if (res.status === 400) {
          const code =
            data && typeof data.error === "object" && data.error && typeof (data.error as Record<string, unknown>).code === "string"
              ? ((data.error as Record<string, unknown>).code as string)
              : "INVALID_REQUEST_KEY";
          if (code === "INVALID_REQUEST_KEY") {
            setErrorCode(code);
            setPhase("error");
          } else {
            setOffline(true);
          }
        } else {
          // Server/config hiccup: keep the locally cached entitlement usable offline.
          setOffline(true);
        }
      } catch {
        setOffline(true);
      } finally {
        setRefreshing(false);
      }
    },
    [commit],
  );

  useEffect(() => {
    const runId = ++initRunRef.current;
    let cancelled = false;
    setPhase("loading");
    setErrorCode(null);

    (async () => {
      const local = readStoredLicense();
      if (local) {
        if (cancelled || runId !== initRunRef.current) return;
        storedRef.current = local;
        setStored(local);
        setNowMs(Date.now());
        setPhase("ready");
        void refreshWith(local);
        return;
      }
      try {
        const { res, data } = await postJson("/api/license/request");
        if (cancelled || runId !== initRunRef.current) return;
        if (!res.ok || !data || typeof data.requestKey !== "string") {
          const errObj = data && typeof data.error === "object" ? (data.error as Record<string, unknown>) : null;
          const code = errObj && typeof errObj.code === "string" ? errObj.code : "REQUEST_FAILED";
          setErrorCode(code);
          setPhase("error");
          return;
        }
        const next: StoredLicense = {
          requestKey: data.requestKey,
          issuedAt: typeof data.issuedAt === "string" ? data.issuedAt : new Date().toISOString(),
          trialEndsAt:
            typeof data.trialEndsAt === "string"
              ? data.trialEndsAt
              : new Date(Date.now() + 3 * DAY_MS).toISOString(),
          entitlementToken: null,
          entitlement: null,
        };
        storedRef.current = next;
        writeStoredLicense(next);
        setStored(next);
        setNowMs(Date.now());
        setOffline(false);
        setPhase("ready");
      } catch {
        if (cancelled || runId !== initRunRef.current) return;
        setErrorCode("NETWORK");
        setPhase("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [nonce, refreshWith]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") setNowMs(Date.now());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    const onOnline = () => {
      if (storedRef.current) void refreshWith(storedRef.current);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refreshWith]);

  const refresh = useCallback(async () => {
    if (storedRef.current) await refreshWith(storedRef.current);
  }, [refreshWith]);

  const retryInit = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  const startFreshRequest = useCallback(() => {
    clearStoredLicense();
    storedRef.current = null;
    setStored(null);
    setNonce((n) => n + 1);
  }, []);

  const activate = useCallback(
    async (approvalKey: string): Promise<ActivateResult> => {
      const current = storedRef.current;
      if (!current) {
        return { ok: false, code: "REQUEST_FAILED", message: licenseErrorMessage("REQUEST_FAILED") };
      }
      try {
        const { res, data } = await postJson("/api/license/redeem", {
          requestKey: current.requestKey,
          approvalKey,
          entitlementToken: current.entitlementToken ?? undefined,
        });
        if (!res.ok || !data || typeof data.entitlementToken !== "string" || !isEntitlement(data.entitlement)) {
          const errObj = data && typeof data.error === "object" ? (data.error as Record<string, unknown>) : null;
          const code = errObj && typeof errObj.code === "string" ? errObj.code : "INTERNAL";
          return { ok: false, code, message: licenseErrorMessage(code) };
        }
        const next: StoredLicense = {
          requestKey: typeof data.requestKey === "string" ? data.requestKey : current.requestKey,
          issuedAt: typeof data.issuedAt === "string" ? data.issuedAt : current.issuedAt,
          trialEndsAt: typeof data.trialEndsAt === "string" ? data.trialEndsAt : current.trialEndsAt,
          entitlementToken: data.entitlementToken,
          entitlement: data.entitlement,
        };
        commit(next);
        setOffline(false);
        setPhase("ready");
        setErrorCode(null);
        return {
          ok: true,
          entitlement: data.entitlement,
          extendedExisting: Boolean(data.extendedExisting),
        };
      } catch {
        return { ok: false, code: "NETWORK", message: licenseErrorMessage("NETWORK") };
      }
    },
    [commit],
  );

  const view = useMemo<LicenseView>(() => {
    if (phase !== "ready" || !stored) {
      return {
        phase,
        errorCode,
        requestKey: stored?.requestKey ?? "",
        issuedAt: stored?.issuedAt ?? null,
        trialEndsAt: stored?.trialEndsAt ?? null,
        entitlementToken: stored?.entitlementToken ?? null,
        entitlement: stored?.entitlement ?? null,
        nowMs,
        trialActive: false,
        trialDaysLeft: 0,
        trialMsLeft: 0,
        paidActive: false,
        lifetime: false,
        hasAccess: false,
        mode: phase === "loading" ? "loading" : "error",
        offline,
        refreshing,
      };
    }
    const trialEndMs = Date.parse(stored.trialEndsAt);
    const trialMsLeft = Math.max(0, trialEndMs - nowMs);
    const trialActive = nowMs < trialEndMs;
    const ent = stored.entitlement;
    let paidActive = false;
    if (ent && stored.entitlementToken) {
      if (ent.lifetime) paidActive = true;
      else if (ent.validUntil && Date.parse(ent.validUntil) > nowMs) paidActive = true;
    }
    const lifetime = paidActive && Boolean(ent?.lifetime);
    const hasAccess = paidActive || trialActive;
    const mode: LicenseView["mode"] = !hasAccess
      ? "locked"
      : paidActive
        ? lifetime
          ? "lifetime"
          : "active"
        : "trial";
    return {
      phase,
      errorCode,
      requestKey: stored.requestKey,
      issuedAt: stored.issuedAt,
      trialEndsAt: stored.trialEndsAt,
      entitlementToken: stored.entitlementToken,
      entitlement: ent,
      nowMs,
      trialActive,
      trialDaysLeft: trialActive ? Math.max(1, Math.ceil(trialMsLeft / DAY_MS)) : 0,
      trialMsLeft,
      paidActive,
      lifetime,
      hasAccess,
      mode,
      offline,
      refreshing,
    };
  }, [phase, errorCode, stored, nowMs, offline, refreshing]);

  return { ...view, activate, refresh, retryInit, startFreshRequest };
}
