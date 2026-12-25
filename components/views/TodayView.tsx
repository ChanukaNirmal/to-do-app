"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Flame,
  Plus,
  Quote,
  SlidersHorizontal,
  Sparkles,
  Sunrise,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { TaskItem } from "@/components/tasks/TaskItem";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { CategoryIcon } from "@/components/ui/CategoryChip";
import type { Task, TaskInput, ViewId } from "@/lib/types";
import {
  compareTasksForToday,
  completedOnDate,
  getCompletionCounts,
  getDayActivity,
  getInsights,
  getNextSchedule,
  upcomingTasks,
} from "@/lib/stats";
import {
  addDaysKey,
  dayOfYear,
  formatCountdown,
  formatDayHeading,
  formatShortDate,
  getWeekDayKeys,
  greetingForHour,
  todayKey,
  WEEKDAY_SHORT,
  fromDateKey,
} from "@/lib/dates";
import { pickDailyQuote } from "@/lib/quotes";

type TabId = "today" | "week" | "custom" | "all";

interface TodayViewProps {
  nowMs: number;
  onOpenTaskModal: (opts?: { task?: Task; defaults?: Partial<TaskInput> }) => void;
  onOpenSummary: () => void;
  onGoView: (view: ViewId) => void;
  onOpenTomorrowPlan: () => void;
}

export function TodayView({
  nowMs,
  onOpenTaskModal,
  onOpenSummary,
  onGoView,
  onOpenTomorrowPlan,
}: TodayViewProps) {
  const { data, addTask } = useStore();
  const { toast } = useToast();
  const [tab, setTab] = useState<TabId>("today");
  const [quickTitle, setQuickTitle] = useState("");
  const [showAllDone, setShowAllDone] = useState(false);

  // Opened from the day-summary modal ("සියලු වැඩ බලන්න").
  useEffect(() => {
    const onShowAll = () => {
      setTab("all");
      setShowAllDone(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.addEventListener("dailywin-show-all-tasks", onShowAll);
    return () => window.removeEventListener("dailywin-show-all-tasks", onShowAll);
  }, []);

  const now = new Date(nowMs);
  const today = todayKey(now);
  const { settings, tasks } = data;

  const activity = useMemo(() => getDayActivity(data, today), [data, today]);
  const insights = useMemo(() => getInsights(data, now), [data, now]);
  const nextSchedule = useMemo(() => getNextSchedule(data, now), [data, now]);
  const quote = useMemo(() => pickDailyQuote(dayOfYear(now) + now.getFullYear()), [now]);
  const countsByDate = useMemo(() => getCompletionCounts(tasks), [tasks]);

  const pendingToday = activity.pendingTasks;
  const doneToday = activity.completedTasks;
  const weekPending = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.deadlineType === "week" && t.dueDate > today)
        .sort(compareTasksForToday),
    [tasks, today],
  );
  const customPending = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.deadlineType === "custom" && t.dueDate > today)
        .sort(compareTasksForToday),
    [tasks, today],
  );
  const allPending = useMemo(() => upcomingTasks(tasks, "0000-00-00").sort(compareTasksForToday), [tasks]);
  const allDone = useMemo(
    () =>
      tasks
        .filter((t) => t.completed)
        .sort((a, b) => ((a.completedAt ?? "") < (b.completedAt ?? "") ? 1 : -1)),
    [tasks],
  );

  const target = activity.target;
  const done = activity.doneCount;
  const percent = activity.progressPercent;
  const streak = insights.currentStreak;
  const remaining = Math.max(0, target - done);
  const name = settings.name.trim() || "මිතුරා";
  const todayDateLabel = formatDayHeading(today, true);

  const quickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title) {
      toast("වැඩේ නම ලියන්න.", { kind: "info" });
      return;
    }
    addTask({
      title,
      deadlineType: "today",
      dueDate: today,
      dueTime: null,
      reminderOffset: 0,
      category: "personal",
      goalId: null,
    });
    setQuickTitle("");
    setTab("today");
    toast("අලුත් වැඩ එකතු කළා ✨", { kind: "success" });
  };

  const tabItems: { id: TabId; label: string; count: number }[] = [
    { id: "today", label: "අද", count: pendingToday.length },
    { id: "week", label: "මේ සතිය", count: weekPending.length },
    { id: "custom", label: "විශේෂ දින", count: customPending.length },
    { id: "all", label: "සියල්ල", count: allPending.length },
  ];

  const weekKeys = getWeekDayKeys(now);
  const maxWeekCount = Math.max(target, ...weekKeys.map((k) => countsByDate.get(k) ?? 0), 1);

  return (
    <div className="stagger space-y-6 sm:space-y-7">
      {/* Greeting */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="eyebrow mb-1.5 flex items-center gap-1.5">
            <Sunrise size={13} />
            {todayDateLabel}
          </div>
          <h1 className="font-editorial text-[1.85rem] font-bold leading-[1.35] text-ink sm:text-[2.3rem]">
            {greetingForHour(now.getHours())}, {name}! <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">
            {done === 0
              ? "අදට පොඩි පියවරක් තැබුවොත් ඇති. පටන් ගමු!"
              : done >= target
                ? "අද Target එක සම්පූර්ණයි. ඉතුරු දවසත් හොඳින් ගෙනියන්න!"
                : "ඔයාගේ Flow එක ඔයාගේ අතේ. ඊළඟ පියවර තියන්න."}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm self-start sm:self-auto" onClick={onOpenSummary}>
          <Sparkles size={15} className="text-accent" />
          දවසේ සාරාංශය
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Hero focus card */}
        <section className="hero-card order-1 p-5 sm:p-6 xl:col-span-8 xl:col-start-1 xl:row-start-1">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[0.72rem] font-bold text-white/85 backdrop-blur-sm">
                <Flame size={13} className="text-[#ffbe72]" />
                Today Missions · දිනකට වැඩ {target}ක්
              </div>
              <div className="flex items-end gap-2">
                <span className="font-sans text-[2.65rem] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[3.2rem]">
                  {done}
                </span>
                <span className="pb-1 text-lg font-bold text-white/55">/ {target}</span>
              </div>
              <p className="mt-2.5 max-w-[26rem] text-[0.9rem] font-semibold leading-relaxed text-white/90">
                {done >= target
                  ? done === target
                    ? "Target එක සම්පූර්ණයි! තවත් වැඩයක් කළොත් ඒක බෝනස් එකක්. 🎉"
                    : "ඔයා Today Missions ඉක්මවා ගියා! මේ ශක්තිය හෙටත් රැකගන්න. 🚀"
                  : done === 0
                    ? `Target එකට තව වැඩ ${remaining}ක්. පළවෙනි පියවර පොඩියි — දැන්ම පටන් ගන්න.`
                    : `Target එකට තව වැඩ ${remaining}ක් ඉතිරියි. ඔයාට පුළුවන් — දිගටම යමු!`}
              </p>
            </div>

            <ProgressRing
              value={percent}
              size={108}
              stroke={10}
              color="#FFB45E"
              trackColor="rgba(255,255,255,0.16)"
              className="drop-shadow-[0_8px_20px_rgba(0,0,0,0.15)]"
            >
              <div className="text-center leading-none text-white">
                <div className="font-sans text-[1.45rem] font-extrabold tracking-tight">{percent}%</div>
                <div className="mt-0.5 text-[0.62rem] font-bold text-white/65">සම්පූර්ණ</div>
              </div>
            </ProgressRing>
          </div>

          <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#ffd18c] to-[#ff9d4d] transition-[width] duration-700 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[0.76rem] font-bold text-white/90">
              <Flame size={14} className={streak > 0 ? "text-[#ffbe72]" : "text-white/55"} />
              {streak > 0 ? `දින ${streak}ක අඛණ්ඩතාව` : "අද Target එකෙන් streak එක පටන් ගන්න"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[0.76rem] font-bold text-white/90">
              <CalendarCheck2 size={14} className="text-white/70" />
              මේ සතියේ {insights.weekTotal}ක් නිම කළා
            </span>
          </div>
        </section>

        {/* Next up card */}
        <section className="card order-2 flex flex-col p-5 xl:col-span-4 xl:col-start-9 xl:row-start-1">
          <div className="mb-3 flex items-center justify-between">
            <span className="eyebrow flex items-center gap-1.5">
              <Clock3 size={13} />
              ඊළඟට
            </span>
            <button
              type="button"
              onClick={() => onGoView("schedule")}
              className="text-[0.75rem] font-bold text-brand transition hover:underline"
            >
              Routine බලන්න
            </button>
          </div>

          {nextSchedule ? (
            <div className="flex flex-1 flex-col">
              <div className="flex items-start gap-3">
                <div className={`cat-${nextSchedule.block.category} cat-soft cat-text flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}>
                  <CategoryIcon category={nextSchedule.block.category} size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className={`pill mb-1.5 ${
                      nextSchedule.kind === "current"
                        ? "bg-accent-soft text-[var(--accent-strong)]"
                        : "bg-brand-soft text-brand"
                    }`}
                  >
                    {nextSchedule.kind === "current" ? (
                      <>
                        <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-[var(--accent-strong)]" />
                        දැන් ක්‍රියාත්මකයි
                      </>
                    ) : (
                      "ඊළඟ කොටස"
                    )}
                  </span>
                  <h3 className="break-words text-[0.98rem] font-extrabold leading-snug text-ink">
                    {nextSchedule.block.title}
                  </h3>
                  <p className="mt-1 text-[0.8rem] font-semibold text-muted">
                    {nextSchedule.block.startTime} – {nextSchedule.block.endTime}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-2.5">
                <span className="text-[0.78rem] font-semibold text-muted">
                  {nextSchedule.kind === "current" ? "අවසන් වීමට" : "ආරම්භ වීමට"}
                </span>
                <span className="text-[0.82rem] font-extrabold text-ink">
                  {formatCountdown(
                    (nextSchedule.kind === "current" ? nextSchedule.end : nextSchedule.start).getTime() - now.getTime(),
                  )}
                </span>
              </div>
            </div>
          ) : data.blocks.length === 0 ? (
            <div className="flex flex-1 flex-col items-start">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <CalendarDays size={21} />
              </div>
              <h3 className="text-[0.98rem] font-extrabold text-ink">දවසට Daily Routine එකක් දෙන්න</h3>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">
                Daily Routine එකක් හදලා, ඒක සතියපුරාම නැවත නැවත ක්‍රියාත්මක වෙන්න සලස්වන්න.
              </p>
              <button type="button" className="btn btn-soft btn-sm mt-4" onClick={() => onGoView("schedule")}>
                Routine සාදන්න
                <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-start">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <CheckCircle2 size={21} />
              </div>
              <h3 className="text-[0.98rem] font-extrabold text-ink">අදට තව Routine කොටස් නැත</h3>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">
                අදේ Routine අවසන්. ඔයාගේ Daily Routine හෙටත් එලෙසම දිගටම ක්‍රියාත්මක වේ.
              </p>
            </div>
          )}
        </section>

        {/* Quick add + task list */}
        <div className="order-3 space-y-5 xl:col-span-8 xl:col-start-1 xl:row-start-2">
          <form onSubmit={quickAdd} className="card flex items-center gap-2 p-2 pl-4">
            <Plus size={18} className="shrink-0 text-brand" aria-hidden="true" />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="අද කරන්න ඕනේ මොකක්ද? ලියලා Enter ඔබන්න…"
              aria-label="අදට අලුත් වැඩක් එකතු කරන්න"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.92rem] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted/75"
              maxLength={200}
            />
            <button type="submit" className="btn btn-primary btn-sm hidden sm:inline-flex">
              එකතු කරන්න
            </button>
            <button type="submit" className="btn btn-primary px-3 sm:hidden" aria-label="එකතු කරන්න">
              <Plus size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onOpenTaskModal()}
              aria-label="විස්තර සමඟ වැඩක් එකතු කරන්න"
              title="දිනය, වේලාව සහ මතක් කිරීම සමඟ එකතු කරන්න"
            >
              <SlidersHorizontal size={17} />
            </button>
          </form>

          <section className="card p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3 pt-1">
              <div>
                <h2 className="font-display text-[1.08rem] font-extrabold text-ink">වැඩ ලැයිස්තුව</h2>
                <p className="mt-0.5 text-[0.78rem] text-muted">
                  {pendingToday.length > 0
                    ? `අද තව ${pendingToday.length}ක් ඉතිරියි${doneToday.length > 0 ? ` · ${doneToday.length}ක් නිම කළා` : ""}`
                    : doneToday.length > 0
                      ? `අද ${doneToday.length}ක් නිම කළා — ඉතිරි වැඩ නෑ!`
                      : "අදට තවම වැඩ එකතු කරලා නෑ"}
                </p>
              </div>
              <span className="pill border border-line bg-surface-2 text-muted">
                <CheckCircle2 size={13} />
                {doneToday.length}/{target} අද
              </span>
            </div>

            <div className="mb-2 flex gap-1 overflow-x-auto rounded-2xl bg-surface-2 p-1 no-scrollbar">
              {tabItems.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-[0.82rem] font-bold transition ${
                    tab === t.id
                      ? "bg-surface text-ink shadow-[0_3px_10px_-5px_rgba(15,35,28,0.3)]"
                      : "text-muted hover:text-ink"
                  }`}
                  aria-pressed={tab === t.id}
                >
                  {t.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[0.72rem] font-extrabold leading-none ${
                      tab === t.id ? "bg-brand-soft text-brand" : "bg-surface text-muted"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            {tab === "today" ? (
              <div>
                {pendingToday.length > 0 ? (
                  <div className="space-y-0.5">
                    {pendingToday.map((task) => (
                      <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                    ))}
                  </div>
                ) : doneToday.length === 0 ? (
                  <EmptyTasks
                    title="අදට වැඩ තවම නෑ"
                    text="උඩින් ඉක්මන් එකතු කිරීමෙන් පළවෙනි වැඩේ එකතු කරන්න. පොඩි එකකින් පටන් ගන්න — ඒකත් වැදගත්!"
                    actionLabel="වැඩක් එකතු කරන්න"
                    onAction={() => onOpenTaskModal({ defaults: { deadlineType: "today", dueDate: today } })}
                  />
                ) : (
                  <div className="mx-1 mb-2 mt-1 flex items-center gap-2.5 rounded-2xl bg-brand-soft px-3.5 py-3 text-[0.84rem] font-bold text-brand">
                    <Sparkles size={17} className="shrink-0" />
                    අදේ සියලු වැඩ නිමයි! ඔයා දවස හොඳටම ගෙනිච්චා. 🎉
                  </div>
                )}

                {doneToday.length > 0 ? (
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center gap-2 px-2">
                      <span className="text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                        අද නිම කළා
                      </span>
                      <span className="h-px flex-1 bg-line" />
                      <span className="pill bg-brand-soft text-brand">{doneToday.length}</span>
                    </div>
                    <div className="space-y-0.5">
                      {doneToday.map((task) => (
                        <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === "week" ? (
              weekPending.length > 0 ? (
                <div className="space-y-1">
                  <p className="px-2 pb-1.5 text-[0.78rem] leading-relaxed text-muted">
                    මේ සතිය අවසන් වන්නේ <strong className="font-bold text-ink">{formatShortDate(weekKeys[6]!)}</strong>. ඊට කලින් නිම කරන්න පුළුවන්.
                  </p>
                  {weekPending.map((task) => (
                    <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                  ))}
                </div>
              ) : (
                <EmptyTasks
                  title="මේ සතියට තවම වැඩ නෑ"
                  text="මේ සතිය ඇතුළත ඉවර කරන්න ඕනේ දේවල් එකතු කරන්න. සතිය අවසන් වෙද්දී ඒවා නිම කරලා ඉන්න පුළුවන්."
                  actionLabel="මේ සතියේ වැඩක් එකතු කරන්න"
                  onAction={() => onOpenTaskModal({ defaults: { deadlineType: "week", dueDate: weekKeys[6] } })}
                />
              )
            ) : null}

            {tab === "custom" ? (
              customPending.length > 0 ? (
                <div className="space-y-0.5">
                  {customPending.map((task) => (
                    <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                  ))}
                </div>
              ) : (
                <EmptyTasks
                  title="විශේෂ දිනයකට වැඩ තවම නෑ"
                  text="විභාගයක්, උපන් දිනයක් හෝ ලොකු Goal එකක් වගේ නියමිත දිනයක් තියෙන වැඩ මෙතනට එකතු කරන්න."
                  actionLabel="විශේෂ දිනයක වැඩක් එකතු කරන්න"
                  onAction={() =>
                    onOpenTaskModal({
                      defaults: { deadlineType: "custom", dueDate: addDaysKey(today, 7) },
                    })
                  }
                />
              )
            ) : null}

            {tab === "all" ? (
              allPending.length === 0 && allDone.length === 0 ? (
                <EmptyTasks
                  title="ලැයිස්තුව තවම හිස්"
                  text="පළවෙනි වැඩේ එකතු කරලා ඔයාගේ දවසේ Flow එක පටන් ගන්න."
                  actionLabel="වැඩක් එකතු කරන්න"
                  onAction={() => onOpenTaskModal()}
                />
              ) : (
                <div>
                  {allPending.length > 0 ? (
                    <div className="space-y-0.5">
                      {allPending.map((task) => (
                        <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                      ))}
                    </div>
                  ) : (
                    <div className="mx-1 mb-2 rounded-2xl bg-brand-soft px-3.5 py-3 text-[0.84rem] font-bold text-brand">
                      ක්‍රියාත්මක වැඩ නෑ — හැම දෙයක්ම නිමයි! 🎉
                    </div>
                  )}
                  {allDone.length > 0 ? (
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center gap-2 px-2">
                        <span className="text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                          නිම කළ වැඩ
                        </span>
                        <span className="h-px flex-1 bg-line" />
                        <span className="pill bg-brand-soft text-brand">{allDone.length}</span>
                      </div>
                      <div className="space-y-0.5">
                        {(showAllDone ? allDone : allDone.slice(0, 6)).map((task) => (
                          <TaskItem key={task.id} task={task} onEdit={(t) => onOpenTaskModal({ task: t })} />
                        ))}
                      </div>
                      {allDone.length > 6 ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm mx-auto mt-2 flex"
                          onClick={() => setShowAllDone((v) => !v)}
                        >
                          {showAllDone ? "අඩුවෙන් පෙන්වන්න" : `තව ${allDone.length - 6}ක් පෙන්වන්න`}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            ) : null}
          </section>
        </div>

        {/* Right column: quote + week pulse */}
        <aside className="order-4 space-y-4 self-start xl:col-span-4 xl:col-start-9 xl:row-start-2">
          {!settings.carryOver ? (
            <button
              type="button"
              onClick={onOpenTomorrowPlan}
              className="card card-hover group flex w-full items-center gap-3.5 p-4 text-left hover:border-brand/40 hover:bg-brand-soft/40"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-white">
                <CalendarPlus size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.92rem] font-extrabold text-ink">හෙට වැඩ ලියමු ✨</span>
                <span className="mt-0.5 block text-[0.76rem] leading-relaxed font-semibold text-muted">
                  හෙට කරන්න ඉන්න දේවල් දැන්ම සැලසුම් කර තියන්න
                </span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-brand transition group-hover:translate-x-0.5" />
            </button>
          ) : null}

          <section className="relative overflow-hidden rounded-[24px] border border-line bg-accent-soft p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-[var(--accent-strong)]">
                අදේ සිතුවිල්ල
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface/70 text-accent">
                <Quote size={15} />
              </span>
            </div>
            <p className="font-editorial text-[1.12rem] font-semibold leading-[1.75] text-ink">&ldquo;{quote}&rdquo;</p>
            <div className="pointer-events-none absolute -bottom-8 -right-4 h-24 w-24 rounded-full border-[14px] border-white/25" />
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-[0.98rem] font-extrabold text-ink">මේ සතියේ Flow එක</h3>
                <p className="mt-0.5 text-[0.75rem] text-muted">Today Missions · {target}ක්</p>
              </div>
              <button
                type="button"
                onClick={() => onGoView("insights")}
                className="text-[0.75rem] font-bold text-brand transition hover:underline"
              >
                ප්‍රගතිය
              </button>
            </div>
            <div className="flex items-end justify-between gap-1.5">
              {weekKeys.map((k) => {
                const d = fromDateKey(k);
                const count = countsByDate.get(k) ?? 0;
                const isToday = k === today;
                const isFuture = k > today;
                const heightPct = count > 0 ? Math.min(100, Math.max(14, (count / maxWeekCount) * 100)) : 5;
                return (
                  <div key={k} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className={`text-[0.68rem] font-extrabold ${count > 0 ? "text-ink" : "text-muted/60"}`}>
                      {count > 0 ? count : "·"}
                    </span>
                    <div
                      className={`flex h-16 w-full max-w-[1.35rem] items-end justify-center rounded-lg ${
                        isToday ? "bg-brand-soft" : "bg-surface-2"
                      }`}
                    >
                      <div
                        className={`w-full rounded-lg transition-[height] duration-500 ${
                          count >= target ? "bg-brand" : count > 0 ? "bg-brand/55" : "bg-line"
                        } ${isFuture ? "opacity-50" : ""}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[0.66rem] font-bold ${
                        isToday ? "text-brand" : "text-muted"
                      }`}
                    >
                      {WEEKDAY_SHORT[d.getDay()]}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-[0.76rem] font-semibold leading-relaxed text-muted">
              {insights.weekTotal >= insights.weeklyTarget
                ? "සතියේ Target එකත් සම්පූර්ණයි! අඛණ්ඩතාවයේ රජකම ඔයාටයි. 🏆"
                : `සතියේ Target ${insights.weeklyTarget}ක්. තව ${Math.max(0, insights.weeklyTarget - insights.weekTotal)}ක් ඉතිරියි — පියවරෙන් පියවර යමු.`}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function EmptyTasks({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-9 text-center">
      <div className="paper-pattern mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] border border-line bg-brand-soft text-brand">
        <CalendarDays size={26} strokeWidth={2} />
      </div>
      <h3 className="font-display text-[1rem] font-extrabold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[23rem] text-[0.84rem] leading-relaxed text-muted">{text}</p>
      <button type="button" className="btn btn-soft btn-sm mt-4" onClick={onAction}>
        <Plus size={15} />
        {actionLabel}
      </button>
    </div>
  );
}
