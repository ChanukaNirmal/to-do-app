"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Ban,
  Bell,
  BellRing,
  CalendarClock,
  CalendarPlus,
  Check,
  Copy,
  Database,
  Download,
  HardDriveDownload,
  Info,
  KeyRound,
  Loader2,
  MessageCircle,
  Minus,
  Monitor,
  Repeat2,
  Moon,
  Palette,
  PartyPopper,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Trophy,
  Upload,
  UserRound,
  WifiOff,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { useInstall } from "@/components/InstallProvider";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  RELOAD_NUMBERS,
  whatsAppUrl,
} from "@/components/license/ActivationFlow";
import { copyText } from "@/lib/clipboard";
import {
  notificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  type PermissionState,
} from "@/lib/notify";
import { getUpcomingReminders } from "@/lib/reminders";
import { DAY_MS, formatDateTime, formatShortDate, formatTime, toDateKey, todayKey } from "@/lib/dates";
import type { CelebrationStyle, ThemePref } from "@/lib/types";
import type { UseLicenseResult } from "@/lib/useLicense";

const THEME_OPTIONS: { id: ThemePref; label: string; icon: React.ElementType }[] = [
  { id: "light", label: "දීප්ත", icon: Sun },
  { id: "dark", label: "අඳුරු", icon: Moon },
  { id: "system", label: "පද්ධතිය", icon: Monitor },
];

const TARGET_PRESETS = [2, 3, 5];

const CELEBRATION_OPTIONS: {
  id: CelebrationStyle;
  label: string;
  desc: string;
  icon: React.ElementType;
}[] = [
  {
    id: "video",
    label: "Mission Passed Video",
    desc: "වීඩියෝ එක වරක් play වී ඉවර වෙයි (Default)",
    icon: Play,
  },
  {
    id: "confetti",
    label: "Confetti",
    desc: "වර්ණවත් confetti පිපිරීමක් සහ badge එකක්",
    icon: PartyPopper,
  },
  {
    id: "glow",
    label: "Golden Glow",
    desc: "රන් පාට ආලෝකයක් සහ සැමරුම් badge එකක්",
    icon: Trophy,
  },
  {
    id: "off",
    label: "Off",
    desc: "කිසිදු සැමරුමක් පෙන්වන්න එපා",
    icon: Ban,
  },
];

export function SettingsView({
  license,
  onOpenActivation,
  onOpenTomorrowPlan,
  onPreviewCelebration,
}: {
  license: UseLicenseResult;
  onOpenActivation: () => void;
  onOpenTomorrowPlan: () => void;
  onPreviewCelebration: () => void;
}) {
  const { data, updateSettings, replaceData, resetData } = useStore();
  const { toast } = useToast();
  const install = useInstall();
  const settings = data.settings;

  const [nameInput, setNameInput] = useState(settings.name);
  const [perm, setPerm] = useState<PermissionState>("default");
  const [copiedKey, setCopiedKey] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingImport, setPendingImport] = useState<unknown | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(settings.name);
  }, [settings.name]);

  useEffect(() => {
    const sync = () => setPerm(notificationPermission());
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const upcoming = useMemo(() => getUpcomingReminders(data, new Date(), 4), [data]);
  const today = todayKey();

  const nameDirty = nameInput.trim() !== settings.name;
  const nameChanged = nameDirty;

  function saveName() {
    const clean = nameInput.trim();
    updateSettings({ name: clean });
    setNameInput(clean);
    toast(clean ? `හරි, ${clean}! නම සුරැක්කා ✅` : "නම ඉවත් කළා.", { kind: "success" });
  }

  function changeTarget(next: number) {
    const clamped = Math.max(1, Math.min(20, next));
    if (clamped === settings.dailyTarget) return;
    updateSettings({ dailyTarget: clamped });
  }

  async function handleEnableNotifications() {
    const result = await requestNotificationPermission();
    setPerm(result);
    if (result === "granted") {
      toast("දැනුම්දීම් සක්‍රීයයි! 🔔 මතක් කිරීම් දැන් ඔබේ උපාංගයටත් එනවා.", { kind: "success" });
      await sendTestNotification();
    } else if (result === "denied") {
      toast("දැනුම්දීම් අවහිර කරලා තියෙනවා. Browser settings වලින් DailyWin සඳහා Allow කරන්න.", {
        kind: "info",
      });
    } else if (result === "unsupported") {
      toast("මේ browser එකේ දැනුම්දීම් සහාය නැහැ.", { kind: "info" });
    }
  }

  async function handleTestNotification() {
    const sent = await sendTestNotification();
    if (sent) toast("පරීක්ෂණ දැනුම්දීම යැව්වා 🔔", { kind: "success" });
    else toast("දැනුම්දීම යවන්න බැරි වුණා. Browser permission එක පරීක්ෂා කරන්න.", { kind: "info" });
  }

  async function handleCopyRequestKey() {
    if (!license.requestKey) return;
    const ok = await copyText(license.requestKey);
    if (ok) {
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1800);
      toast("Request key එක copy කළා ✅", { kind: "success" });
    } else {
      toast("Copy කරගන්න බැරි වුණා.", { kind: "info" });
    }
  }

  async function handleRefreshLicense() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await license.refresh();
      toast(license.offline ? "Server එකට සම්බන්ධ වෙන්න බැරි වුණා. නැවත උත්සාහ කරන්න." : "තත්ත්වය යාවත්කාලීන කළා ✅", {
        kind: license.offline ? "info" : "success",
      });
    } finally {
      setRefreshing(false);
    }
  }

  function handleExport() {
    try {
      const payload = {
        app: "dailywin",
        version: 1,
        exportedAt: new Date().toISOString(),
        data,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dailywin-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
      toast("Backup file එක බාගත කළා ✅", { kind: "success" });
    } catch {
      toast("Backup එක හදන්න බැරි වුණා.", { kind: "error" });
    }
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2_000_000) {
      toast("Backup file එක ලොකු වැඩියි (උපරිම 2MB).", { kind: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        let raw: unknown = parsed;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "data" in parsed) {
          raw = (parsed as { data: unknown }).data;
        }
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("invalid");
        const r = raw as Record<string, unknown>;
        if (!Array.isArray(r.tasks) && !Array.isArray(r.goals) && !Array.isArray(r.blocks)) {
          throw new Error("invalid");
        }
        setPendingImport(raw);
      } catch {
        toast("Backup file එක වැරදියි හෝ අසම්පූර්ණයි.", { kind: "error" });
      }
    };
    reader.onerror = () => toast("File එක කියවන්න බැරි වුණා.", { kind: "error" });
    reader.readAsText(file);
  }

  const isTrialOnly = license.mode === "trial";
  const trialPercentLeft = Math.max(0, Math.min(100, Math.round((license.trialMsLeft / (3 * DAY_MS)) * 100)));

  return (
    <div className="stagger space-y-6 sm:space-y-7">
      <div>
        <div className="eyebrow mb-1.5 flex items-center gap-1.5">
          <Settings2 size={13} />
          සැකසුම් · ඔබට ගැලපෙන විදියට
        </div>
        <h1 className="font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[2rem]">
          සැකසුම්
        </h1>
        <p className="mt-1.5 max-w-[42rem] text-[0.88rem] leading-relaxed text-muted">
          ඔබේ නම, Today Missions, තේමාව, මතක් කිරීම් සහ DailyWin ගිණුමේ තත්ත්වය මෙතනින් පාලනය කරන්න.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN */}
        <div className="space-y-5 xl:col-span-7">
          {/* Profile */}
          <section className="card p-5">
            <SectionTitle
              icon={UserRound}
              title="ඔබේ පැතිකඩ"
              desc="DailyWin ඔබව ඇමතිය යුතු නම සහ Today Missions."
            />

            <div className="mt-4">
              <label htmlFor="settings-name" className="field-label">
                ඔයාගේ නම
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="settings-name"
                  type="text"
                  className="input flex-1"
                  placeholder="උදා: නිමේෂ"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && nameChanged) {
                      e.preventDefault();
                      saveName();
                    }
                  }}
                  maxLength={40}
                  autoComplete="given-name"
                />
                <button
                  type="button"
                  className="btn btn-primary sm:w-auto"
                  onClick={saveName}
                  disabled={!nameChanged}
                >
                  {nameDirty ? <Check size={16} /> : <Pencil size={15} />}
                  {nameDirty ? "නම සුරකින්න" : "සුරැකියි"}
                </button>
              </div>
              <p className="field-hint">හිස්ව තැබුවොත් DailyWin ඔබව &ldquo;මිතුරා&rdquo; ලෙස ඇමතුවි.</p>
            </div>

            <div className="mt-5 rounded-2xl border border-line bg-surface-2 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[0.86rem] font-extrabold text-ink">
                    <Target size={16} className="text-brand" />
                    Today Missions
                  </div>
                  <p className="mt-0.5 text-[0.76rem] leading-relaxed text-muted">
                    දවසකට නිම කළ යුතු වැඩ ගණන. මේක සම්පූර්ණ කරන දවස් අඛණ්ඩතාවයට ගැනේ.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-line bg-surface p-1.5">
                  <button
                    type="button"
                    className="icon-btn h-9 w-9 border border-line bg-surface-2 text-ink disabled:opacity-40"
                    onClick={() => changeTarget(settings.dailyTarget - 1)}
                    disabled={settings.dailyTarget <= 1}
                    aria-label="Target අඩු කරන්න"
                  >
                    <Minus size={16} />
                  </button>
                  <div className="w-[4.3rem] text-center">
                    <span className="font-sans text-[1.45rem] font-extrabold leading-none text-brand">
                      {settings.dailyTarget}
                    </span>
                    <span className="ml-1 text-[0.7rem] font-bold text-muted">වැඩ</span>
                  </div>
                  <button
                    type="button"
                    className="icon-btn h-9 w-9 border border-line bg-surface-2 text-ink disabled:opacity-40"
                    onClick={() => changeTarget(settings.dailyTarget + 1)}
                    disabled={settings.dailyTarget >= 20}
                    aria-label="Target වැඩි කරන්න"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {TARGET_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => changeTarget(n)}
                    className={`rounded-full border px-3 py-1 text-[0.74rem] font-bold transition ${
                      settings.dailyTarget === n
                        ? "border-brand bg-brand-soft text-brand shadow-[inset_0_0_0_1px_var(--brand)]"
                        : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
                    }`}
                    aria-pressed={settings.dailyTarget === n}
                  >
                    දිනකට {n}ක්
                  </button>
                ))}
                {!TARGET_PRESETS.includes(settings.dailyTarget) ? (
                  <span className="rounded-full border border-brand bg-brand-soft px-3 py-1 text-[0.74rem] font-bold text-brand">
                    දිනකට {settings.dailyTarget}ක්
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-5">
              <span className="field-label flex items-center gap-1.5">
                <Palette size={14} className="text-muted" />
                තේමාව
              </span>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = settings.theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ theme: opt.id })}
                      aria-pressed={active}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-2 py-2.5 text-[0.8rem] font-bold transition ${
                        active
                          ? "border-brand bg-brand-soft text-brand shadow-[inset_0_0_0_1px_var(--brand)]"
                          : "border-line bg-surface-2 text-muted hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      <Icon size={16} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Carry-over / plan tomorrow */}
          <section className="card p-5">
            <SectionTitle
              icon={Repeat2}
              title="ඊළඟ දවසේ වැඩ"
              desc="නිම නොකළ වැඩ ඊළඟ දවසට ගෙනියන්නද, නැත්නම් හෙට වැඩ අලුතින් ලියන්නද කියලා තෝරන්න."
            />

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[0.85rem] font-extrabold text-ink">
                  ඉතිරි වැඩ ඊළඟ දවසෙත් පෙන්වන්න
                </div>
                <p className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">
                  සක්‍රීය කළොත් අද නිම නොකළ වැඩ හෙට උදෑසන &ldquo;අද&rdquo; ලැයිස්තුවේ ආයෙත් පෙන්නනවා. එක එක වැඩයකටත් මේක වෙනස් කරන්න පුළුවන්.
                </p>
              </div>
              <Toggle
                checked={settings.carryOver}
                onChange={(v) => updateSettings({ carryOver: v })}
                label="ඉතිරි වැඩ ඊළඟ දවසෙත් පෙන්වන්න"
              />
            </div>

            {!settings.carryOver ? (
              <div className="mt-3 space-y-3 rounded-2xl border border-brand/20 bg-brand-soft/45 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[0.85rem] font-extrabold text-ink">
                      සවස &ldquo;හෙට වැඩ එකතු කරන්න&rdquo; මතක් කිරීම
                    </div>
                    <p className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">
                      දවස ඉවර වෙන්න කලින් හෙට කරන්න ඉන්න වැඩ ටික ලියන්න මතක් කරනවා.
                    </p>
                  </div>
                  <Toggle
                    checked={settings.tomorrowReminderEnabled}
                    onChange={(v) => updateSettings({ tomorrowReminderEnabled: v })}
                    label="හෙට වැඩ එකතු කරන්න මතක් කිරීම"
                  />
                </div>
                {settings.tomorrowReminderEnabled ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2.5">
                    <label htmlFor="settings-tomorrow-time" className="text-[0.78rem] font-bold text-ink">
                      මතක් කරන වේලාව
                    </label>
                    <input
                      id="settings-tomorrow-time"
                      type="time"
                      className="input w-auto px-3 py-1.5 font-sans text-[0.82rem]"
                      value={settings.tomorrowReminderTime}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) updateSettings({ tomorrowReminderTime: v });
                      }}
                    />
                  </div>
                ) : null}
                <button type="button" className="btn btn-soft btn-sm" onClick={onOpenTomorrowPlan}>
                  <CalendarPlus size={15} />
                  දැන් හෙට වැඩ ලියන්න
                </button>
              </div>
            ) : null}
          </section>

          {/* Daily rhythm: summary + reminders */}
          <section className="card p-5">
            <SectionTitle
              icon={CalendarClock}
              title="Daily Flow සහ මතක් කිරීම්"
              desc="දවසේ සාරාංශය එන වේලාව සහ වේලාවක් නැති වැඩවලට මතක් කිරීම් වේලාව."
            />

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="settings-summary-time" className="field-label flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[var(--accent-strong)]" />
                  දවසේ සාරාංශය එන වේලාව
                </label>
                <input
                  id="settings-summary-time"
                  type="time"
                  className="input font-sans"
                  value={settings.daySummaryTime}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) updateSettings({ daySummaryTime: v });
                  }}
                />
                <p className="field-hint">මේ වේලාවට පසුව app එක විවෘත කරන පළමු අවස්ථාවේ දවසේ සාරාංශය ස්වයංක්‍රීයව එනවා (දිනකට වරක්).</p>
              </div>
              <div>
                <label htmlFor="settings-reminder-time" className="field-label flex items-center gap-1.5">
                  <BellRing size={14} className="text-muted" />
                  Default මතක් කිරීමේ වේලාව
                </label>
                <input
                  id="settings-reminder-time"
                  type="time"
                  className="input font-sans"
                  value={settings.defaultReminderTime}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) updateSettings({ defaultReminderTime: v });
                  }}
                />
                <p className="field-hint">වේලාවක් නොදැමූ වැඩවලට මතක් කිරීම් සිදුවන වේලාව. (වැඩේට වේලාවක් දුන්නොත් ඒ වේලාව භාවිත වේ.)</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[0.85rem] font-extrabold text-ink">දවසේ සාරාංශය ස්වයංක්‍රීයව පෙන්වන්න</div>
                <p className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">
                  සක්‍රීය කළ විට, ඉහත වේලාවට පසුව දිනකට වරක් අදේ නිම කළ දේවල් සාරාංශය පෙන්වයි. ඕනෑම වේලාවක උඩු තීරුවේ &ldquo;දවසේ සාරාංශය&rdquo; බොත්තමෙන් බලාගන්නත් පුළුවන්.
                </p>
              </div>
              <Toggle
                checked={settings.autoSummary}
                onChange={(v) => updateSettings({ autoSummary: v })}
                label="දවසේ සාරාංශය ස්වයංක්‍රීයව පෙන්වන්න"
              />
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[0.8rem] font-extrabold text-ink">ඉදිරි මතක් කිරීම්</span>
                <span className="pill bg-surface-2 text-muted">{upcoming.length}ක් ලඟදීම</span>
              </div>
              {upcoming.length > 0 ? (
                <ul className="space-y-1.5">
                  {upcoming.map((item) => {
                    const d = item.remindAt;
                    const isToday = toDateKey(d) === today;
                    return (
                      <li
                        key={item.key}
                        className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5"
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            item.kind === "task"
                              ? "bg-brand-soft text-brand"
                              : "bg-accent-soft text-[var(--accent-strong)]"
                          }`}
                        >
                          {item.kind === "task" ? (
                            <Check size={16} />
                          ) : item.kind === "plan" ? (
                            <CalendarPlus size={15} />
                          ) : (
                            <Bell size={15} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[0.82rem] font-bold text-ink">{item.title}</div>
                          <div className="truncate text-[0.7rem] font-semibold text-muted">{item.context}</div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-sans text-[0.82rem] font-extrabold text-ink">
                            {formatTime(d)}
                          </div>
                          <div className="text-[0.66rem] font-bold text-muted">
                            {isToday ? "අද" : formatShortDate(toDateKey(d))}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-2xl border border-dashed border-line px-3.5 py-4 text-center text-[0.79rem] leading-relaxed text-muted">
                  ඉදිරි මතක් කිරීම් නැහැ. මතක් කිරීමක් සක්‍රීය කර ඇති වැඩක් හෝ Routine කොටසක් එකතු කළොත් මෙතන පෙන්වයි.
                </p>
              )}
            </div>
          </section>

          {/* Mission Passed celebration */}
          <section className="card p-5">
            <SectionTitle
              icon={Trophy}
              title="Mission Passed"
              desc="Today Missions, Goals හෝ Daily Routine 100% සම්පූර්ණ වුණාම පෙන්වන සැමරුම තෝරන්න."
            />

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CELEBRATION_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = settings.celebration === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ celebration: opt.id })}
                    aria-pressed={active}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--brand)]"
                        : "border-line bg-surface-2 hover:border-line-strong hover:bg-surface"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? "bg-brand text-[var(--brand-contrast)]" : "bg-surface text-muted"
                      }`}
                    >
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[0.84rem] font-extrabold ${active ? "text-brand" : "text-ink"}`}>
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-[0.71rem] leading-relaxed font-medium text-muted">
                        {opt.desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {settings.celebration !== "off" ? (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5">
                <p className="text-[0.74rem] leading-relaxed text-muted">
                  වීඩියෝ එකේ play/pause වගේ පාලන බොත්තම් නොපෙන්වා, ඉවර වුණාම තනිවම අතුරුදහන් වෙනවා.
                </p>
                <button type="button" className="btn btn-soft btn-sm shrink-0" onClick={onPreviewCelebration}>
                  <Play size={14} />
                  පෙර බලන්න
                </button>
              </div>
            ) : null}
          </section>

          {/* Notifications */}
          <section className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <SectionTitle
                icon={BellRing}
                title="දැනුම්දීම්"
                desc="වේලාවට browser / phone දැනුම්දීම් ලබාගන්න."
                className="mb-0"
              />
              <span
                className={`pill shrink-0 ${
                  perm === "granted"
                    ? "bg-brand-soft text-brand"
                    : perm === "denied"
                      ? "bg-danger-soft text-danger"
                      : "bg-surface-2 text-muted ring-1 ring-line"
                }`}
              >
                {perm === "granted"
                  ? "සක්‍රීයයි"
                  : perm === "denied"
                    ? "අවහිර කර ඇත"
                    : perm === "unsupported"
                      ? "සහාය නැත"
                      : "සක්‍රීය කර නැත"}
              </span>
            </div>

            <p className="mt-3.5 text-[0.82rem] leading-relaxed text-muted">
              DailyWin විවෘතව තියෙන විට (හෝ phone එකේ install කර background එකේ ක්‍රියාත්මක වන විට) වැඩ සහ Routine කොටස් වේලාවට මතක් කරනවා. දැනුම්දීම් ලබාගැනීමට අවසර දෙන්න.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {perm === "default" ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleEnableNotifications()}>
                  <BellRing size={15} />
                  දැනුම්දීම් සක්‍රීය කරන්න
                </button>
              ) : null}
              {perm === "granted" ? (
                <button type="button" className="btn btn-soft btn-sm" onClick={() => void handleTestNotification()}>
                  <BellRing size={15} />
                  පරීක්ෂණ දැනුම්දීමක් යවන්න
                </button>
              ) : null}
              {perm === "denied" ? (
                <div className="flex items-start gap-2 rounded-2xl bg-danger-soft px-3.5 py-3 text-[0.79rem] leading-relaxed text-ink">
                  <AlertCircle size={15} className="mt-0.5 shrink-0 text-danger" />
                  <span>
                    දැනුම්දීම් browser එකේ අවහිර කරලා තියෙනවා. Address bar එකේ ඇති lock / site settings අයිකනයෙන්{" "}
                    <strong className="font-bold">Notifications → Allow</strong> තෝරලා, page එක refresh කරන්න.
                  </span>
                </div>
              ) : null}
              {perm === "unsupported" ? (
                <div className="flex items-start gap-2 rounded-2xl bg-surface-2 px-3.5 py-3 text-[0.79rem] leading-relaxed text-muted">
                  <Info size={15} className="mt-0.5 shrink-0" />
                  මේ browser එකේ Notification API එක සහාය නැහැ. App එක ඇතුළත මතක් කිරීම් ලැබෙනවා; දැනුම්දීම් සඳහා Chrome, Edge හෝ install කළ PWA එකක් භාවිත කරන්න.
                </div>
              ) : null}
            </div>

            <ul className="mt-4 space-y-1.5 text-[0.75rem] leading-relaxed text-muted">
              <li className="flex gap-2">
                <span className="mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand/60" />
                Browser සීමාව නිසා app එක සම්පූර්ණයෙන් වැසූ විට reminders ස්වයංක්‍රීයව යැවීමට server push සහාය නැහැ — app එක විවෘතව හෝ install කර background එකේ තියෙන විට මතක් කිරීම් ලැබේ.
              </li>
              <li className="flex gap-2">
                <span className="mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brand/60" />
                iPhone වලට install කළ PWA එකේ (iOS 16.4+) දැනුම්දීම් සහාය වේ. Android Chrome සහ Desktop Chrome / Edge වල වඩාත්ම සුදුසුයි.
              </li>
            </ul>
          </section>

          {/* Install */}
          <section className="card p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-[var(--accent-strong)]">
                  <Smartphone size={21} />
                </span>
                <div>
                  <h2 className="font-display text-[1.02rem] font-extrabold text-ink">
                    {install.installed ? "DailyWin install කරලා තියෙනවා ✅" : "DailyWin phone එකට install කරගන්න"}
                  </h2>
                  <p className="mt-1 max-w-[28rem] text-[0.8rem] leading-relaxed text-muted">
                    {install.installed
                      ? "ඔබ දැන් DailyWin home screen එකෙන් විවෘත කරන්න පුළුවන්. Offline වුණත් ඔබේ වැඩ සහ Routines වැඩ කරයි."
                      : "Home screen එකේ icon එකක් ලෙස install කළාම browser tab නැතුව, සැබෑ app එකක් වගේ වේලාවට විවෘත කරගන්න පුළුවන්."}
                  </p>
                </div>
              </div>
              {!install.installed ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm shrink-0 self-start sm:self-center"
                  onClick={() => void install.requestInstall()}
                >
                  <Download size={15} />
                  Install කරන්න
                </button>
              ) : (
                <span className="pill shrink-0 self-start bg-brand-soft text-brand sm:self-center">
                  <BadgeCheck size={14} />
                  Installed
                </span>
              )}
            </div>
            {!install.installed ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[0.75rem] text-muted">
                <span>අතින් install කරන විදිය බලන්නද?</span>
                <button
                  type="button"
                  className="font-bold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
                  onClick={() => install.openGuide(install.isIOS ? "ios" : install.isAndroid ? "android" : "desktop")}
                >
                  Install මාර්ගෝපදේශය
                </button>
              </div>
            ) : null}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5 xl:col-span-5">
          {/* License */}
          <section className="card overflow-hidden">
            <div
              className={`relative overflow-hidden px-5 pb-5 pt-5 text-white ${
                license.paidActive
                  ? "bg-gradient-to-br from-[#1b6551] via-[#155442] to-[#0e3a2e]"
                  : "bg-gradient-to-br from-[#2a7c65] via-[#1e6b57] to-[#144a3b]"
              }`}
            >
              <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border-[18px] border-white/[0.07]" />
              <div className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-[#FFB45E]/15 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-white/70">
                    <ShieldCheck size={13} />
                    DailyWin License
                  </div>
                  <h2 className="font-display text-[1.2rem] font-extrabold leading-snug text-white">
                    {license.lifetime
                      ? "Lifetime ප්‍රවේශය 🎉"
                      : license.paidActive
                        ? "DailyWin සක්‍රීයයි ✨"
                        : "නොමිලේ අත්දැකීම"}
                  </h2>
                  <p className="mt-1 text-[0.8rem] leading-relaxed text-white/80">
                    {license.lifetime
                      ? "DailyWin සදහටම ඔබේ. තවදුරටත් කිසිදු ගෙවීමක් හෝ renewal එකක් නැහැ."
                      : license.paidActive
                        ? `ඔබේ plan එක ${license.entitlement?.validUntil ? formatDateTime(license.entitlement.validUntil) : "plan කාලය"} දක්වා වලංගුයි.${license.trialActive && license.trialDaysLeft > 0 ? ` නොමිලේ දින ${license.trialDaysLeft}ක් ඊට පෙර එකතු වේ.` : ""}`
                        : `දින 3ක නොමිලේ කාලයෙන් තව දින ${license.trialDaysLeft}ක් ඉතිරියි.`}
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#FFC98A] backdrop-blur-sm">
                  {license.lifetime ? <BadgeCheck size={22} /> : license.paidActive ? <ShieldCheck size={22} /> : <Sparkles size={21} />}
                </span>
              </div>

              {isTrialOnly ? (
                <div className="relative mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[0.7rem] font-bold text-white/75">
                    <span>නොමිලේ කාලය</span>
                    <span>{license.trialDaysLeft} දින ඉතිරියි</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FFD18C] to-[#FF9D4D] transition-[width] duration-700"
                      style={{ width: `${trialPercentLeft}%` }}
                    />
                  </div>
                  {license.trialEndsAt ? (
                    <p className="mt-1.5 text-[0.7rem] font-semibold text-white/70">
                      අවසන් වන්නේ {formatDateTime(license.trialEndsAt)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {license.paidActive && !license.lifetime && license.entitlement?.planDays ? (
                <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[0.7rem] font-bold text-white/85">
                  <BadgeCheck size={12} className="text-[#FFC98A]" />
                  දින {license.entitlement.planDays}ක plan
                  {license.entitlement.grantedAt ? ` · ${formatDateTime(license.entitlement.grantedAt)} සිට` : ""}
                </div>
              ) : null}
            </div>

            <div className="space-y-4 p-5">
              {license.offline ? (
                <div className="flex items-start gap-2 rounded-xl bg-accent-soft px-3.5 py-2.5 text-[0.77rem] leading-relaxed text-ink">
                  <WifiOff size={14} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
                  දැනට offline. ඔබේ දැනට ඇති plan තත්ත්වය මේ උපාංගයේ සුරැකි දත්ත වලින් භාවිත වේ.
                </div>
              ) : null}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[0.72rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                    ඔබේ Request Key
                  </span>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm px-2.5 py-1"
                    onClick={() => void handleCopyRequestKey()}
                    disabled={!license.requestKey}
                  >
                    {copiedKey ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey ? "Copy වුණා" : "Copy"}
                  </button>
                </div>
                <div className="select-all break-all rounded-xl border border-line bg-surface-2 px-3.5 py-3 font-mono text-[0.78rem] font-semibold leading-relaxed tracking-wide text-ink">
                  {license.requestKey || "…"}
                </div>
                <p className="field-hint">
                  Rs 50 reload එකක් <strong className="font-sans font-bold text-ink">078 738 6366</strong> හෝ{" "}
                  <strong className="font-sans font-bold text-ink">071 895 0143</strong> වෙත කරලා, receipt එක සහ මේ key එක admin ට WhatsApp කරන්න. ඔවුන් එවන approval key එකෙන් ඔබට දින 30ක් හෝ ගැලපෙන කාලයක් ලැබේ.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                {!license.lifetime ? (
                  <button type="button" className="btn btn-primary flex-1" onClick={onOpenActivation}>
                    <KeyRound size={16} />
                    {license.paidActive ? "තව කාලයක් එකතු කරන්න" : "Approval key එක ඇතුළත් කරන්න"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn flex-1 cursor-default bg-brand-soft text-brand"
                    disabled
                  >
                    <BadgeCheck size={16} />
                    Lifetime ප්‍රවේශය සක්‍රීයයි
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost shrink-0"
                  onClick={() => void handleRefreshLicense()}
                  disabled={refreshing}
                  aria-label="License තත්ත්වය යාවත්කාලීන කරන්න"
                >
                  <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
                  <span className="sm:hidden">යාවත්කාලීන</span>
                </button>
              </div>

              <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-[0.78rem] font-extrabold text-ink">
                  <MessageCircle size={14} className="text-[var(--whatsapp)]" />
                  Reload කරලා approval key එක ලබාගන්න
                </div>
                <div className="grid grid-cols-1 gap-2 min-[430px]:grid-cols-2">
                  {RELOAD_NUMBERS.map((n) => (
                    <a
                      key={n.wa}
                      href={whatsAppUrl(n.wa, license.requestKey)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-whatsapp btn-sm w-full text-[0.74rem]"
                    >
                      <MessageCircle size={14} />
                      {n.pretty}
                    </a>
                  ))}
                </div>
                <p className="mt-2 text-[0.7rem] leading-relaxed text-muted">
                  WhatsApp button එකෙන් request key එක සහිත message එක සූදානම් වේ — reload receipt එකේ screenshot එක attach කරලා යවන්න.
                </p>
              </div>
            </div>
          </section>

          {/* Data */}
          <section className="card p-5">
            <SectionTitle
              icon={Database}
              title="දත්ත සහ Backup"
              desc="ඔබේ වැඩ, Goals, Routines සහ ප්‍රගතිය මේ උපාංගයේ browser එකේ පමණක් ගබඩා වේ."
            />

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" className="btn btn-soft w-full" onClick={handleExport}>
                <HardDriveDownload size={16} />
                Backup බාගන්න
              </button>
              <button
                type="button"
                className="btn btn-ghost w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} />
                Backup ප්‍රතිස්ථාපනය
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFile}
                aria-hidden="true"
                tabIndex={-1}
              />
            </div>
            <p className="mt-2.5 text-[0.74rem] leading-relaxed text-muted">
              උපාංගයක් මාරු කරන විට හෝ browser data ඉවත් කිරීමට පෙර backup file එකක් බාගෙන තබාගන්න. Backup එකට වත්මන් උපාංගයේ දත්ත සියල්ල ඇතුළත් වේ (license එක නොවේ).
            </p>

            <div className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-danger/20 bg-danger-soft/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[0.84rem] font-extrabold text-ink">
                  <Trash2 size={15} className="text-danger" />
                  සියලු දත්ත මකා දමන්න
                </div>
                <p className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">
                  වැඩ, Goals, Routines සහ සැකසුම් නැවත ආරම්භ කරයි. මේක අහෝසි කරන්න බැහැ.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-danger-soft btn-sm shrink-0 self-start sm:self-center"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={14} />
                Reset කරන්න
              </button>
            </div>
          </section>

          <section className="rounded-[22px] border border-line bg-surface-2/60 p-4 text-[0.76rem] leading-relaxed text-muted">
            <div className="mb-1.5 flex items-center gap-1.5 font-extrabold text-ink">
              <Info size={14} className="text-brand" />
              DailyWin ගැන
            </div>
            <p>
              DailyWin v1.0 · Daily Flow. වැඩ, Daily Routines, Goals සහ ප්‍රගතිය එකම තැනකින් සම්පූර්ණ කරගන්න සිංහලෙන් හදපු දෛනික සැලසුම්කරුවෙක්. ඔබේ දත්ත කිසිදු server එකකට නොයවා මේ උපාංගයේම රැඳේ.
            </p>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={pendingImport !== null}
        title="Backup එක ප්‍රතිස්ථාපනය කරන්නද?"
        message="දැනට තියෙන වැඩ, Goals, Routines සහ සැකසුම් වෙනුවට මේ backup එකේ දත්ත ආදේශ වේ."
        confirmLabel="ඔව්, ප්‍රතිස්ථාපනය කරන්න"
        cancelLabel="අවලංගු කරන්න"
        onClose={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport === null) return;
          replaceData(pendingImport);
          setPendingImport(null);
          toast("Backup එකෙන් දත්ත ප්‍රතිස්ථාපනය කළා ✅", { kind: "success" });
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="සියල්ල මකා දමන්නද?"
        message="ඔබේ සියලු වැඩ, Goals, Routines සහ ප්‍රගතිය මකා දැමේ. මේක නැවත ගොනු කරන්න බැහැ — අවශ්‍ය නම් කලින් backup එකක් බාගෙන තබාගන්න."
        confirmLabel="ඔව්, සියල්ල මකන්න"
        cancelLabel="අත්හරින්න"
        danger
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetData();
          setNameInput("");
          toast("දත්ත සියල්ල මකා දැමුවා. අලුතින් පටන් ගමු!", { kind: "info" });
        }}
      />
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  desc,
  className = "",
}: {
  icon: React.ElementType;
  title: string;
  desc: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
          <Icon size={17} />
        </span>
        <h2 className="font-display text-[1.05rem] font-extrabold leading-tight text-ink">{title}</h2>
      </div>
      <p className="mt-2 text-[0.8rem] leading-relaxed text-muted">{desc}</p>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-[3.1rem] shrink-0 rounded-full transition-colors duration-200 ${
        checked ? "bg-brand" : "bg-line-strong"
      }`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition-[left] duration-200 ${
          checked ? "left-[1.6rem]" : "left-1"
        }`}
      />
    </button>
  );
}
