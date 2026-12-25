"use client";

import React, { useMemo } from "react";
import {
  Award,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Flame,
  Layers,
  Medal,
  Repeat2,
  Rocket,
  Sparkles,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { CategoryIcon } from "@/components/ui/CategoryChip";
import { getHeatmap, getInsights } from "@/lib/stats";
import { CATEGORIES } from "@/lib/categories";
import {
  diffCalendarDays,
  formatShortDate,
  fromDateKey,
  MONTHS_SHORT,
  todayKey,
  WEEKDAY_SHORT,
} from "@/lib/dates";

export function InsightsView({ nowMs }: { nowMs: number }) {
  const { data } = useStore();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const today = todayKey(now);
  const insights = useMemo(() => getInsights(data, now), [data, now]);
  const heatmap = useMemo(() => getHeatmap(data, now, 16), [data, now]);

  const {
    target,
    currentStreak,
    bestStreak,
    totalCompleted,
    hitTargetDays,
    weekKeys,
    weekCounts,
    weekTotal,
    weeklyTarget,
    weeklyPercent,
    lastWeekTotal,
    categoryCounts,
    totalBlocksDone,
    goalsCompleted,
    activeDays,
    last7Hit,
  } = insights;

  const maxValue = Math.max(target + 1, ...weekCounts, 1);
  const weekDiff = weekTotal - lastWeekTotal;

  const totalCategorized = Math.max(
    1,
    CATEGORIES.reduce((sum, c) => sum + (categoryCounts[c.id] ?? 0), 0),
  );
  const categoryRows = CATEGORIES.map((c) => ({
    ...c,
    count: categoryCounts[c.id] ?? 0,
    percent: Math.round(((categoryCounts[c.id] ?? 0) / totalCategorized) * 100),
  })).sort((a, b) => b.count - a.count);

  const milestones = useMemo(() => {
    return [
      {
        id: "first",
        title: "පළමු පියවර",
        desc: "වැඩ 1ක් නිම කරන්න",
        icon: CheckCircle2,
        value: totalCompleted,
        goal: 1,
      },
      {
        id: "streak3",
        title: "දින 3 අඛණ්ඩව",
        desc: "දින 3ක් Target එක සම්පූර්ණ කරන්න",
        icon: Flame,
        value: bestStreak,
        goal: 3,
      },
      {
        id: "tasks10",
        title: "වැඩ 10",
        desc: "වැඩ 10ක් නිම කරන්න",
        icon: Star,
        value: totalCompleted,
        goal: 10,
      },
      {
        id: "streak7",
        title: "සතියක අඛණ්ඩතාවය",
        desc: "දින 7ක් Target එක සම්පූර්ණ කරන්න",
        icon: CalendarCheck2,
        value: bestStreak,
        goal: 7,
      },
      {
        id: "tasks25",
        title: "වැඩ 25",
        desc: "වැඩ 25ක් නිම කරන්න",
        icon: Medal,
        value: totalCompleted,
        goal: 25,
      },
      {
        id: "routine10",
        title: "Routine කොටස් 10",
        desc: "Routine කොටස් 10ක් නිම කරන්න",
        icon: Repeat2,
        value: totalBlocksDone,
        goal: 10,
      },
      {
        id: "streak14",
        title: "දින 14 අඛණ්ඩව",
        desc: "දින 14ක් Target එක සම්පූර්ණ කරන්න",
        icon: Trophy,
        value: bestStreak,
        goal: 14,
      },
      {
        id: "goal1",
        title: "Goal එකක් සම්පූර්ණ කරන්න",
        desc: "Goal එකක සියලු පියවර නිම කරන්න",
        icon: Target,
        value: goalsCompleted,
        goal: 1,
      },
      {
        id: "tasks50",
        title: "වැඩ 50",
        desc: "වැඩ 50ක් නිම කරන්න",
        icon: Award,
        value: totalCompleted,
        goal: 50,
      },
      {
        id: "streak30",
        title: "මාසයක Flow එක",
        desc: "දින 30ක් Target එක සම්පූර්ණ කරන්න",
        icon: Rocket,
        value: bestStreak,
        goal: 30,
      },
      {
        id: "tasks100",
        title: "වැඩ 100",
        desc: "වැඩ 100ක් නිම කරන්න",
        icon: Sparkles,
        value: totalCompleted,
        goal: 100,
      },
      {
        id: "routine50",
        title: "Routine කොටස් 50",
        desc: "Routine කොටස් 50ක් නිම කරන්න",
        icon: Layers,
        value: totalBlocksDone,
        goal: 50,
      },
    ];
  }, [totalCompleted, bestStreak, totalBlocksDone, goalsCompleted]);

  const nextMilestone = milestones.find((m) => m.value < m.goal) ?? null;
  const achievedCount = milestones.filter((m) => m.value >= m.goal).length;

  return (
    <div className="stagger space-y-6 sm:space-y-7">
      <div>
        <div className="eyebrow mb-1.5 flex items-center gap-1.5">
          <TrendingUp size={13} />
          ප්‍රගතිය · ඔබේ ගමන
        </div>
        <h1 className="font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[2rem]">
          ප්‍රගතිය
        </h1>
        <p className="mt-1.5 max-w-[42rem] text-[0.88rem] leading-relaxed text-muted">
          ඔබ දිනපතා තබන පොඩි පියවර එකතු වෙලා ලොකු දිනුමක් වෙනවා. ඔබේ අඛණ්ඩතාවය, ශක්තිය සහ ජයග්‍රහණ මෙතනින් බලාගන්න.
        </p>
      </div>

      {/* Headline stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={Flame}
          tone="accent"
          value={currentStreak > 0 ? `දින ${currentStreak}` : "0"}
          label="දැනට අඛණ්ඩතාවය"
          sub={currentStreak > 0 ? "අද Target එක රැකගන්න!" : "අද Target එකෙන් පටන් ගන්න"}
        />
        <StatCard
          icon={Trophy}
          tone="brand"
          value={`දින ${bestStreak}`}
          label="හොඳම අඛණ්ඩතාවය"
          sub="ඔබේ වාර්තාව"
        />
        <StatCard
          icon={CheckCircle2}
          tone="brand"
          value={String(totalCompleted)}
          label="නිම කළ මුළු වැඩ"
          sub={`Target එක සම්පූර්ණ කළ දවස් ${hitTargetDays}`}
        />
        <StatCard
          icon={CalendarCheck2}
          tone="accent"
          value={String(activeDays)}
          label="සක්‍රීය දවස්"
          sub={`පසුගිය දින 7න් ${last7Hit}ක් Target එක සම්පූර්ණයි`}
        />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Weekly bars */}
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">සතියේ Flow එක</div>
                <h2 className="font-display text-[1.08rem] font-extrabold text-ink">
                  මේ සතියේ වැඩ {weekTotal}ක් නිමයි
                </h2>
                <p className="mt-0.5 text-[0.78rem] text-muted">
                  සතියේ Target වැඩ {weeklyTarget}ක් · දිනකට {target}ක්
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-[0.68rem] font-bold text-muted">සතියේ Target එකෙන්</div>
                  <div className="font-sans text-[1.3rem] font-extrabold leading-tight text-brand">
                    {weeklyPercent}%
                  </div>
                </div>
                <ProgressRing value={weeklyPercent} size={54} stroke={6}>
                  <TrendingUp size={17} className="text-brand" />
                </ProgressRing>
              </div>
            </div>

            <div className="mt-6">
              <div className="relative h-44">
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                  <span className="h-px w-full bg-line/70" />
                  <span className="h-px w-full bg-line/70" />
                  <span className="h-px w-full bg-line/70" />
                  <span className="h-px w-full bg-line/70" />
                </div>
                <div
                  className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-brand/50"
                  style={{ bottom: `${(target / maxValue) * 100}%` }}
                >
                  <span className="absolute -top-2.5 right-0 rounded-full bg-brand-soft px-2 py-0.5 text-[0.58rem] font-extrabold text-brand ring-1 ring-brand/15">
                    Target {target}
                  </span>
                </div>
                <div className="relative flex h-full items-end gap-1.5 sm:gap-3">
                  {weekKeys.map((key, i) => {
                    const count = weekCounts[i] ?? 0;
                    const isToday = key === today;
                    const isFuture = key > today;
                    const heightPct = Math.max(count > 0 ? 4 : 1.5, (count / maxValue) * 100);
                    const reached = count >= target;
                    return (
                      <div key={key} className="group relative flex h-full flex-1 items-end justify-center">
                        <div
                          className={`relative w-full max-w-[2.5rem] rounded-t-xl rounded-b-md transition-[height] duration-700 ease-out ${
                            reached
                              ? "bg-gradient-to-t from-[var(--brand-strong)] to-[var(--brand)]"
                              : count > 0
                                ? "bg-brand/55"
                                : "bg-line"
                          } ${isFuture ? "opacity-45" : ""} ${
                            isToday ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                          }`}
                          style={{ height: `${heightPct}%` }}
                        >
                          {count > 0 ? (
                            <span
                              className={`absolute left-1/2 -top-5 -translate-x-1/2 font-sans text-[0.72rem] font-extrabold ${
                                reached ? "text-brand" : "text-muted"
                              }`}
                            >
                              {count}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-2 flex gap-1.5 sm:gap-3">
                {weekKeys.map((key) => {
                  const d = fromDateKey(key);
                  const isToday = key === today;
                  return (
                    <div key={key} className="flex-1 text-center">
                      <div
                        className={`text-[0.72rem] font-extrabold ${
                          isToday ? "text-brand" : key > today ? "text-muted/60" : "text-muted"
                        }`}
                      >
                        {WEEKDAY_SHORT[d.getDay()]}
                        {isToday ? " · අද" : ""}
                      </div>
                      <div className="mt-0.5 font-sans text-[0.62rem] font-semibold text-muted/80">
                        {d.getDate()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5">
              <span className="text-[0.78rem] font-semibold text-muted">
                පසුගිය සතියේ <strong className="font-sans font-extrabold text-ink">{lastWeekTotal}</strong>ක් · මේ සතියේ{" "}
                <strong className="font-sans font-extrabold text-ink">{weekTotal}</strong>ක්
              </span>
              <span
                className={`pill ${
                  weekDiff >= 0 ? "bg-brand-soft text-brand" : "bg-accent-soft text-[var(--accent-strong)]"
                }`}
              >
                {weekDiff >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {weekDiff === 0
                  ? "එකම Flow එක"
                  : weekDiff > 0
                    ? `+${weekDiff}ක් ඉදිරියෙන්`
                    : `${Math.abs(weekDiff)}ක් පිටුපස`}
              </span>
            </div>
          </section>

          {/* Heatmap */}
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="eyebrow mb-1">අඛණ්ඩතාවයේ සිතියම</div>
                <h2 className="font-display text-[1.08rem] font-extrabold text-ink">
                  පසුගිය සති 16
                </h2>
              </div>
              <div className="flex items-center gap-1.5 text-[0.68rem] font-bold text-muted">
                <span>අඩු</span>
                <span className="heat-0 h-3 w-3 rounded-[4px]" />
                <span className="heat-1 h-3 w-3 rounded-[4px]" />
                <span className="heat-2 h-3 w-3 rounded-[4px]" />
                <span className="heat-3 h-3 w-3 rounded-[4px]" />
                <span>වැඩි</span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto pb-1 no-scrollbar">
              <div className="inline-flex min-w-full gap-2">
                <div className="flex shrink-0 flex-col gap-[5px] pt-[1.15rem] pr-1">
                  {Array.from({ length: 7 }, (_, i) => (
                    <span
                      key={i}
                      className="flex h-[16px] items-center text-[0.6rem] font-bold leading-none text-muted"
                    >
                      {i === 0 || i === 2 || i === 4 ? WEEKDAY_SHORT[(i + 1) % 7] : ""}
                    </span>
                  ))}
                </div>
                <div className="flex gap-[5px]">
                  {heatmap.map((week, wi) => {
                    const month = fromDateKey(week.weekStartKey).getMonth();
                    const prevMonth =
                      wi > 0 ? fromDateKey(heatmap[wi - 1]!.weekStartKey).getMonth() : -1;
                    const showMonth = wi === 0 || month !== prevMonth;
                    return (
                      <div key={week.weekStartKey} className="flex flex-col gap-[5px]">
                        <span className="h-[0.9rem] overflow-visible whitespace-nowrap text-[0.6rem] font-extrabold leading-none text-muted">
                          {showMonth ? MONTHS_SHORT[month] : ""}
                        </span>
                        {week.cells.map((cell) => (
                          <div
                            key={cell.dateKey}
                            title={`${formatShortDate(cell.dateKey, true)} · වැඩ ${cell.count}ක්`}
                            aria-label={`${formatShortDate(cell.dateKey, true)}: වැඩ ${cell.count}ක්`}
                            className={`heat-${cell.level} h-[16px] w-[16px] rounded-[4px] transition-transform hover:scale-110 ${
                              cell.isToday ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--surface)]" : ""
                            } ${cell.isFuture ? "opacity-35" : ""}`}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-surface-2 px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-ink">{hitTargetDays}</div>
                <div className="mt-1 text-[0.66rem] font-bold text-muted">Target එක සම්පූර්ණ කළ දවස්</div>
              </div>
              <div className="rounded-xl bg-surface-2 px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-ink">{activeDays}</div>
                <div className="mt-1 text-[0.66rem] font-bold text-muted">වැඩ කළ මුළු දවස්</div>
              </div>
              <div className="rounded-xl bg-surface-2 px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-brand">{last7Hit}/7</div>
                <div className="mt-1 text-[0.66rem] font-bold text-muted">පසුගිය දින 7න් Target එක</div>
              </div>
            </div>
            <p className="mt-2.5 flex items-start gap-2 px-0.5 text-[0.74rem] leading-relaxed text-muted">
              <Clock3 size={13} className="mt-0.5 shrink-0 text-brand" />
              එක් එක් කොටුව දවසක්. අඳුරු කොළ පාට වැඩි වෙනකොට ඔයා ඒ දවසේ Target එකට ළඟට ගිහින්. දිනපතා එක පොඩි කොළ පාටක් හරි එකතු කරන්න!
            </p>
          </section>
        </div>

        {/* Right rail */}
        <aside className="space-y-5 self-start xl:col-span-4">
          {/* Next milestone */}
          <section className="relative overflow-hidden rounded-[24px] border border-line bg-accent-soft p-5">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full border-[14px] border-white/25" />
            <div className="flex items-center gap-2 text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-[var(--accent-strong)]">
              <Rocket size={14} />
              ඊළඟ සන්ධිස්ථානය
            </div>
            {nextMilestone ? (
              <>
                <h3 className="mt-2 font-display text-[1.12rem] font-extrabold leading-snug text-ink">
                  {nextMilestone.title}
                </h3>
                <p className="mt-1 text-[0.8rem] leading-relaxed text-ink/75">{nextMilestone.desc}</p>
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between text-[0.76rem] font-bold text-ink">
                    <span>
                      දැන් {Math.min(nextMilestone.value, nextMilestone.goal)} / {nextMilestone.goal}
                    </span>
                    <span>
                      තව {Math.max(0, nextMilestone.goal - nextMilestone.value)}ක්
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/55">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--accent-strong)] to-[var(--accent)] transition-[width] duration-700"
                      style={{
                        width: `${Math.min(100, Math.round((Math.min(nextMilestone.value, nextMilestone.goal) / nextMilestone.goal) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
                <p className="mt-3 text-[0.76rem] font-semibold leading-relaxed text-ink/75">
                  {nextMilestone.value === 0
                    ? "පළවෙනි පියවර තියන්න — ඒක තමයි ලොකුම පියවර."
                    : "ඔයා ළඟයි! තව පොඩි තල්ලුවක් දෙන්න."}
                </p>
              </>
            ) : (
              <>
                <h3 className="mt-2 font-display text-[1.12rem] font-extrabold leading-snug text-ink">
                  හැම සන්ධිස්ථානයක්ම ජයගෙන ඇත! 🏆
                </h3>
                <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink/80">
                  ඔයා දැන් ආදර්ශමත් මට්ටමක. මේ Flow එක දිගටම රැකගෙන තවත් ලොකු දේවල් ජයගන්න!
                </p>
              </>
            )}
          </section>

          {/* Category distribution */}
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="eyebrow mb-0.5">වැඩ බෙදී යන ආකාරය</div>
                <h3 className="font-display text-[1.02rem] font-extrabold text-ink">වර්ග අනුව</h3>
              </div>
              <span className="pill bg-surface-2 text-muted">{totalCompleted} වැඩ</span>
            </div>
            {totalCompleted > 0 ? (
              <div className="space-y-3">
                {categoryRows
                  .filter((c) => c.count > 0)
                  .map((c) => (
                    <div key={c.id} className={`cat-${c.id}`}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[0.8rem] font-bold text-ink">
                          <span className="cat-soft cat-text flex h-6 w-6 items-center justify-center rounded-lg">
                            <CategoryIcon category={c.id} size={13} />
                          </span>
                          {c.label}
                        </span>
                        <span className="font-sans text-[0.76rem] font-extrabold text-muted">
                          {c.count} <span className="font-medium opacity-70">· {c.percent}%</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="cat-bg h-full rounded-full transition-[width] duration-700"
                          style={{ width: `${Math.max(4, c.percent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-surface-2 px-3.5 py-4 text-[0.8rem] leading-relaxed text-muted">
                වැඩ නිම කරනකොට ඒවා වර්ග අනුව මෙතන පෙන්වයි. ඔයාගේ ශක්තිය කොහෙට වැඩිපුර යනවද කියලා බලාගන්න පුළුවන්.
              </p>
            )}
          </section>

          {/* Routine + goals summary */}
          <section className="card p-5">
            <div className="eyebrow mb-1">Routines සහ Goals</div>
            <h3 className="font-display text-[1.02rem] font-extrabold text-ink">තව ප්‍රගතිය</h3>
            <div className="mt-3 space-y-2">
              {[
                {
                  icon: Repeat2,
                  label: "නිම කළ Routine කොටස්",
                  value: String(totalBlocksDone),
                  sub: data.blocks.length > 0 ? `Routine එකේ කොටස් ${data.blocks.length}ක්` : "Routine එකක් තවම නෑ",
                },
                {
                  icon: Target,
                  label: "සම්පූර්ණ කළ Goals",
                  value: `${goalsCompleted}/${data.goals.length}`,
                  sub: data.goals.length > 0 ? "Goals පිටුවෙන් බලන්න" : "Goals තවම නෑ",
                },
                {
                  icon: Award,
                  label: "ජයගත් සන්ධිස්ථාන",
                  value: `${achievedCount}/${milestones.length}`,
                  sub: "පහළින් සියල්ල බලන්න",
                },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.label}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.82rem] font-bold leading-tight text-ink">{row.label}</div>
                      <div className="mt-0.5 text-[0.7rem] text-muted">{row.sub}</div>
                    </div>
                    <span className="font-sans text-[1.02rem] font-extrabold text-brand">{row.value}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      {/* Milestones / badges */}
      <section className="card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="eyebrow mb-1">ජයග්‍රහණ</div>
            <h2 className="font-display text-[1.08rem] font-extrabold text-ink">සන්ධිස්ථාන සහ ලාංඡන</h2>
            <p className="mt-0.5 text-[0.78rem] text-muted">
              ජයගත් සන්ධිස්ථාන {achievedCount}ක් / {milestones.length}ක්
            </p>
          </div>
          <span className="pill bg-brand-soft text-brand">
            <Sparkles size={13} />
            පොඩි පියවර, ලොකු දිනුම්
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {milestones.map((m) => {
            const achieved = m.value >= m.goal;
            const isNext = nextMilestone?.id === m.id;
            const pct = Math.min(100, Math.round((Math.min(m.value, m.goal) / m.goal) * 100));
            const Icon = m.icon;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-3.5 transition ${
                  achieved
                    ? "border-brand/30 bg-brand-soft/60"
                    : isNext
                      ? "border-[var(--accent)] bg-surface shadow-[0_10px_22px_-18px_rgba(201,108,37,0.8)]"
                      : "border-dashed border-line bg-surface-2/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      achieved
                        ? "bg-brand text-white shadow-[0_8px_16px_-10px_var(--brand)]"
                        : isNext
                          ? "bg-accent text-[#2c1707]"
                          : "bg-surface text-muted ring-1 ring-line"
                    }`}
                  >
                    <Icon size={17} />
                  </span>
                  {achieved ? (
                    <span className="pill bg-brand text-white">
                      <CheckCircle2 size={11} />
                      ජයගත්තා
                    </span>
                  ) : isNext ? (
                    <span className="pill bg-accent-soft text-[var(--accent-strong)]">ඊළඟට</span>
                  ) : null}
                </div>
                <div className="mt-2.5 text-[0.82rem] font-extrabold leading-snug text-ink">{m.title}</div>
                <div className="mt-0.5 text-[0.7rem] leading-relaxed text-muted">{m.desc}</div>
                {!achieved ? (
                  <div className="mt-2.5">
                    <div className="mb-1 flex items-center justify-between text-[0.64rem] font-bold text-muted">
                      <span>
                        {Math.min(m.value, m.goal)} / {m.goal}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-line/70">
                      <div
                        className={`h-full rounded-full ${isNext ? "bg-accent" : "bg-brand/40"}`}
                        style={{ width: `${Math.max(pct, m.value > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  tone,
  value,
  label,
  sub,
}: {
  icon: React.ElementType;
  tone: "brand" | "accent";
  value: string;
  label: string;
  sub: string;
}) {
  const isAccent = tone === "accent";
  return (
    <div className="card p-3.5 sm:p-4">
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
            isAccent ? "bg-accent-soft text-[var(--accent-strong)]" : "bg-brand-soft text-brand"
          }`}
        >
          <Icon size={19} />
        </span>
        <div className="min-w-0">
          <div className="font-sans text-[1.4rem] font-extrabold leading-none tracking-tight text-ink">
            {value}
          </div>
          <div className="mt-1 text-[0.74rem] font-bold leading-tight text-ink/80">{label}</div>
        </div>
      </div>
      <p className="mt-2.5 border-t border-line pt-2 text-[0.7rem] font-semibold leading-snug text-muted">{sub}</p>
    </div>
  );
}
