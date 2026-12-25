"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Download,
  Flame,
  Info,
  Loader2,
  MessageCircle,
  Monitor,
  Moon,
  RefreshCw,
  Repeat2,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  WifiOff,
  ListTodo,
} from "lucide-react";
import { StoreProvider, useStore } from "@/lib/store";
import { ToastProvider, useToast } from "@/components/ui/ToastProvider";
import { InstallProvider, useInstall } from "@/components/InstallProvider";
import { Brand, LogoMark } from "@/components/ui/Logo";
import { Onboarding } from "@/components/onboarding/Onboarding";
import {
  ActivationModal,
  PaywallScreen,
} from "@/components/license/ActivationFlow";
import { DaySummaryModal } from "@/components/DaySummaryModal";
import { MissionPassed } from "@/components/MissionPassed";
import { TaskModal } from "@/components/tasks/TaskModal";
import { TomorrowPlanModal } from "@/components/tasks/TomorrowPlanModal";
import { TodayView } from "@/components/views/TodayView";
import { ScheduleView } from "@/components/views/ScheduleView";
import { GoalsView } from "@/components/views/GoalsView";
import { InsightsView } from "@/components/views/InsightsView";
import { SettingsView } from "@/components/views/SettingsView";
import {
  licenseErrorMessage,
  useLicense,
  type UseLicenseResult,
} from "@/lib/useLicense";
import {
  collectDueReminders,
  loadFiredReminders,
  saveFiredReminders,
} from "@/lib/reminders";
import { showBrowserNotification } from "@/lib/notify";
import { getDayActivity, getGoalProgress, getInsights } from "@/lib/stats";
import { pickDailyQuote } from "@/lib/quotes";
import {
  DAY_MS,
  dayOfYear,
  formatDateTime,
  formatDayHeading,
  todayKey,
} from "@/lib/dates";
import type { CelebrationStyle, Task, TaskInput, ThemePref, ViewId } from "@/lib/types";

const SUMMARY_SEEN_KEY = "dailywin-summary-seen";
const CELEBRATED_KEY = "dailywin-celebrations-v1";
const VIEW_IDS: ViewId[] = ["today", "schedule", "goals", "insights", "settings"];

function loadCelebrated(): Record<string, number> | null {
  try {
    const raw = window.localStorage.getItem(CELEBRATED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

const NAV_ITEMS: { id: ViewId; label: string; short: string; icon: React.ElementType }[] = [
  { id: "today", label: "අදේ වැඩ", short: "අද", icon: ListTodo },
  { id: "schedule", label: "Daily Routine", short: "Routine", icon: Repeat2 },
  { id: "goals", label: "Goals", short: "Goals", icon: Target },
  { id: "insights", label: "ප්‍රගතිය", short: "ප්‍රගතිය", icon: TrendingUp },
  { id: "settings", label: "සැකසුම්", short: "සැකසුම්", icon: Settings2 },
];

const VIEW_TITLES: Record<ViewId, string> = {
  today: "අදේ වැඩ",
  schedule: "Daily Routine",
  goals: "Goals",
  insights: "ප්‍රගතිය",
  settings: "සැකසුම්",
};

const THEME_ORDER: ThemePref[] = ["light", "dark", "system"];
const THEME_LABEL: Record<ThemePref, string> = {
  light: "දීප්ත",
  dark: "අඳුරු",
  system: "පද්ධතිය",
};

type LicenseTone = "trial" | "paid" | "lifetime";

function isViewId(value: string | null): value is ViewId {
  return value !== null && (VIEW_IDS as string[]).includes(value);
}

function licenseToneAndLabel(license: UseLicenseResult): {
  tone: LicenseTone;
  short: string;
  full: string;
} {
  if (license.lifetime) {
    return { tone: "lifetime", short: "Lifetime", full: "Lifetime ප්‍රවේශය සක්‍රීයයි" };
  }
  if (license.paidActive) {
    return { tone: "paid", short: "සක්‍රීය", full: "DailyWin සක්‍රීයයි" };
  }
  return {
    tone: "trial",
    short: `දින ${license.trialDaysLeft}`,
    full: `නොමිලේ තව දින ${license.trialDaysLeft}ක්`,
  };
}

function PillIcon({ tone }: { tone: LicenseTone }) {
  if (tone === "lifetime") return <BadgeCheck size={13} />;
  if (tone === "paid") return <ShieldCheck size={13} />;
  return <Sparkles size={13} />;
}

function supportWhatsAppUrl(): string {
  return `https://wa.me/94787386366?text=${encodeURIComponent(
    "ආයුබෝවන් DailyWin Admin! මට DailyWin app එකේ ගැටලුවක් තියෙනවා — ",
  )}`;
}

/* ------------------------------------------------------------------ */
/* Loading / error screens                                             */
/* ------------------------------------------------------------------ */

function SplashScreen({ label = "DailyWin සූදානම් වෙනවා…" }: { label?: string }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-soft opacity-70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-accent-soft opacity-80 blur-3xl"
      />
      <div className="relative animate-pop">
        <LogoMark size={76} className="drop-shadow-[0_18px_30px_rgba(21,84,66,0.3)]" />
      </div>
      <h1 className="relative mt-5 font-display text-[1.7rem] font-extrabold tracking-[-0.02em] text-ink">
        DailyWin
      </h1>
      <p className="relative mt-0.5 text-[0.8rem] font-bold tracking-wide text-muted">Daily Flow</p>
      <div className="relative mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-4 py-2 text-[0.78rem] font-semibold text-muted backdrop-blur">
        <Loader2 size={15} className="animate-spin text-brand" />
        {label}
      </div>
    </div>
  );
}

function LicenseErrorScreen({
  code,
  onRetry,
  onFresh,
}: {
  code: string;
  onRetry: () => void;
  onFresh: () => void;
}) {
  const isConfig = code === "SERVER_CONFIG" || code === "INTERNAL";
  const canFresh = code === "INVALID_REQUEST_KEY";
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-accent-soft opacity-70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-brand-soft opacity-80 blur-3xl"
      />
      <div className="card relative w-full max-w-[540px] p-6 text-center sm:p-8">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-danger-soft text-danger">
          {isConfig ? <AlertTriangle size={28} /> : <WifiOff size={28} />}
        </div>
        <div className="eyebrow mb-1.5 mt-4">DailyWin · සම්බන්ධ වීමේ ගැටලුවක්</div>
        <h1 className="font-display text-[1.45rem] font-extrabold leading-snug text-ink sm:text-[1.65rem]">
          {isConfig ? "DailyWin තවම සූදානම් නෑ" : "DailyWin වෙත සම්බන්ධ වෙන්න බැරි වුණා"}
        </h1>
        <p className="mx-auto mt-2.5 max-w-[28rem] text-[0.86rem] leading-relaxed text-muted">
          {licenseErrorMessage(code)}
        </p>

        {isConfig ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-surface-2 px-3.5 py-3 text-left text-[0.77rem] leading-relaxed text-muted">
            <Info size={15} className="mt-0.5 shrink-0 text-brand" />
            <span>
              Hosting සැකසුම් පරීක්ෂා කරන්න:{" "}
              <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[0.72rem] font-semibold text-ink ring-1 ring-line">
                LICENSE_SECRET
              </code>{" "}
              (අවම අකුරු 32) සහ{" "}
              <code className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[0.72rem] font-semibold text-ink ring-1 ring-line">
                ADMIN_PASSWORD
              </code>{" "}
              environment variables ලෙස සකසා ඇත්දැයි බලන්න.
            </span>
          </div>
        ) : null}

        {canFresh ? (
          <p className="mt-3 rounded-2xl bg-surface-2 px-3.5 py-3 text-[0.77rem] leading-relaxed text-muted">
            Request key එක අවලංගු වී ඇත්නම්, අලුත් request key එකක් සාදා නැවත ආරම්භ කරන්න පුළුවන්. දැනට ඇති වැඩ ටික ඉතිරි වේ.
          </p>
        ) : null}

        <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <RefreshCw size={16} />
            නැවත උත්සාහ කරන්න
          </button>
          {canFresh ? (
            <button type="button" className="btn btn-ghost" onClick={onFresh}>
              අලුත් request key එකක් සාදන්න
            </button>
          ) : (
            <a
              href={supportWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
            >
              <MessageCircle size={16} />
              WhatsApp සහාය
            </a>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-[0.72rem] font-semibold text-muted">
          <LogoMark size={18} />
          DailyWin · Daily Flow
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* App shell pieces                                                    */
/* ------------------------------------------------------------------ */

function Sidebar({
  view,
  onNavigate,
  license,
  onOpenActivation,
  installed,
  onInstall,
  quote,
  streak,
  todayDone,
  todayTarget,
  displayName,
}: {
  view: ViewId;
  onNavigate: (view: ViewId) => void;
  license: UseLicenseResult;
  onOpenActivation: () => void;
  installed: boolean;
  onInstall: () => void;
  quote: string;
  streak: number;
  todayDone: number;
  todayTarget: number;
  displayName: string;
}) {
  const { tone } = licenseToneAndLabel(license);
  const trialPercentLeft = Math.max(
    0,
    Math.min(100, Math.round((license.trialMsLeft / (3 * DAY_MS)) * 100)),
  );

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[280px] flex-col overflow-y-auto border-r border-line bg-surface/80 px-5 py-6 backdrop-blur-xl lg:flex">
      <div className="px-2">
        <Brand size={40} subtitle="Daily Flow" />
      </div>

      <nav className="mt-8 space-y-1.5" aria-label="ප්‍රධාන මෙනුව">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              data-active={active}
              aria-current={active ? "page" : undefined}
              className="nav-item group"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  active
                    ? "bg-brand text-[var(--brand-contrast)] shadow-[0_10px_18px_-12px_var(--brand)]"
                    : "bg-surface-2 text-muted ring-1 ring-line group-hover:text-ink"
                }`}
              >
                <Icon size={18} />
              </span>
              <span className="flex-1 text-left">{item.label}</span>
              {item.id === "today" ? (
                <span
                  className={`rounded-full px-2 py-0.5 font-sans text-[0.68rem] font-extrabold ${
                    active ? "bg-surface text-brand" : "bg-surface-2 text-muted"
                  }`}
                >
                  {todayDone}/{todayTarget}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Daily motivation */}
      <div className="relative mt-5 overflow-hidden rounded-[22px] border border-line bg-gradient-to-br from-surface to-surface-2 p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-accent-soft opacity-80 blur-xl"
        />
        <div className="relative flex items-center justify-between gap-2">
          <span className="eyebrow flex items-center gap-1.5">
            <Sparkles size={12} />
            අදේ සිතුවිල්ල
          </span>
          {streak > 0 ? (
            <span className="pill bg-accent-soft text-[var(--accent-strong)]">
              <Flame size={12} />
              දින {streak}
            </span>
          ) : null}
        </div>
        <p className="font-editorial relative mt-2.5 text-[0.88rem] font-semibold leading-[1.75] text-ink">
          “{quote}”
        </p>
        <div className="relative mt-3 border-t border-line pt-3 text-[0.72rem] font-semibold text-muted">
          {displayName} · ඔබේ Flow එක ඔබේ අතේ
        </div>
      </div>

      <div className="mt-auto space-y-2.5 pt-5">
        {/* License mini card */}
        <button
          type="button"
          onClick={onOpenActivation}
          className="card-hover group w-full rounded-[20px] border border-line bg-surface p-3.5 text-left hover:border-brand/40 hover:shadow-[var(--card-shadow)]"
        >
          <div className="flex items-start gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                tone === "trial"
                  ? "bg-accent-soft text-[var(--accent-strong)]"
                  : "bg-brand-soft text-brand"
              }`}
            >
              {tone === "trial" ? (
                <Sparkles size={17} />
              ) : tone === "lifetime" ? (
                <BadgeCheck size={17} />
              ) : (
                <ShieldCheck size={17} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              {tone === "lifetime" ? (
                <>
                  <div className="text-[0.82rem] font-extrabold leading-tight text-ink">
                    Lifetime ප්‍රවේශය
                  </div>
                  <p className="mt-0.5 text-[0.71rem] leading-relaxed text-muted">
                    DailyWin සදහටම ඔබේ — renewal අවශ්‍ය නැහැ.
                  </p>
                </>
              ) : tone === "paid" ? (
                <>
                  <div className="text-[0.82rem] font-extrabold leading-tight text-ink">
                    DailyWin සක්‍රීයයි
                  </div>
                  <p className="mt-0.5 text-[0.71rem] leading-relaxed text-muted">
                    {license.entitlement?.validUntil
                      ? `${formatDateTime(license.entitlement.validUntil)} දක්වා වලංගුයි.`
                      : "Plan එක සක්‍රීයයි."}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.82rem] font-extrabold leading-tight text-ink">
                      නොමිලේ අත්දැකීම
                    </span>
                    <span className="shrink-0 font-sans text-[0.68rem] font-extrabold text-[var(--accent-strong)]">
                      තව දින {license.trialDaysLeft}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#ffcf8f] to-[var(--accent)] transition-[width] duration-700"
                      style={{ width: `${trialPercentLeft}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[0.71rem] leading-relaxed text-muted">
                    දිගටම පාවිච්චි කරන්න Rs 50 reload එකකින් approval key එකක් ගන්න.
                  </p>
                </>
              )}
            </div>
          </div>
          {tone !== "lifetime" ? (
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2.5 text-[0.72rem] font-extrabold text-brand">
              <span>{tone === "trial" ? "Approval key එකක් ලබාගන්න" : "තව කාලයක් එකතු කරන්න"}</span>
              <span className="transition group-hover:translate-x-0.5">→</span>
            </div>
          ) : null}
        </button>

        {installed ? (
          <div className="flex items-center gap-2 rounded-2xl border border-brand/20 bg-brand-soft/60 px-3.5 py-2.5 text-[0.76rem] font-bold text-brand">
            <CheckCircle2 size={15} className="shrink-0" />
            DailyWin install කරලා තියෙනවා
          </div>
        ) : (
          <button type="button" onClick={onInstall} className="btn btn-soft btn-sm w-full">
            <Download size={15} />
            Phone එකට install කරන්න
          </button>
        )}

        <p className="px-1 text-center text-[0.66rem] font-semibold text-muted">
          DailyWin v1.0 · දත්ත මේ උපාංගයේම ආරක්ෂිතයි
        </p>
      </div>
    </aside>
  );
}

function TopBar({
  nowMs,
  license,
  onOpenSummary,
  onOpenActivation,
  installed,
  onInstall,
  theme,
  onCycleTheme,
}: {
  nowMs: number;
  license: UseLicenseResult;
  onOpenSummary: () => void;
  onOpenActivation: () => void;
  installed: boolean;
  onInstall: () => void;
  theme: ThemePref;
  onCycleTheme: () => void;
}) {
  const dateLabel = formatDayHeading(todayKey(new Date(nowMs)), true);
  const { tone, short, full } = licenseToneAndLabel(license);
  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  const pillClass =
    tone === "lifetime"
      ? "border-brand bg-brand text-[var(--brand-contrast)]"
      : tone === "paid"
        ? "border-brand/25 bg-brand-soft text-brand"
        : "border-[var(--accent)]/35 bg-accent-soft text-[var(--accent-strong)]";

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-2 px-4 sm:px-7 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <div className="lg:hidden">
            <Brand size={32} />
          </div>
          <div className="hidden min-w-0 items-center gap-2 lg:flex">
            <CalendarDays size={15} className="shrink-0 text-brand" />
            <span className="truncate text-[0.82rem] font-bold text-ink">{dateLabel}</span>
            <span className="hidden h-4 w-px bg-line xl:block" />
            <span className="hidden truncate text-[0.78rem] font-semibold text-muted xl:block">
              ඔබේ දවස, ඔබේ Flow එක
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenSummary}
            className="icon-btn sm:w-auto sm:gap-1.5 sm:rounded-full sm:px-3"
            title="දවසේ සාරාංශය"
            aria-label="දවසේ සාරාංශය"
          >
            <Sparkles size={16} className="text-accent" />
            <span className="hidden text-[0.78rem] font-bold text-ink sm:inline">දවසේ සාරාංශය</span>
          </button>

          {!installed ? (
            <button
              type="button"
              onClick={onInstall}
              className="icon-btn sm:w-auto sm:gap-1.5 sm:rounded-full sm:border sm:border-line sm:bg-surface sm:px-3"
              title="DailyWin install කරන්න"
              aria-label="DailyWin install කරන්න"
            >
              <Download size={16} />
              <span className="hidden text-[0.78rem] font-bold text-ink md:inline">Install</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onCycleTheme}
            className="icon-btn"
            title={`තේමාව: ${THEME_LABEL[theme]} (වෙනස් කරන්න click කරන්න)`}
            aria-label={`තේමාව වෙනස් කරන්න. දැන්: ${THEME_LABEL[theme]}`}
          >
            <ThemeIcon size={17} />
          </button>

          <button
            type="button"
            onClick={onOpenActivation}
            title={full}
            className={`pill border transition hover:brightness-95 ${pillClass}`}
          >
            <PillIcon tone={tone} />
            <span className="font-sans sm:hidden">{tone === "trial" ? short : short}</span>
            <span className="hidden sm:inline">{full}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function BottomNav({
  view,
  onNavigate,
}: {
  view: ViewId;
  onNavigate: (view: ViewId) => void;
}) {
  return (
    <nav
      aria-label="ප්‍රධාන මෙනුව"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/92 shadow-[0_-14px_34px_-24px_rgba(10,30,24,0.45)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-0.5 px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1 text-[0.72rem] font-extrabold leading-tight transition ${
                active ? "text-brand" : "text-muted active:text-ink"
              }`}
            >
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-full transition-all duration-300 ${
                  active ? "bg-brand-soft scale-105" : ""
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.5 : 2.1} />
              </span>
              {item.short}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

function DailyWinRoot() {
  const { data, hydrated, updateSettings, rolloverToday } = useStore();
  const license = useLicense();
  const { toast } = useToast();
  const install = useInstall();
  const { installed: installInstalled, requestInstall, guideOpen: guideIsOpen } = install;

  const [view, setView] = useState<ViewId>("today");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [taskModal, setTaskModal] = useState<{
    open: boolean;
    task: Task | null;
    defaults?: Partial<TaskInput>;
  }>({ open: false, task: null });
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);
  const [tomorrowPlanOpen, setTomorrowPlanOpen] = useState(false);
  const [celebration, setCelebration] = useState<{ style: CelebrationStyle } | null>(null);

  const celebratedRef = useRef<Record<string, number> | null>(null);
  const celebratedSeedRef = useRef(false);
  const celebrationOpenRef = useRef(false);
  celebrationOpenRef.current = celebration !== null;

  const openTomorrowPlan = useCallback(() => setTomorrowPlanOpen(true), []);

  const dataRef = useRef(data);
  dataRef.current = data;
  const licenseRef = useRef(license);
  licenseRef.current = license;
  const modalOpenRef = useRef(false);
  modalOpenRef.current =
    taskModal.open || summaryOpen || activationOpen || guideIsOpen || tomorrowPlanOpen;

  /* ---------- URL <-> view ---------- */
  useEffect(() => {
    const read = () => {
      const raw = new URLSearchParams(window.location.search).get("view");
      if (isViewId(raw)) setView(raw);
      else if (raw === null) setView("today");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const goView = useCallback((next: ViewId) => {
    setView(next);
    try {
      const url = new URL(window.location.href);
      if (next === "today") url.searchParams.delete("view");
      else url.searchParams.set("view", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // URL sync is best-effort only.
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const desired =
      view === "today" ? "DailyWin — Daily Flow" : `${VIEW_TITLES[view]} · DailyWin`;
    document.title = desired;
    // On a direct deep-link load (e.g. `/?view=schedule`), React finishes
    // hydrating the server-rendered <title> a moment after mount and would
    // overwrite the title above. Keep the in-app view title in sync.
    const titleEl = document.querySelector("title");
    if (!titleEl) return;
    const observer = new MutationObserver(() => {
      if (document.title !== desired) document.title = desired;
    });
    observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [view]);

  /* ---------- Clock ---------- */
  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = window.setInterval(tick, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  /* ---------- Day rollover ---------- */
  useEffect(() => {
    if (!hydrated) return;
    rolloverToday();
    const timer = window.setInterval(rolloverToday, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") rolloverToday();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [hydrated, rolloverToday]);

  /* ---------- Theme ---------- */
  const themePref = data.settings.theme;
  useEffect(() => {
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
    } catch {
      mq = null;
    }
    const apply = () => {
      const dark = themePref === "dark" || (themePref === "system" && Boolean(mq?.matches));
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      try {
        window.localStorage.setItem("dailywin-theme", themePref);
      } catch {
        // ignore
      }
    };
    apply();
    if (themePref === "system" && mq) {
      mq.addEventListener("change", apply);
      return () => mq?.removeEventListener("change", apply);
    }
  }, [themePref]);

  const cycleTheme = useCallback(() => {
    const current = dataRef.current.settings.theme;
    const next = THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length]!;
    updateSettings({ theme: next });
    toast(`තේමාව: ${THEME_LABEL[next]}`, { kind: "info", duration: 1800 });
  }, [toast, updateSettings]);

  /* ---------- Task modal ---------- */
  const openTaskModal = useCallback(
    (opts?: { task?: Task; defaults?: Partial<TaskInput> }) => {
      setTaskModal({ open: true, task: opts?.task ?? null, defaults: opts?.defaults });
    },
    [],
  );
  const closeTaskModal = useCallback(() => {
    setTaskModal({ open: false, task: null, defaults: undefined });
  }, []);

  /* ---------- Day summary ---------- */
  const openSummary = useCallback(() => {
    try {
      window.localStorage.setItem(SUMMARY_SEEN_KEY, todayKey());
    } catch {
      // ignore
    }
    setSummaryOpen(true);
  }, []);

  /* ---------- "Show all tasks" (from the summary modal) ---------- */
  useEffect(() => {
    const onShowAll = (event: Event) => {
      const detail = (event as CustomEvent<{ replay?: boolean } | undefined>).detail;
      if (detail?.replay) return;
      goView("today");
      window.setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent("dailywin-show-all-tasks", { detail: { replay: true } }),
        );
      }, 80);
    };
    window.addEventListener("dailywin-show-all-tasks", onShowAll);
    return () => window.removeEventListener("dailywin-show-all-tasks", onShowAll);
  }, [goView]);

  /* ---------- Reminder engine ---------- */
  const firedRef = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    if (firedRef.current === null) firedRef.current = loadFiredReminders();
  }, []);

  const remindersEnabled =
    hydrated && data.settings.onboarded && license.hasAccess && license.phase === "ready";

  useEffect(() => {
    if (!remindersEnabled) return;
    const check = () => {
      const now = new Date();
      const due = collectDueReminders(dataRef.current, now);
      if (due.length === 0) return;
      const fired = firedRef.current ?? (firedRef.current = loadFiredReminders());
      const fresh = due.filter((item) => fired[item.key] === undefined);
      if (fresh.length === 0) return;
      const stamp = now.getTime();
      for (const item of fresh) fired[item.key] = stamp;
      saveFiredReminders(fired);
      for (const item of fresh) {
        toast(`🔔 ${item.title} — ${item.context}`, {
          kind: "reminder",
          duration: 9000,
          actionLabel:
            item.kind === "plan"
              ? "හෙට වැඩ එකතු කරන්න"
              : item.kind === "block"
                ? "Routine බලන්න"
                : "වැඩ බලන්න",
          onAction: () => {
            if (item.kind === "plan") openTomorrowPlan();
            else goView(item.kind === "block" ? "schedule" : "today");
          },
        });
        void showBrowserNotification(
          item.kind === "plan" ? "DailyWin · හෙට සැලසුම් කරමු ✨" : "DailyWin මතක් කිරීම 🔔",
          `${item.title}\n${item.context}`,
          item.key,
        );
      }
    };
    check();
    const timer = window.setInterval(check, 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [remindersEnabled, goView, toast, openTomorrowPlan]);

  /* ---------- Auto day summary ---------- */
  useEffect(() => {
    if (!remindersEnabled) return;
    const check = () => {
      if (!dataRef.current.settings.autoSummary) return;
      if (modalOpenRef.current) return;
      if (document.visibilityState !== "visible") return;
      const now = new Date();
      const today = todayKey(now);
      try {
        if (window.localStorage.getItem(SUMMARY_SEEN_KEY) === today) return;
      } catch {
        // If storage is unavailable, still show once per session below.
      }
      const [h, m] = dataRef.current.settings.daySummaryTime.split(":").map(Number);
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const summaryMinutes = (h || 0) * 60 + (m || 0);
      if (nowMinutes < summaryMinutes) return;
      try {
        window.localStorage.setItem(SUMMARY_SEEN_KEY, today);
      } catch {
        // ignore
      }
      setSummaryOpen(true);
    };
    check();
    const timer = window.setInterval(check, 20_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [remindersEnabled]);

  /* ---------- Hydration tweaks ---------- */
  const today = todayKey(new Date(nowMs));
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayActivity = useMemo(() => getDayActivity(data, today), [data, today]);
  const streak = useMemo(() => getInsights(data, now).currentStreak, [data, now]);
  const quote = useMemo(() => pickDailyQuote(dayOfYear(now) + now.getFullYear()), [now]);
  const displayName = data.settings.name.trim() || "මිතුරා";

  /* ---------- Mission Passed celebration ---------- */
  useEffect(() => {
    if (!hydrated || !data.settings.onboarded) return;
    if (!celebratedSeedRef.current) {
      celebratedSeedRef.current = true;
      celebratedRef.current = loadCelebrated();
    }

    const keys: string[] = [];
    // Today Missions hit 100%
    if (todayActivity.hitTarget) keys.push(`mission:${today}`);
    // Daily Routine for today all done (only when there were scheduled blocks)
    if (
      todayActivity.routineTotal > 0 &&
      todayActivity.routineDoneCount >= todayActivity.routineTotal
    ) {
      keys.push(`routine:${today}`);
    }
    // Any Goal reaches 100% of its steps
    for (const goal of data.goals) {
      const progress = getGoalProgress(goal, data, now);
      if (progress.complete) keys.push(`goal:${goal.id}:${progress.total}`);
    }

    // First launch with existing data: treat already-100% milestones as seen
    // so the celebration fires on the moment of achievement, not on reload.
    if (celebratedRef.current === null) {
      const baseline: Record<string, number> = {};
      for (const key of keys) baseline[key] = Date.now();
      celebratedRef.current = baseline;
      try {
        window.localStorage.setItem(CELEBRATED_KEY, JSON.stringify(baseline));
      } catch {
        // ignore
      }
      return;
    }

    const celebrated = celebratedRef.current;
    const fresh = keys.filter((key) => celebrated[key] === undefined);
    if (fresh.length === 0) return;
    // Mark every newly satisfied milestone so simultaneous completions show once.
    const stamp = Date.now();
    for (const key of fresh) celebrated[key] = stamp;
    try {
      window.localStorage.setItem(CELEBRATED_KEY, JSON.stringify(celebrated));
    } catch {
      // ignore
    }
    const style = data.settings.celebration;
    if (style !== "off" && !celebrationOpenRef.current) setCelebration({ style });
  }, [hydrated, data, today, todayActivity, now]);

  const previewCelebration = useCallback(() => {
    const style = dataRef.current.settings.celebration;
    if (style !== "off") setCelebration({ style });
  }, []);

  /* ---------- Gatekeeping screens ---------- */
  if (license.phase === "loading" || !hydrated) {
    return (
      <SplashScreen
        label={
          license.phase === "loading" ? "DailyWin සූදානම් වෙනවා…" : "ඔබේ දත්ත ලෝඩ් වෙනවා…"
        }
      />
    );
  }

  if (license.phase === "error") {
    return (
      <LicenseErrorScreen
        code={license.errorCode ?? "INTERNAL"}
        onRetry={license.retryInit}
        onFresh={license.startFreshRequest}
      />
    );
  }

  if (!data.settings.onboarded) {
    return <Onboarding />;
  }

  if (!license.hasAccess) {
    return <PaywallScreen license={license} />;
  }

  const openInstall = () => {
    void requestInstall();
  };

  return (
    <div className="min-h-dvh">
      <Sidebar
        view={view}
        onNavigate={goView}
        license={license}
        onOpenActivation={() => setActivationOpen(true)}
        installed={installInstalled}
        onInstall={openInstall}
        quote={quote}
        streak={streak}
        todayDone={todayActivity.doneCount}
        todayTarget={todayActivity.target}
        displayName={displayName}
      />

      <div className="min-h-dvh lg:pl-[280px]">
        <TopBar
          nowMs={nowMs}
          license={license}
          onOpenSummary={openSummary}
          onOpenActivation={() => setActivationOpen(true)}
          installed={installInstalled}
          onInstall={openInstall}
          theme={themePref}
          onCycleTheme={cycleTheme}
        />

        <main className="mx-auto w-full max-w-[1320px] px-4 pb-28 pt-5 sm:px-7 sm:pt-7 lg:px-10 lg:pb-16 lg:pt-9">
          {view === "today" ? (
            <TodayView
              nowMs={nowMs}
              onOpenTaskModal={openTaskModal}
              onOpenSummary={openSummary}
              onGoView={goView}
              onOpenTomorrowPlan={openTomorrowPlan}
            />
          ) : null}
          {view === "schedule" ? <ScheduleView nowMs={nowMs} /> : null}
          {view === "goals" ? <GoalsView nowMs={nowMs} onOpenTaskModal={openTaskModal} /> : null}
          {view === "insights" ? <InsightsView nowMs={nowMs} /> : null}
          {view === "settings" ? (
            <SettingsView
              license={license}
              onOpenActivation={() => setActivationOpen(true)}
              onOpenTomorrowPlan={openTomorrowPlan}
              onPreviewCelebration={previewCelebration}
            />
          ) : null}
        </main>
      </div>

      <BottomNav view={view} onNavigate={goView} />

      <TaskModal
        open={taskModal.open}
        onClose={closeTaskModal}
        task={taskModal.task}
        defaults={taskModal.defaults}
      />

      <DaySummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        nowMs={nowMs}
      />

      <ActivationModal
        open={activationOpen}
        onClose={() => setActivationOpen(false)}
        license={license}
      />

      <TomorrowPlanModal
        open={tomorrowPlanOpen}
        onClose={() => setTomorrowPlanOpen(false)}
        nowMs={nowMs}
      />

      {celebration ? (
        <MissionPassed style={celebration.style} onDone={() => setCelebration(null)} />
      ) : null}
    </div>
  );
}

export function DailyWinApp() {
  return (
    <ToastProvider>
      <StoreProvider>
        <InstallProvider>
          <DailyWinRoot />
        </InstallProvider>
      </StoreProvider>
    </ToastProvider>
  );
}
