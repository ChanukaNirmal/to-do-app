"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Pencil,
  Plus,
  Repeat2,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { CategoryChip } from "@/components/ui/CategoryChip";
import { ScheduleBlockModal } from "@/components/schedule/ScheduleBlockModal";
import type { ScheduleBlock } from "@/lib/types";
import { blocksForDate, getLog, getNextSchedule } from "@/lib/stats";
import {
  diffCalendarDays,
  formatCountdown,
  formatDayHeading,
  formatDuration,
  fromDateKey,
  getWeekDayKeys,
  MONTHS,
  pad2,
  timeToMinutes,
  todayKey,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
} from "@/lib/dates";
import { SCHEDULE_TEMPLATES, type ScheduleTemplate } from "@/lib/templates";
import { celebrate } from "@/lib/celebrate";

interface ScheduleViewProps {
  nowMs: number;
}

export function ScheduleView({ nowMs }: ScheduleViewProps) {
  const { data, setBlockLog, applyTemplate } = useStore();
  const { toast } = useToast();
  const now = new Date(nowMs);
  const today = todayKey(now);
  const weekKeys = useMemo(() => getWeekDayKeys(now), [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedDate, setSelectedDate] = useState(today);
  const [blockModal, setBlockModal] = useState<{ open: boolean; block: ScheduleBlock | null }>({
    open: false,
    block: null,
  });
  const [templateOpen, setTemplateOpen] = useState(false);

  useEffect(() => {
    if (!weekKeys.includes(selectedDate)) setSelectedDate(today);
  }, [weekKeys, selectedDate, today]);

  const weekBlocks = useMemo(() => {
    const map = new Map<string, ScheduleBlock[]>();
    for (const key of weekKeys) map.set(key, blocksForDate(data.blocks, key));
    return map;
  }, [data.blocks, weekKeys]);

  const selectedBlocks = weekBlocks.get(selectedDate) ?? [];
  const isToday = selectedDate === today;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const logs = {
    done: selectedBlocks.filter((b) => getLog(data.blockLogs, b.id, selectedDate) === "done").length,
    skipped: selectedBlocks.filter((b) => getLog(data.blockLogs, b.id, selectedDate) === "skipped").length,
  };
  const remaining = selectedBlocks.length - logs.done - logs.skipped;
  const progress = selectedBlocks.length > 0 ? Math.round((logs.done / selectedBlocks.length) * 100) : 0;

  const nextToday = useMemo(() => (isToday ? getNextSchedule(data, now) : null), [data, isToday, now]);

  function openAdd() {
    setBlockModal({ open: true, block: null });
  }

  function openEdit(block: ScheduleBlock) {
    setBlockModal({ open: true, block });
  }

  function handleLog(block: ScheduleBlock, status: "done" | "skipped" | null) {
    setBlockLog(block.id, selectedDate, status);
    if (status === "done") {
      const remainingAfter = selectedBlocks.filter((b) => {
        if (b.id === block.id) return false;
        const l = getLog(data.blockLogs, b.id, selectedDate);
        return l !== "done" && l !== "skipped";
      }).length;
      toast("Routine කොටස නිමයි! ඔයාගේ දින Flow එක ලස්සනට යනවා. ✨", { kind: "success" });
      if (remainingAfter === 0 && selectedBlocks.length >= 2) void celebrate("small");
    } else if (status === "skipped") {
      toast("මේ කොටස අදට මඟ හැරියා. ඕන නම් නැවත සක්‍රීය කරන්න පුළුවන්.", { kind: "info" });
    } else {
      toast("කොටස නැවත වැඩ ලැයිස්තුවට ගත්තා.", { kind: "info" });
    }
  }

  function handleApplyTemplate(template: ScheduleTemplate) {
    const n = applyTemplate(template);
    setTemplateOpen(false);
    toast(`${template.name} Routine එකෙන් කොටස් ${n}ක් එකතු කළා ✨`, { kind: "success" });
  }

  const selectedWeekday = fromDateKey(selectedDate).getDay();
  const weekStartDate = fromDateKey(weekKeys[0]!);
  const weekEndDate = fromDateKey(weekKeys[6]!);
  const weekRangeLabel = `${MONTHS[weekStartDate.getMonth()]} ${weekStartDate.getDate()} – ${MONTHS[weekEndDate.getMonth()]} ${weekEndDate.getDate()}`;

  return (
    <div className="stagger space-y-6 sm:space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="eyebrow mb-1.5 flex items-center gap-1.5">
            <Repeat2 size={13} />
            Daily Routine · සතියපුරා නැවත නැවතත්
          </div>
          <h1 className="font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[2rem]">
            Schedule
          </h1>
          <p className="mt-1.5 max-w-[38rem] text-[0.88rem] leading-relaxed text-muted">
            ඔයාගේ දවසේ කොටස් එක පාරක් සැලසුම් කරන්න. ඒවා සෑම සතියකම එකම වේලාවට නැවත නැවත ඔයා වෙනුවෙන් දුවනවා — කැමති විටෙක වේලාවන් වෙනස් කරන්න පුළුවන්.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTemplateOpen(true)}>
            <Sparkles size={15} className="text-accent" />
            Templates
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openAdd}>
            <Plus size={16} />
            කොටසක්
          </button>
        </div>
      </div>

      {/* Week strip */}
      <section className="card p-3 sm:p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
          <span className="text-[0.78rem] font-bold text-ink">මේ සතියේ Routine</span>
          <span className="text-[0.74rem] font-semibold text-muted">{weekRangeLabel}</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekKeys.map((key) => {
            const d = fromDateKey(key);
            const dayBlocks = weekBlocks.get(key) ?? [];
            const active = key === selectedDate;
            const dayIsToday = key === today;
            const dayDone = dayBlocks.filter((b) => getLog(data.blockLogs, b.id, key) === "done").length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(key)}
                aria-pressed={active}
                className={`relative flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 transition sm:py-3 ${
                  active
                    ? "border-brand bg-brand text-white shadow-[0_12px_22px_-14px_var(--brand)]"
                    : dayIsToday
                      ? "border-brand/40 bg-brand-soft/60 text-ink hover:border-brand"
                      : "border-line bg-surface-2 text-ink hover:border-line-strong"
                }`}
              >
                <span className={`text-[0.68rem] font-bold ${active ? "text-white/75" : "text-muted"}`}>
                  {WEEKDAY_SHORT[d.getDay()]}
                </span>
                <span className="font-sans text-[1.05rem] font-extrabold leading-none">{d.getDate()}</span>
                <span className="flex h-2 items-center justify-center gap-0.5">
                  {dayBlocks.length > 0 ? (
                    dayBlocks.slice(0, 3).map((b) => (
                      <span
                        key={b.id}
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? "bg-white/70" : `cat-${b.category} cat-bg`
                        }`}
                      />
                    ))
                  ) : (
                    <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-white/25" : "bg-line"}`} />
                  )}
                </span>
                {dayIsToday ? (
                  <span
                    className={`absolute -top-1.5 rounded-full px-1.5 py-px text-[0.56rem] font-extrabold uppercase tracking-wide ${
                      active ? "bg-accent text-[#2b1607]" : "bg-brand text-white"
                    }`}
                  >
                    අද
                  </span>
                ) : null}
                {dayDone > 0 && dayBlocks.length > 0 ? (
                  <span className="sr-only">{dayDone} නිමයි</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Timeline */}
        <section className="card p-4 sm:p-5 xl:col-span-8">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="eyebrow mb-1">
                {isToday ? "අදේ Schedule එක" : `${diffCalendarDays(today, selectedDate) > 0 ? "ඉදිරි" : "පසුගිය"} දිනයක Schedule එක`}
              </div>
              <h2 className="font-display text-[1.15rem] font-extrabold text-ink">
                {formatDayHeading(selectedDate, true)}
              </h2>
              <p className="mt-1 text-[0.8rem] text-muted">
                {selectedBlocks.length > 0
                  ? `කොටස් ${selectedBlocks.length}ක් · නිම කළා ${logs.done}ක්${logs.skipped ? ` · මඟ හැරියා ${logs.skipped}ක්` : ""}`
                  : "මේ දිනයට තවම කොටස් නැත"}
              </p>
            </div>
            {isToday ? (
              <span className="pill border border-line bg-surface-2 text-muted">
                <Clock3 size={13} />
                දැන් {pad2(now.getHours())}:{pad2(now.getMinutes())}
              </span>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedDate(today)}>
                <ChevronLeft size={15} />
                අදට යන්න
              </button>
            )}
          </div>

          {selectedBlocks.length > 0 ? (
            <div className="space-y-2.5">
              {selectedBlocks.map((block) => {
                const log = getLog(data.blockLogs, block.id, selectedDate);
                const startMin = timeToMinutes(block.startTime);
                const endMin = timeToMinutes(block.endTime);
                const activeNow = isToday && log === null && startMin <= nowMin && nowMin < endMin;
                const isPast = selectedDate < today || (isToday && endMin <= nowMin);
                const done = log === "done";
                const skipped = log === "skipped";
                return (
                  <div key={block.id} className="flex gap-2.5 sm:gap-4">
                    <div className="w-[3.1rem] shrink-0 pt-3 text-right sm:w-[4.2rem]">
                      <div className="font-sans text-[0.82rem] font-extrabold leading-none text-ink sm:text-[0.9rem]">
                        {block.startTime}
                      </div>
                      <div className="mt-1.5 font-sans text-[0.7rem] font-semibold leading-none text-muted">
                        {block.endTime}
                      </div>
                      <div className="mt-2 text-[0.62rem] font-semibold leading-tight text-muted/85">
                        {formatDuration(block.startTime, block.endTime).replace("පැය ", "").replace("මිනිත්තු ", "මි.")}
                      </div>
                    </div>

                    <div className="flex flex-col items-center pt-4">
                      <span
                        className={`z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                          done
                            ? "border-brand bg-brand"
                            : skipped
                              ? "border-line-strong bg-surface-2"
                              : activeNow
                                ? "border-[var(--accent)] bg-[var(--accent)]"
                                : isPast
                                  ? "border-line-strong bg-line"
                                  : "border-line-strong bg-surface"
                        }`}
                      />
                      <span className="w-px flex-1 bg-line" />
                    </div>

                    <div
                      className={`cat-${block.category} relative min-w-0 flex-1 overflow-hidden rounded-[20px] border p-3.5 transition sm:p-4 ${
                        done
                          ? "border-brand/30 bg-brand-soft/55"
                          : skipped
                            ? "border-line bg-surface-2 opacity-65"
                            : activeNow
                              ? "border-[var(--accent)] bg-surface shadow-[0_14px_30px_-22px_rgba(201,108,37,0.7)] ring-4 ring-[var(--accent-soft)]"
                              : "border-line bg-surface-2"
                      }`}
                    >
                      <span className={`absolute inset-y-0 left-0 w-1 cat-bg ${done ? "opacity-60" : ""}`} />
                      <div className="pl-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`min-w-0 break-words text-[0.94rem] font-extrabold leading-snug text-ink ${
                              skipped ? "line-through opacity-70" : ""
                            }`}
                          >
                            {block.title}
                          </h3>
                          {activeNow ? (
                            <span className="pill bg-accent-soft text-[var(--accent-strong)]">
                              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-[var(--accent-strong)]" />
                              දැන්
                            </span>
                          ) : null}
                          {done ? (
                            <span className="pill bg-brand text-white">
                              <Check size={12} strokeWidth={3} />
                              නිමයි
                            </span>
                          ) : null}
                          {skipped ? (
                            <span className="pill bg-surface text-muted ring-1 ring-line">මඟ හැරියා</span>
                          ) : null}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <CategoryChip category={block.category} short className="px-2 py-0.5 text-[0.67rem]" />
                          <span className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-muted">
                            <Repeat2 size={12} />
                            සතියපුරා නැවත එනවා
                          </span>
                          {block.reminderMin !== null ? (
                            <span className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-muted">
                              <BellRing size={12} />
                              {block.reminderMin === 0
                                ? "ආරම්භයේදී මතක් වේ"
                                : `ආරම්භයට මිනිත්තු ${block.reminderMin}කට පෙර`}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            className={`btn btn-sm ${done ? "btn-primary" : "btn-ghost"}`}
                            onClick={() => handleLog(block, done ? null : "done")}
                            aria-pressed={done}
                          >
                            <CheckCircle2 size={15} />
                            {done ? "නිමයි" : "නිම කළා"}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${skipped ? "btn-accent" : "btn-ghost"}`}
                            onClick={() => handleLog(block, skipped ? null : "skipped")}
                            aria-pressed={skipped}
                          >
                            <SkipForward size={15} />
                            {skipped ? "මඟ හැරියා" : "අදට මඟ හරින්න"}
                          </button>
                          <button
                            type="button"
                            className="icon-btn ml-auto h-8 w-8"
                            onClick={() => openEdit(block)}
                            aria-label={`${block.title} සංස්කරණය කරන්න`}
                          >
                            <Pencil size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : data.blocks.length === 0 ? (
            <div className="rounded-[22px] border border-dashed border-line bg-surface-2/60 px-4 py-8 text-center sm:px-6">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-brand-soft text-brand">
                <Repeat2 size={27} />
              </div>
              <h3 className="font-display text-[1.12rem] font-extrabold text-ink">ඔයාගේ දිනචරියාව මෙතනින් පටන් ගන්න</h3>
              <p className="mx-auto mt-2 max-w-[28rem] text-[0.85rem] leading-relaxed text-muted">
                දවසේ වැදගත් කාලයන් පොඩි කොටස් විදියට සැලසුම් කරන්න. එක පාරක් හදලා දැම්මම, ඒවා සතියපුරාම නැවත නැවත ඔයාට මතක් කරගෙන යනවා.
              </p>
              <div className="mx-auto mt-5 grid max-w-[34rem] gap-2.5 sm:grid-cols-2">
                {SCHEDULE_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleApplyTemplate(t)}
                    className="group rounded-2xl border border-line bg-surface p-3.5 text-left transition hover:border-brand/50 hover:shadow-[0_16px_30px_-24px_rgba(20,78,63,0.5)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="text-[1.35rem] leading-none">{t.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-[0.86rem] font-extrabold text-ink group-hover:text-brand">{t.name}</div>
                        <div className="mt-0.5 text-[0.74rem] leading-relaxed text-muted">{t.description}</div>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {t.blocks.map((b) => (
                        <span key={b.title} className="rounded-lg bg-surface-2 px-1.5 py-0.5 font-sans text-[0.64rem] font-bold text-muted">
                          {b.startTime}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
              <div className="my-4 flex items-center gap-3 px-4 text-[0.72rem] font-semibold text-muted">
                <span className="h-px flex-1 bg-line" />
                නැත්නම් ඔයාටම හදන්න
                <span className="h-px flex-1 bg-line" />
              </div>
              <button type="button" className="btn btn-primary" onClick={openAdd}>
                <Plus size={17} />
                අතින් කොටසක් එකතු කරන්න
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-[22px] border border-dashed border-line bg-surface-2/50 px-4 py-10 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-muted ring-1 ring-line">
                <CalendarOff size={24} />
              </div>
              <h3 className="font-display text-[1rem] font-extrabold text-ink">මේ දිනයට Routine කොටස් නෑ</h3>
              <p className="mt-1.5 max-w-[24rem] text-[0.83rem] leading-relaxed text-muted">
                {WEEKDAY_LONG[selectedWeekday]}ට තවම කොටස් සැලසුම් කරලා නෑ. මේ දිනයට කොටසක් එකතු කරන්න, නැත්නම් වෙනත් දිනයක් තෝරන්න.
              </p>
              <button type="button" className="btn btn-soft btn-sm mt-4" onClick={openAdd}>
                <Plus size={15} />
                {WEEKDAY_LONG[selectedWeekday]}ට කොටසක් එකතු කරන්න
              </button>
            </div>
          )}
        </section>

        {/* Right rail */}
        <aside className="space-y-4 self-start xl:col-span-4">
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="eyebrow mb-0.5">Routine ප්‍රගතිය</div>
                <h3 className="font-display text-[1rem] font-extrabold text-ink">
                  {isToday ? "අදේ Routine" : "තෝරාගත් දිනය"}
                </h3>
              </div>
              <ProgressRing value={progress} size={72} stroke={7}>
                <div className="text-center leading-none">
                  <div className="font-sans text-[0.95rem] font-extrabold text-ink">{progress}%</div>
                </div>
              </ProgressRing>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-brand-soft px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-brand">{logs.done}</div>
                <div className="mt-1 text-[0.66rem] font-bold text-brand/80">නිමයි</div>
              </div>
              <div className="rounded-xl bg-surface-2 px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-ink">{remaining}</div>
                <div className="mt-1 text-[0.66rem] font-bold text-muted">ඉතිරියි</div>
              </div>
              <div className="rounded-xl bg-accent-soft px-2 py-2.5 text-center">
                <div className="font-sans text-[1.05rem] font-extrabold leading-none text-[var(--accent-strong)]">{logs.skipped}</div>
                <div className="mt-1 text-[0.66rem] font-bold text-[var(--accent-strong)]">මඟ හැරියා</div>
              </div>
            </div>
            <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2.5 text-[0.77rem] leading-relaxed text-muted">
              {selectedBlocks.length === 0
                ? "කොටස් එකතු කළාම මෙතන ඔයාගේ Daily Flow පෙන්වයි."
                : logs.done === selectedBlocks.length
                  ? "හැම කොටසක්ම නිමයි! දවස ඔයාගේ අතේ — ලස්සනට ගෙනිච්චා. 🌟"
                  : progress >= 50
                    ? "අඩකට වඩා නිමයි. දැන් තියෙන Flow එකෙන් ඉතුරු ටිකත් කරමු!"
                    : "තාම පටන් ගන්න පුළුවන්. එක කොටසකින් Flow එක හැදෙනවා."}
            </p>
            {nextToday ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
                <div className={`cat-${nextToday.block.category} cat-soft cat-text mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl`}>
                  <Clock3 size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[0.68rem] font-extrabold uppercase tracking-wide text-muted">
                    {nextToday.kind === "current" ? "දැන් ක්‍රියාත්මකයි" : "ඊළඟට"}
                  </div>
                  <div className="truncate text-[0.82rem] font-bold text-ink">{nextToday.block.title}</div>
                  <div className="text-[0.72rem] font-semibold text-muted">
                    {nextToday.block.startTime} – {nextToday.block.endTime} ·{" "}
                    {formatCountdown((nextToday.kind === "current" ? nextToday.end : nextToday.start).getTime() - now.getTime())}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-[1rem] font-extrabold text-ink">සතියේ Routine</h3>
              <span className="pill bg-brand-soft text-brand">
                <Repeat2 size={12} />
                Loop
              </span>
            </div>
            <div className="space-y-1">
              {weekKeys.map((key) => {
                const d = fromDateKey(key);
                const list = weekBlocks.get(key) ?? [];
                const active = key === selectedDate;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                      active ? "bg-brand-soft" : "hover:bg-surface-2"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[0.7rem] font-extrabold ${
                        active ? "bg-brand text-white" : key === today ? "bg-accent-soft text-[var(--accent-strong)]" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {WEEKDAY_SHORT[d.getDay()]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.8rem] font-bold text-ink">
                        {WEEKDAY_LONG[d.getDay()]}
                        {key === today ? <span className="ml-1.5 text-[0.68rem] font-bold text-brand">· අද</span> : null}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1">
                        {list.length > 0 ? (
                          list.map((b) => (
                            <span key={b.id} className={`cat-${b.category} cat-soft cat-text rounded-md px-1.5 py-px text-[0.64rem] font-sans font-bold`}>
                              {b.startTime}
                            </span>
                          ))
                        ) : (
                          <span className="text-[0.7rem] text-muted">කොටස් නෑ</span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-[0.75rem] leading-relaxed text-muted">
              <Repeat2 size={14} className="mt-0.5 shrink-0 text-brand" />
              එකම දිනචරියාව සතියෙන් සතියට නැවත නැවතත් ක්‍රියාත්මක වේ. වේලාවක් වෙනස් කරන්න එම කොටසේ පැන්සල අයිකනය ඔබන්න.
            </p>
          </section>
        </aside>
      </div>

      <ScheduleBlockModal
        open={blockModal.open}
        onClose={() => setBlockModal({ open: false, block: null })}
        block={blockModal.block}
        defaultDateKey={selectedDate}
      />

      <Modal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        eyebrow="ඉක්මන් ආරම්භයක්"
        title="Template එකක් තෝරන්න"
        size="md"
      >
        <p className="mb-4 text-[0.85rem] leading-relaxed text-muted">
          Template එකක් එකතු කළාම එහි කොටස් Routine එකට එකතු වේ. පසුව ඕනෑම කොටසක වේලාව, දින හෝ නම වෙනස් කරගන්න පුළුවන්.
        </p>
        <div className="space-y-3">
          {SCHEDULE_TEMPLATES.map((t) => (
            <div key={t.id} className="rounded-2xl border border-line bg-surface-2 p-4">
              <div className="flex items-start gap-3">
                <span className="text-[1.5rem] leading-none">{t.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[0.95rem] font-extrabold text-ink">{t.name}</div>
                  <div className="mt-0.5 text-[0.8rem] leading-relaxed text-muted">{t.description}</div>
                  <div className="mt-2.5 space-y-1">
                    {t.blocks.map((b) => (
                      <div key={b.title} className="flex items-center justify-between gap-2 text-[0.76rem]">
                        <span className="truncate font-semibold text-ink">{b.title}</span>
                        <span className="shrink-0 font-sans font-bold text-muted">
                          {b.startTime}–{b.endTime}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn btn-primary btn-sm mt-3.5" onClick={() => handleApplyTemplate(t)}>
                    <Plus size={15} />
                    මේ Template එක එකතු කරන්න
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
