"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Eye,
  EyeOff,
  History,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  ServerCrash,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { ToastProvider, useToast } from "@/components/ui/ToastProvider";
import { LogoMark } from "@/components/ui/Logo";
import { copyText } from "@/lib/clipboard";
import { prettyKeyInput } from "@/lib/license-format";
import { formatDateTime } from "@/lib/dates";

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const HISTORY_KEY = "dailywin-admin-history-v1";
const LIFETIME_DAYS = 65535;
const MAX_PLAN_DAYS = 3650;

type Gate = "loading" | "login" | "app" | "unconfigured" | "error";
type PlanId = "7" | "30" | "90" | "365" | "lifetime" | "custom";

const PLANS: { id: PlanId; label: string; sub?: string }[] = [
  { id: "7", label: "දින 7" },
  { id: "30", label: "දින 30", sub: "නිර්දේශිත" },
  { id: "90", label: "දින 90" },
  { id: "365", label: "අවුරුද්දක්" },
  { id: "lifetime", label: "Lifetime" },
  { id: "custom", label: "Custom" },
];

const ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Session එක ඉවරයි. නැවත login වෙන්න.",
  INVALID_PASSWORD: "Password එක වැරදියි. නැවත උත්සාහ කරන්න.",
  INVALID_REQUEST_KEY: "Request key එක වැරදියි හෝ අසම්පූර්ණයි. නැවත පරීක්ෂා කරන්න.",
  INVALID_DURATION: "දින ගණන 1 සහ 3650 අතර සම්පූර්ණ සංඛ්‍යාවක් විය යුතුයි.",
  RATE_LIMITED: "ඉල්ලීම් ගොඩක් වැඩියි. මිනිත්තු කිහිපයකින් නැවත උත්සාහ කරන්න.",
  SERVER_CONFIG: "Server එකේ LICENSE_SECRET හෝ ADMIN_PASSWORD සකස් වී නැහැ.",
  BAD_REQUEST: "Request එක වැරදියි. නැවත උත්සාහ කරන්න.",
  NETWORK: "Server එකට සම්බන්ධ වෙන්න බැරි වුණා. Internet එක පරීක්ෂා කරන්න.",
  INTERNAL: "Server ගැටලුවක් ආවා. ටිකකින් නැවත උත්සාහ කරන්න.",
};

function errorText(code: string | null | undefined, fallback?: string): string {
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  return fallback || "යම් ගැටලුවක් ආවා. නැතත් උත්සාහ කරන්න.";
}

interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  code: string | null;
  message: string | null;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (res.ok && payload && typeof payload === "object") {
      return { ok: true, status: res.status, data: payload as T, code: null, message: null };
    }
    const errObj =
      payload && typeof payload === "object" && "error" in payload
        ? ((payload as { error: unknown }).error as Record<string, unknown> | null)
        : null;
    return {
      ok: false,
      status: res.status,
      data: null,
      code: errObj && typeof errObj.code === "string" ? errObj.code : res.ok ? "INTERNAL" : "NETWORK",
      message: errObj && typeof errObj.message === "string" ? errObj.message : null,
    };
  } catch {
    return { ok: false, status: 0, data: null, code: "NETWORK", message: null };
  }
}

interface LookupData {
  serverNow: string;
  requestKey: string;
  requestIdShort: string;
  issuedAt: string;
  trialEndsAt: string;
  trialActive: boolean;
  trialExpired: boolean;
  trialDaysLeft: number;
}

interface GenerateData {
  serverNow: string;
  approvalKey: string;
  requestKey: string;
  requestIdShort: string;
  issuedAt: string;
  keyExpiresAt: string;
  durationDays: number;
  lifetime: boolean;
  estimatedValidUntil: string | null;
  trialEndsAt: string;
}

interface HistoryItem {
  id: string;
  approvalKey: string;
  requestKey: string;
  requestIdShort: string;
  durationDays: number;
  lifetime: boolean;
  createdAt: string;
  keyExpiresAt: string;
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HistoryItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as HistoryItem).approvalKey === "string" &&
        typeof (item as HistoryItem).requestKey === "string",
    );
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // History is a convenience only.
  }
}

function planSummary(durationDays: number, lifetime: boolean): string {
  if (lifetime) return "සදාකාලික ප්‍රවේශය (Lifetime)";
  return `දින ${durationDays}ක plan`;
}

function buildReplyMessage(result: GenerateData): string {
  const lines: string[] = [
    "ආයුබෝවන්! 🙏",
    "",
    "DailyWin ගෙවීම තහවුරු වුණා. ඔබේ Approval Key එක මෙන්න:",
    "",
    result.approvalKey,
    "",
    "භාවිත කරන විදිය:",
    '1. DailyWin app එක open කරලා "Approval key එක ඇතුළත් කරන්න" තෝරන්න.',
    "2. උඩ තියෙන key එක copy කරලා paste කරන්න.",
    '3. "සක්‍රීය කරන්න" ඔබන්න.',
    "",
    `⚠️ මේ key එක ${formatDateTime(result.keyExpiresAt)} ට කලින් ඇතුළත් කරන්න.`,
    "එය ඔබේ request key එකට පමණක් වලංගුයි — වෙනත් කෙනෙකුට පාවිච්චි කරන්න බැහැ.",
    "",
  ];
  if (result.lifetime) {
    lines.push("🎉 Plan: සදාකාලික ප්‍රවේශය — DailyWin සදහටම ඔබේ!");
  } else {
    lines.push(
      `✅ Plan: දින ${result.durationDays}ක්${
        result.estimatedValidUntil
          ? ` · ${formatDateTime(result.estimatedValidUntil)} දක්වා (ඇස්තමේන්තුව)`
          : ""
      }`,
    );
    if (result.trialEndsAt && new Date(result.trialEndsAt).getTime() > Date.now()) {
      lines.push("🎁 ඔබේ නොමිලේ දින ඉවර වූ පසුව මේ කාලය ආරම්භ වේ.");
    }
  }
  lines.push("", "ස්තූතියි — DailyWin සමඟ ඔබේ දවසේ රිද්මය දිගටම ගෙනියන්න! 🌿");
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Small shared bits                                                   */
/* ------------------------------------------------------------------ */

function useCopy() {
  const { toast } = useToast();
  const [copied, setCopied] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const copy = useCallback(
    async (text: string, tag: string, successMessage: string) => {
      const ok = await copyText(text);
      if (ok) {
        setCopied(tag);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          setCopied((current) => (current === tag ? null : current));
        }, 1800);
        toast(successMessage, { kind: "success", duration: 2600 });
      } else {
        toast("Copy කරගන්න බැරි වුණා. අතින් තෝරලා copy කරන්න.", { kind: "info" });
      }
    },
    [toast],
  );

  return { copied, copy };
}

function CopyButton({
  text,
  tag,
  message,
  label = "Copy",
  className = "btn btn-soft btn-sm",
}: {
  text: string;
  tag: string;
  message: string;
  label?: string;
  className?: string;
}) {
  const { copied, copy } = useCopy();
  const active = copied === tag;
  return (
    <button
      type="button"
      className={className}
      onClick={() => void copy(text, tag, message)}
      disabled={!text}
    >
      {active ? <Check size={14} /> : <Copy size={14} />}
      {active ? "Copy වුණා" : label}
    </button>
  );
}

function AdminHeader({
  onLogout,
  loggingOut,
}: {
  onLogout?: () => void;
  loggingOut?: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6">
        <a href="/adxix" className="flex min-w-0 items-center gap-2.5">
          <LogoMark size={34} className="shrink-0 drop-shadow-[0_6px_14px_rgba(21,84,66,0.22)]" />
          <span className="font-display text-[1.25rem] font-extrabold leading-none tracking-[-0.02em] text-ink">
            DailyWin
          </span>
          <span className="pill border border-line bg-surface text-muted">
            <Lock size={11} />
            Admin
          </span>
        </a>
        <div className="flex items-center gap-2">
          <a href="/" className="btn btn-ghost btn-sm hidden sm:inline-flex">
            <ArrowLeft size={14} />
            App එක
          </a>
          {onLogout ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onLogout}
              disabled={loggingOut}
            >
              {loggingOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
              Logout
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Gate: session check, login, unconfigured, error                     */
/* ------------------------------------------------------------------ */

function CenteredShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 -top-28 h-[24rem] w-[24rem] rounded-full bg-brand-soft opacity-70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 h-[24rem] w-[24rem] rounded-full bg-accent-soft opacity-80 blur-3xl"
      />
      <div className="relative">
        <AdminHeader />
        <main className="mx-auto flex w-full max-w-[520px] flex-col px-4 py-8 sm:px-6 sm:py-12">
          {children}
        </main>
      </div>
    </div>
  );
}

function AdminGate() {
  const [gate, setGate] = useState<Gate>("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setGate("loading");
    (async () => {
      const res = await apiJson<{ configured: boolean; authenticated: boolean }>(
        "/api/admin/session",
      );
      if (cancelled) return;
      if (!res.ok || !res.data) {
        setGate("error");
        return;
      }
      if (!res.data.configured) setGate("unconfigured");
      else if (res.data.authenticated) setGate("app");
      else setGate("login");
    })();
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiJson<{ authenticated: boolean }>("/api/admin/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      setNotice("ආරක්ෂිතව logout වුණා.");
      setGate("login");
    }
  }, [loggingOut]);

  const expireSession = useCallback(() => {
    setNotice("Session එක ඉවරයි. නැවත login වෙන්න.");
    setGate("login");
  }, []);

  if (gate === "loading") {
    return (
      <CenteredShell>
        <div className="card flex flex-col items-center gap-4 p-8 text-center">
          <LogoMark size={56} className="animate-pulse-soft" />
          <div className="inline-flex items-center gap-2 text-[0.84rem] font-semibold text-muted">
            <Loader2 size={16} className="animate-spin text-brand" />
            Admin portal පරීක්ෂා කරනවා…
          </div>
        </div>
      </CenteredShell>
    );
  }

  if (gate === "error") {
    return (
      <CenteredShell>
        <div className="card p-6 text-center sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-danger-soft text-danger">
            <ServerCrash size={26} />
          </div>
          <h1 className="mt-4 font-display text-[1.35rem] font-extrabold leading-snug text-ink">
            Server එකට සම්බන්ධ වෙන්න බැරි වුණා
          </h1>
          <p className="mx-auto mt-2 max-w-[24rem] text-[0.84rem] leading-relaxed text-muted">
            Internet සම්බන්ධතාවය හෝ hosting සැකසුම් පරීක්ෂා කරලා නැවත උත්සාහ කරන්න.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-5"
            onClick={() => setNonce((n) => n + 1)}
          >
            <RefreshCw size={16} />
            නැවත උත්සාහ කරන්න
          </button>
        </div>
      </CenteredShell>
    );
  }

  if (gate === "unconfigured") {
    return (
      <CenteredShell>
        <div className="card p-6 sm:p-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-accent-soft text-[var(--accent-strong)]">
            <AlertCircle size={26} />
          </div>
          <div className="eyebrow mb-1 mt-4">Admin · Setup අවශ්‍යයි</div>
          <h1 className="font-display text-[1.4rem] font-extrabold leading-snug text-ink">
            Admin portal එක තවම configure කරලා නෑ
          </h1>
          <p className="mt-2 text-[0.85rem] leading-relaxed text-muted">
            Server එකට පහත environment variables දෙක අවශ්‍යයි. ඒවා සකසා app එක නැවත deploy කළ පසු මේ පිටුව refresh කරන්න.
          </p>
          <div className="mt-4 space-y-2.5">
            <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
              <code className="font-mono text-[0.8rem] font-bold text-ink">LICENSE_SECRET</code>
              <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">
                අවම අකුරු 32ක අහඹු secret එකක්. (උදා: terminal එකේ{" "}
                <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.72rem] text-ink ring-1 ring-line">
                  openssl rand -hex 32
                </code>
                ) වැනි එකකින් සාදාගන්න. Request key, approval key සහ entitlement token sign කරන්න මේක භාවිත වේ.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
              <code className="font-mono text-[0.8rem] font-bold text-ink">ADMIN_PASSWORD</code>
              <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">
                Admin portal වෙත පිවිසෙන්නට ඔබේ ශක්තිමත් password එක.
              </p>
            </div>
          </div>
          <p className="mt-4 rounded-2xl bg-brand-soft/60 px-3.5 py-3 text-[0.78rem] leading-relaxed text-ink">
            <strong className="font-extrabold">Vercel:</strong> Project → Settings → Environment Variables වලට එකතු කරලා Redeploy කරන්න. Local dev සඳහා{" "}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.72rem] ring-1 ring-line">.env.local</code> file එකේ දමන්න.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-5 w-full"
            onClick={() => setNonce((n) => n + 1)}
          >
            <RefreshCw size={16} />
            නැවත පරීක්ෂා කරන්න
          </button>
        </div>
      </CenteredShell>
    );
  }

  if (gate === "login") {
    return <AdminLogin notice={notice} onSuccess={() => { setNotice(null); setGate("app"); }} />;
  }

  return <AdminDashboard onLogout={() => void handleLogout()} loggingOut={loggingOut} onSessionExpired={expireSession} />;
}

function AdminLogin({
  notice,
  onSuccess,
}: {
  notice: string | null;
  onSuccess: () => void;
}) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!password) {
      setError("Password එක ඇතුළත් කරන්න.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await apiJson<{ authenticated: boolean }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    setSubmitting(false);
    if (!res.ok || !res.data?.authenticated) {
      setError(errorText(res.code));
      setPassword("");
      inputRef.current?.focus();
      return;
    }
    setPassword("");
    onSuccess();
  }

  return (
    <CenteredShell>
      <div className="animate-enter card p-6 sm:p-8">
        <div className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-brand text-[var(--brand-contrast)] shadow-[0_16px_30px_-18px_var(--brand)]">
          <ShieldCheck size={26} />
        </div>
        <div className="eyebrow mb-1 mt-4">DailyWin · Admin Portal</div>
        <h1 className="font-display text-[1.55rem] font-extrabold leading-snug tracking-[-0.01em] text-ink">
          Admin පිවිසුම
        </h1>
        <p className="mt-1.5 text-[0.85rem] leading-relaxed text-muted">
          Customer request keys පරීක්ෂා කරලා, ඔවුන්ට ගැලපෙන approval keys සාදන්න. මේ පිටුව DailyWin admin කණ්ඩායමට පමණි.
        </p>

        {notice ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[0.79rem] font-semibold leading-relaxed text-ink">
            <Info size={15} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
            {notice}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5" noValidate>
          <label htmlFor="admin-password" className="field-label">
            Admin Password
          </label>
          <div className="relative">
            <input
              ref={inputRef}
              id="admin-password"
              type={show ? "text" : "password"}
              className="input pr-12"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              autoComplete="current-password"
              maxLength={200}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "admin-password-error" : undefined}
            />
            <button
              type="button"
              className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Password සඟවන්න" : "Password පෙන්වන්න"}
              tabIndex={-1}
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {error ? (
            <p
              id="admin-password-error"
              role="alert"
              className="mt-2.5 flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[0.8rem] font-semibold leading-relaxed text-danger"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary btn-lg mt-4 w-full"
            disabled={submitting || !password}
          >
            {submitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                පරීක්ෂා කරනවා…
              </>
            ) : (
              <>
                <Lock size={17} />
                Login වෙන්න
              </>
            )}
          </button>
        </form>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[0.72rem] font-semibold text-muted">
          <Lock size={12} className="text-brand" />
          Session එක පැය 12කට වලංගුයි · HttpOnly cookie එකකින් ආරක්ෂිතයි
        </p>
      </div>

      <a
        href="/"
        className="mx-auto mt-5 inline-flex items-center gap-1.5 text-[0.78rem] font-bold text-muted transition hover:text-brand"
      >
        <ArrowLeft size={14} />
        DailyWin app එකට ආපසු යන්න
      </a>
    </CenteredShell>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

function AdminDashboard({
  onLogout,
  loggingOut,
  onSessionExpired,
}: {
  onLogout: () => void;
  loggingOut: boolean;
  onSessionExpired: () => void;
}) {
  const { toast } = useToast();

  const [keyInput, setKeyInput] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<LookupData | null>(null);

  const [plan, setPlan] = useState<PlanId>("30");
  const [customDays, setCustomDays] = useState("30");

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateData | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const lookupSeq = useRef(0);
  const genSeq = useRef(0);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const parsedRequestKey = useMemo(() => prettyKeyInput(keyInput, "request"), [keyInput]);
  const inputLooksComplete = parsedRequestKey.replace(/-/g, "").length === 2 + 32;

  const resolvedDays = useMemo<number | null>(() => {
    if (plan === "lifetime") return LIFETIME_DAYS;
    if (plan === "custom") {
      const n = Number(customDays);
      if (!customDays.trim() || !Number.isInteger(n) || n < 1 || n > MAX_PLAN_DAYS) return null;
      return n;
    }
    return Number(plan);
  }, [plan, customDays]);

  const planValid = resolvedDays !== null;

  async function handleLookup(e?: React.FormEvent) {
    e?.preventDefault();
    if (lookupLoading) return;
    const seq = ++lookupSeq.current;
    setLookupError(null);
    if (!parsedRequestKey || !inputLooksComplete) {
      setLookupError("සම්පූර්ණ Request key එකක් ඇතුළත් කරන්න (RQ-XXXX-… ආකාරයට).");
      return;
    }
    setLookupLoading(true);
    const res = await apiJson<LookupData>("/api/admin/lookup", {
      method: "POST",
      body: JSON.stringify({ requestKey: parsedRequestKey }),
    });
    if (seq !== lookupSeq.current) return;
    setLookupLoading(false);
    if (res.status === 401) {
      onSessionExpired();
      return;
    }
    if (!res.ok || !res.data) {
      setLookup(null);
      setLookupError(errorText(res.code));
      return;
    }
    setLookup(res.data);
    setKeyInput(res.data.requestKey);
    setGenError(null);
    setResult(null);
  }

  function handleKeyChange(raw: string) {
    const next = prettyKeyInput(raw, "request");
    setKeyInput(next);
    if (lookupError) setLookupError(null);
    if (lookup && next !== lookup.requestKey) {
      lookupSeq.current += 1;
      setLookup(null);
      setResult(null);
      setGenError(null);
    }
  }

  async function handleGenerate() {
    if (generating || !lookup) return;
    if (!planValid || resolvedDays === null) {
      setGenError("Plan කාලය නිවැරදිව තෝරන්න. Custom දින 1 සහ 3650 අතර විය යුතුයි.");
      return;
    }
    const seq = ++genSeq.current;
    setGenerating(true);
    setGenError(null);
    const res = await apiJson<GenerateData>("/api/admin/generate", {
      method: "POST",
      body: JSON.stringify({ requestKey: lookup.requestKey, days: resolvedDays }),
    });
    if (seq !== genSeq.current) return;
    setGenerating(false);
    if (res.status === 401) {
      onSessionExpired();
      return;
    }
    if (!res.ok || !res.data) {
      setGenError(errorText(res.code));
      return;
    }
    const data = res.data;
    setResult(data);
    const item: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      approvalKey: data.approvalKey,
      requestKey: data.requestKey,
      requestIdShort: data.requestIdShort,
      durationDays: data.durationDays,
      lifetime: data.lifetime,
      createdAt: data.serverNow,
      keyExpiresAt: data.keyExpiresAt,
    };
    setHistory((prev) => {
      const next = [item, ...prev].slice(0, 25);
      saveHistory(next);
      return next;
    });
    toast("Approval key එක සාදලා අවසන්! 🎉", { kind: "celebrate", duration: 3800 });
  }

  function clearHistory() {
    setHistory([]);
    saveHistory([]);
    toast("History එක clear කළා.", { kind: "info" });
  }

  const customInvalid =
    plan === "custom" &&
    (!customDays.trim() || !Number.isInteger(Number(customDays)) || Number(customDays) < 1 || Number(customDays) > MAX_PLAN_DAYS);

  const replyMessage = useMemo(() => (result ? buildReplyMessage(result) : ""), [result]);

  return (
    <div className="relative min-h-dvh">
      <AdminHeader onLogout={onLogout} loggingOut={loggingOut} />

      <main className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {/* Intro */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="eyebrow mb-1.5 flex items-center gap-1.5">
              <KeyRound size={13} />
              Approval key generator
            </div>
            <h1 className="font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[2rem]">
              Admin පාලක පුවරුව
            </h1>
            <p className="mt-1.5 max-w-[44rem] text-[0.88rem] leading-relaxed text-muted">
              Customer ගේ Request key එක පරීක්ෂා කරලා, ගෙවීම තහවුරු වූ පසු ඔහුට ගැලපෙන කාලයක් ඇති Approval key එකක් සාදන්න. Approval key එක එක් request key එකකට පමණක් බැඳී ඇත.
            </p>
          </div>
          <span className="pill shrink-0 self-start border border-brand/20 bg-brand-soft text-brand sm:self-auto">
            <UserCheck size={13} />
            Admin ලෙස පිවිසී ඇත
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* LEFT: lookup + plan + generate */}
          <div className="space-y-5 xl:col-span-7">
            {/* Step 1 — lookup */}
            <section className="card p-4 sm:p-5">
              <StepHeader
                n={1}
                icon={Search}
                title="Request key එක පරීක්ෂා කරන්න"
                desc="Customer ගේ request key එක paste කරලා ඔවුන්ගේ නොමිලේ කාලය බලාගන්න."
              />

              <form onSubmit={handleLookup} className="mt-4" noValidate>
                <label htmlFor="admin-request-key" className="field-label">
                  Customer Request Key
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="admin-request-key"
                    type="text"
                    className="input flex-1 break-all font-mono text-[0.8rem] font-semibold uppercase tracking-wide"
                    placeholder="RQ-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                    value={keyInput}
                    onChange={(e) => handleKeyChange(e.target.value)}
                    maxLength={80}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-invalid={Boolean(lookupError)}
                    aria-describedby="admin-request-key-hint"
                  />
                  <button
                    type="submit"
                    className="btn btn-primary shrink-0 sm:w-auto"
                    disabled={lookupLoading || !keyInput}
                  >
                    {lookupLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Search size={16} />
                    )}
                    {lookupLoading ? "සොයනවා…" : "පරීක්ෂා කරන්න"}
                  </button>
                </div>
                <p id="admin-request-key-hint" className="field-hint">
                  Customer Settings → DailyWin License හෝ නොමිලේ කාලය අවසන් වූ පසු එන Paywall තිරයේ තියෙන key එකයි මේ. අකුරු නොගැලපුණත් (I/L/O වැනි) ස්වයංක්‍රීයව නිවැරදි කරයි.
                </p>
              </form>

              {lookupError ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-2xl bg-danger-soft px-3.5 py-3 text-[0.81rem] font-semibold leading-relaxed text-danger"
                >
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {lookupError}
                </p>
              ) : null}

              {lookup ? (
                <div className="mt-4 animate-enter rounded-[20px] border border-brand/25 bg-brand-soft/45 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-[var(--brand-contrast)]">
                        <BadgeCheck size={18} />
                      </span>
                      <div>
                        <div className="text-[0.86rem] font-extrabold leading-tight text-ink">
                          Request key එක වලංගුයි
                        </div>
                        <div className="mt-0.5 font-mono text-[0.72rem] font-semibold text-muted">
                          ID: {lookup.requestIdShort}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`pill ${
                        lookup.trialActive
                          ? "bg-accent-soft text-[var(--accent-strong)]"
                          : "bg-danger-soft text-danger"
                      }`}
                    >
                      {lookup.trialActive ? (
                        <>
                          <Sparkles size={12} />
                          නොමිලේ තව දින {lookup.trialDaysLeft}ක්
                        </>
                      ) : (
                        <>
                          <Clock3 size={13} />
                          නොමිලේ කාලය අවසන්
                        </>
                      )}
                    </span>
                  </div>

                  <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                        Request Key
                      </span>
                      <CopyButton
                        text={lookup.requestKey}
                        tag="lookup-key"
                        message="Request key copy කළා ✅"
                        className="btn btn-soft btn-sm px-2.5 py-1"
                      />
                    </div>
                    <div className="select-all break-all font-mono text-[0.78rem] font-bold leading-relaxed tracking-wide text-ink">
                      {lookup.requestKey}
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-1 gap-2 text-[0.77rem] sm:grid-cols-3">
                    <div className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">
                      <dt className="font-bold text-muted">ලියාපදිංචි වූයේ</dt>
                      <dd className="mt-0.5 font-sans font-extrabold text-ink">
                        {formatDateTime(lookup.issuedAt)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">
                      <dt className="font-bold text-muted">නොමිලේ කාලය අවසන්</dt>
                      <dd className="mt-0.5 font-sans font-extrabold text-ink">
                        {formatDateTime(lookup.trialEndsAt)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">
                      <dt className="font-bold text-muted">Server වේලාව</dt>
                      <dd className="mt-0.5 font-sans font-extrabold text-ink">
                        {formatDateTime(lookup.serverNow)}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : null}
            </section>

            {/* Step 2 — plan */}
            <section
              className={`card p-4 transition sm:p-5 ${
                lookup ? "" : "opacity-75"
              }`}
            >
              <StepHeader
                n={2}
                icon={Sparkles}
                title="Plan කාලය තෝරන්න"
                desc="Customer ගේ ගෙවීමට ගැලපෙන කාලය තෝරන්න. පෙරනිමිය දින 30ක්."
              />

              <div className="mt-4 flex flex-wrap gap-2">
                {PLANS.map((p) => {
                  const active = plan === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPlan(p.id);
                        if (p.id === "custom" && customDays === "30") setCustomDays("30");
                        if (genError) setGenError(null);
                      }}
                      aria-pressed={active}
                      disabled={!lookup}
                      className={`relative rounded-2xl border px-3.5 py-2.5 text-left transition disabled:cursor-not-allowed ${
                        active
                          ? "border-brand bg-brand-soft text-brand shadow-[inset_0_0_0_1px_var(--brand)]"
                          : "border-line bg-surface-2 text-ink hover:border-line-strong"
                      }`}
                    >
                      <span className="block text-[0.84rem] font-extrabold leading-tight">
                        {p.label}
                      </span>
                      {p.sub ? (
                        <span
                          className={`mt-0.5 block text-[0.64rem] font-bold ${
                            active ? "text-brand/80" : "text-muted"
                          }`}
                        >
                          {p.sub}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {plan === "custom" ? (
                <div className="mt-3.5 animate-enter">
                  <label htmlFor="admin-custom-days" className="field-label">
                    Custom දින ගණන (1 – {MAX_PLAN_DAYS})
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      id="admin-custom-days"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_PLAN_DAYS}
                      step={1}
                      className="input no-spin w-full font-sans text-[0.92rem] font-bold sm:max-w-[11rem]"
                      value={customDays}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
                        setCustomDays(v);
                        if (genError) setGenError(null);
                      }}
                      disabled={!lookup}
                      aria-invalid={customInvalid}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[14, 60, 180, 730].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[0.74rem] font-bold text-muted transition hover:border-brand/40 hover:text-ink disabled:opacity-50"
                          onClick={() => setCustomDays(String(n))}
                          disabled={!lookup}
                        >
                          දින {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  {customInvalid ? (
                    <p className="mt-1.5 text-[0.76rem] font-semibold text-danger">
                      දින ගණන 1 සහ {MAX_PLAN_DAYS} අතර සම්පූර්ණ සංඛ්‍යාවක් විය යුතුයි.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[0.76rem] leading-relaxed text-ink">
                <Clock3 size={14} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
                <span>
                  Approval key එක සෑදූ දින සිට <strong className="font-extrabold">දින 7ක්</strong> ඇතුළත customer එය app එකට ඇතුළත් කළ යුතුයි. ඇතුළත් කළ විට, නොමිලේ කාලය / දැනට ඇති plan එක අවසන් වූ පසුව මේ දින ගණන එකතු වේ.
                </span>
              </div>
            </section>

            {/* Step 3 — generate */}
            <section className={`card p-4 transition sm:p-5 ${lookup ? "" : "opacity-75"}`}>
              <StepHeader
                n={3}
                icon={KeyRound}
                title="Approval key එක සාදන්න"
                desc="Request key එකට බැඳුණු, අත්සන් කළ approval key එකක් ජනනය කරන්න."
              />

              {!lookup ? (
                <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface-2/60 px-3.5 py-3 text-[0.79rem] leading-relaxed text-muted">
                  පළමුව ඉහළින් customer ගේ Request key එක පරීක්ෂා කරන්න. එවිට මේ බොත්තම සක්‍රීය වේ.
                </p>
              ) : (
                <div className="mt-4">
                  {genError ? (
                    <p
                      role="alert"
                      className="mt-3 flex items-start gap-2 rounded-2xl bg-danger-soft px-3.5 py-3 text-[0.81rem] font-semibold leading-relaxed text-danger"
                    >
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      {genError}
                    </p>
                  ) : null}

                  <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[0.78rem] font-semibold leading-relaxed text-muted">
                    <span>Request ID</span>
                    <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.72rem] font-bold text-ink ring-1 ring-line">
                      {lookup.requestIdShort}
                    </code>
                    <span>·</span>
                    <span>
                      ලැබෙන plan:{" "}
                      <strong className="font-extrabold text-ink">
                        {planValid && resolvedDays !== null
                          ? resolvedDays === LIFETIME_DAYS
                            ? "සදාකාලික ප්‍රවේශය"
                            : `දින ${resolvedDays}ක්`
                          : "—"}
                      </strong>
                    </span>
                  </p>

                  <button
                    type="button"
                    className="btn btn-primary btn-lg mt-3 w-full"
                    onClick={() => void handleGenerate()}
                    disabled={generating || !planValid}
                  >
                    {generating ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        Key එක සාදනවා…
                      </>
                    ) : (
                      <>
                        <KeyRound size={18} />
                        Approval Key එක සාදන්න
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>

            {/* How it works */}
            <section className="rounded-[24px] border border-line bg-surface-2/60 p-4 sm:p-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-[0.84rem] font-extrabold text-ink">
                <Info size={15} className="text-brand" />
                වැඩ කරන ආකාරය
              </div>
              <ol className="space-y-2 text-[0.79rem] leading-relaxed text-muted">
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.66rem] font-extrabold text-brand">
                    1
                  </span>
                  <span>Customer Rs 50 reload කරලා receipt/screenshot එක request key එකත් සමඟ WhatsApp කරනවා.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.66rem] font-extrabold text-brand">
                    2
                  </span>
                  <span>ඔබ reload එක තහවුරු කරලා, ඔවුන්ගේ request key එක උඩින් පරීක්ෂා කරනවා.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.66rem] font-extrabold text-brand">
                    3
                  </span>
                  <span>Plan එක තෝරලා approval key එක සාදලා, පහත reply message එක copy කරලා customer ට එවනවා.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.66rem] font-extrabold text-brand">
                    4
                  </span>
                  <span>Customer app එකේ approval key එක paste කළ විට DailyWin ඔවුන්ට සක්‍රීය වේ. Key එක දින 7කින් ඉකුත් වේ — කලින්ම එවන්න.</span>
                </li>
              </ol>
            </section>
          </div>

          {/* RIGHT: result + history */}
          <div className="space-y-5 xl:col-span-5">
            {/* Result */}
            <section className="card overflow-hidden">
              <div className="relative overflow-hidden bg-gradient-to-br from-[#1b6551] via-[#155442] to-[#0e3a2e] p-5 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.07]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-[#FFB45E]/15 blur-2xl"
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex items-center gap-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-white/70">
                      <KeyRound size={13} />
                      Approval Key
                    </div>
                    <h2 className="font-display text-[1.18rem] font-extrabold leading-snug">
                      {result ? "Approval key එක සූදානම්! 🎉" : "සාදන ලද key එක මෙතන පෙන්වයි"}
                    </h2>
                    <p className="mt-1 max-w-[20rem] text-[0.78rem] leading-relaxed text-white/80">
                      {result
                        ? "පහත key එක copy කරලා customer ට එවන්න. Reply message එකත් copy කරගන්න පුළුවන්."
                        : "Request key එක පරීක්ෂා කරලා plan එක තෝරලා key එක සාදන්න."}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#FFC98A] backdrop-blur-sm">
                    {result ? <BadgeCheck size={22} /> : <Lock size={20} />}
                  </span>
                </div>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                {result ? (
                  <>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                          Approval Key · {result.requestIdShort}
                        </span>
                        <CopyButton
                          text={result.approvalKey}
                          tag="result-key"
                          message="Approval key copy කළා ✅"
                          label="Key copy"
                          className="btn btn-soft btn-sm"
                        />
                      </div>
                      <div className="select-all break-all rounded-2xl border border-brand/30 bg-brand-soft/50 px-3.5 py-3 font-mono text-[0.8rem] font-bold leading-relaxed tracking-wide text-ink">
                        {result.approvalKey}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 text-[0.77rem] sm:grid-cols-2">
                      <div className="rounded-2xl bg-surface-2 px-3.5 py-2.5 ring-1 ring-line">
                        <div className="flex items-center gap-1.5 font-bold text-muted">
                          <Sparkles size={13} className="text-brand" />
                          Plan එක
                        </div>
                        <div className="mt-0.5 text-[0.86rem] font-extrabold text-ink">
                          {planSummary(result.durationDays, result.lifetime)}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-2 px-3.5 py-2.5 ring-1 ring-line">
                        <div className="flex items-center gap-1.5 font-bold text-muted">
                          <Clock3 size={13} className="text-[var(--accent-strong)]" />
                          Key එක ඉකුත් වන වේලාව
                        </div>
                        <div className="mt-0.5 font-sans text-[0.82rem] font-extrabold text-ink">
                          {formatDateTime(result.keyExpiresAt)}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-surface-2 px-3.5 py-2.5 ring-1 ring-line sm:col-span-2">
                        <div className="flex items-center gap-1.5 font-bold text-muted">
                          <CheckCircle2 size={13} className="text-brand" />
                          Customer ට ලැබෙන වලංගු කාලය (ඇස්තමේන්තුව)
                        </div>
                        <div className="mt-0.5 font-sans text-[0.86rem] font-extrabold text-ink">
                          {result.lifetime
                            ? "සදාකාලිකයි — කිසිදා අවසන් නොවේ 🎉"
                            : result.estimatedValidUntil
                              ? `${formatDateTime(result.estimatedValidUntil)} දක්වා`
                              : "Customer සක්‍රීය කරන වේලාවෙන් පසු"}
                        </div>
                        {!result.lifetime ? (
                          <p className="mt-1 text-[0.7rem] leading-relaxed text-muted">
                            නොමිලේ කාලය (අවසන් {formatDateTime(result.trialEndsAt)}) හෝ දැනට ඇති plan එක අවසන් වූ පසුව දින {result.durationDays} ආරම්භ වේ. Customer key එක සක්‍රීය කරන වේලාව අනුව සැබෑ දිනය වෙනස් විය හැක.
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                          Customer ට එවිය යුතු Reply Message
                        </span>
                        <CopyButton
                          text={replyMessage}
                          tag="reply-message"
                          message="Reply message එක copy කළා ✅"
                          label="Message copy"
                          className="btn btn-primary btn-sm"
                        />
                      </div>
                      <pre className="max-h-[16rem] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl border border-line bg-surface-2 px-3.5 py-3 font-sans text-[0.78rem] leading-relaxed text-ink">
                        {replyMessage}
                      </pre>
                    </div>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(replyMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-whatsapp btn-sm w-full"
                    >
                      <MessageCircle size={15} />
                      WhatsApp වලින් යවන්න (message එක සූදානම්)
                    </a>
                  </>
                ) : (
                  <div className="rounded-2xl border border-dashed border-line bg-surface-2/50 px-4 py-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-muted ring-1 ring-line">
                      <KeyRound size={22} />
                    </div>
                    <p className="mx-auto mt-3 max-w-[19rem] text-[0.8rem] leading-relaxed text-muted">
                      සාදන ලද Approval key එක, එය වලංගු කාලය සහ customer ට එවිය යුතු message එක මෙතන පෙන්වයි.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* History */}
            <section className="card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <History size={17} />
                  </span>
                  <div>
                    <h2 className="font-display text-[1.02rem] font-extrabold leading-tight text-ink">
                      මෑතදී සාදන ලද keys
                    </h2>
                    <p className="text-[0.72rem] text-muted">
                      මේ browser එකේ පමණක් සුරැකේ · අවසන් 25ක්
                    </p>
                  </div>
                </div>
                {history.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm px-2.5"
                    onClick={clearHistory}
                    title="History clear කරන්න"
                    aria-label="History clear කරන්න"
                  >
                    <Trash2 size={14} />
                  </button>
                ) : null}
              </div>

              {history.length === 0 ? (
                <p className="mt-3.5 rounded-2xl border border-dashed border-line px-3.5 py-4 text-center text-[0.78rem] leading-relaxed text-muted">
                  තවම keys සාදා නැහැ. ඔබ සාදන key එකක් මෙතනට එකතු වේ — පස්සේ නැවත copy කරගන්න පහසු වේවි.
                </p>
              ) : (
                <ul className="mt-3.5 space-y-2">
                  {history.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl border border-line bg-surface-2/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="pill bg-brand-soft text-brand">
                            {item.lifetime ? "Lifetime" : `දින ${item.durationDays}`}
                          </span>
                          <span className="truncate font-mono text-[0.68rem] font-semibold text-muted">
                            {item.requestIdShort}
                          </span>
                        </div>
                        <CopyButton
                          text={item.approvalKey}
                          tag={`history-${item.id}`}
                          message="History එකෙන් key එක copy කළා ✅"
                          label="Copy"
                          className="btn btn-soft btn-sm px-2.5 py-1"
                        />
                      </div>
                      <div className="mt-1.5 select-all break-all rounded-lg bg-surface px-2.5 py-1.5 font-mono text-[0.7rem] font-semibold leading-relaxed text-ink ring-1 ring-line">
                        {item.approvalKey}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[0.68rem] font-semibold text-muted">
                        <span>සාදන ලදී: {formatDateTime(item.createdAt)}</span>
                        <span>Key ඉකුත් වේ: {formatDateTime(item.keyExpiresAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Security note */}
            <section className="rounded-[24px] border border-line bg-surface-2/60 p-4 text-[0.76rem] leading-relaxed text-muted">
              <div className="mb-1.5 flex items-center gap-1.5 font-extrabold text-ink">
                <ShieldCheck size={15} className="text-brand" />
                ආරක්ෂක සටහන්
              </div>
              <ul className="space-y-1.5">
                <li>• Approval keys සියල්ල server එකේ <code className="rounded bg-surface px-1 font-mono text-[0.7rem] text-ink ring-1 ring-line">LICENSE_SECRET</code> එකෙන් HMAC අත්සන් කරලා තියෙන නිසා වෙනස් කරන්න බැහැ.</li>
                <li>• Key එකක් එක් request key එකකට පමණක් වලංගුයි. දින 7කට පසු ඉබේම ඉකුත් වේ.</li>
                <li>• Admin password එක වෙන කිසිවෙකුට බෙදා නොගන්න; session එක පැය 12කට පසු ඉවර වේ.</li>
                <li>• දත්ත ගබඩාවක් නැති නිසා request key එක නැති වුණොත් customer ට අලුත් request key එකක් ලබාගන්න කියන්න (දත්ත ඉතිරි වේ).</li>
              </ul>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function StepHeader({
  n,
  icon: Icon,
  title,
  desc,
}: {
  n: number;
  icon: React.ElementType;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="relative shrink-0">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Icon size={20} />
        </span>
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand font-sans text-[0.66rem] font-extrabold text-[var(--brand-contrast)] ring-2 ring-[var(--surface)]">
          {n}
        </span>
      </div>
      <div className="min-w-0">
        <h2 className="font-display text-[1.06rem] font-extrabold leading-snug text-ink">{title}</h2>
        <p className="mt-0.5 text-[0.79rem] leading-relaxed text-muted">{desc}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

export function AdminClient() {
  return (
    <ToastProvider>
      <AdminGate />
    </ToastProvider>
  );
}
