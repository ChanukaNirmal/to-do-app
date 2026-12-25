"use client";

import React, { useEffect, useMemo, useRef } from "react";
import {
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Flame,
  Moon,
  Repeat2,
  SkipForward,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { CategoryIcon } from "@/components/ui/CategoryChip";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { getDayActivity, getInsights } from "@/lib/stats";
import { formatDayHeading, formatTime, todayKey } from "@/lib/dates";
import { summaryMessage, summaryTitle } from "@/lib/quotes";
import { celebrate } from "@/lib/celebrate";
import { copyText } from "@/lib/clipboard";

export function DaySummaryModal({
  open,
  onClose,
  nowMs,
}: {
  open: boolean;
  onClose: () => void;
  nowMs: number;
}) {
  const { data } = useStore();
  const { toast } = useToast();
  const now = new Date(nowMs);
  const today = todayKey(now);
  const activity = useMemo(() => getDayActivity(data, today), [data, today]);
  const insights = useMemo(() => getInsights(data, now), [data, now]);

  const done = activity.doneCount;
  const target = activity.target;
  const pending = activity.pendingTasks.length;
  const hitTarget = done >= target;
  const title = summaryTitle(done, target, pending);
  const message = summaryMessage(done, target, insights.currentStreak, pending);
  const dateLabel = formatDayHeading(today, true);

  const celebratedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      celebratedRef.current = false;
      return;
    }
    if (hitTarget && !celebratedRef.current) {
      celebratedRef.current = true;
      void celebrate("target");
    }
  }, [open, hitTarget]);

  async function handleCopy() {
    const lines: string[] = [
      `DailyWin · දවසේ සාරාංශය`,
      dateLabel,
      "",
      title,
      message,
      "",
      `✅ නිම කළ වැඩ: ${done} / ${target}`,
      ...activity.completedTasks.map(
        (t) => `   • ${t.title}${t.completedAt ? ` (${formatTime(t.completedAt)})` : ""}`,
      ),
      "",
    ];
    if (activity.completedBlocks.length > 0 || activity.skippedBlocks.length > 0) {
      lines.push(`🔁 Routine: නිම ${activity.routineDoneCount}/${activity.routineTotal}`);
      for (const b of activity.completedBlocks) {
        lines.push(`   • ${b.title} (${b.startTime} – ${b.endTime})`);
      }
      for (const b of activity.skippedBlocks) {
        lines.push(`   • ${b.title} — මඟ හැරියා`);
      }
      lines.push("");
    }
    if (pending > 0) {
      lines.push(`⏳ හෙටට ඉතිරි වැඩ: ${pending}`);
      for (const t of activity.pendingTasks.slice(0, 8)) {
        lines.push(`   • ${t.title}`);
      }
      lines.push("");
    }
    lines.push(`🔥 අඛණ්ඩතාවය: දින ${insights.currentStreak}ක්`);
    const ok = await copyText(lines.join("\n"));
    if (ok) toast("දවසේ සාරාංශය copy කළා ✅", { kind: "success" });
    else toast("Copy කරගන්න බැරි වුණා.", { kind: "info" });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={`දවසේ අවසානය · ${dateLabel}`}
      title="අදේ සාරාංශය"
      size="lg"
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            වසන්න
          </button>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-soft flex-1 sm:flex-none" onClick={() => void handleCopy()}>
              <Copy size={15} />
              සාරාංශය copy කරන්න
            </button>
            <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={onClose}>
              <Sparkles size={15} />
              හෙට හමුවෙමු!
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        <section className="hero-card p-5">
          <div className="flex items-center gap-4">
            <ProgressRing
              value={activity.progressPercent}
              size={88}
              stroke={9}
              color="#FFB45E"
              trackColor="rgba(255,255,255,0.18)"
            >
              <div className="text-center leading-none text-white">
                <div className="font-sans text-[1.25rem] font-extrabold tracking-tight">
                  {activity.progressPercent}%
                </div>
                <div className="mt-0.5 text-[0.56rem] font-bold text-white/70">Target එකෙන්</div>
              </div>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[0.68rem] font-bold text-white/85">
                {hitTarget ? (
                  <>
                    <Sparkles size={12} className="text-[#FFC98A]" />
                    Target එක සම්පූර්ණයි
                  </>
                ) : (
                  <>
                    <Moon size={12} className="text-[#FFC98A]" />
                    දවස නිම වෙනවා
                  </>
                )}
              </div>
              <h3 className="font-display text-[1.12rem] font-extrabold leading-snug text-white sm:text-[1.22rem]">
                {title}
              </h3>
              <p className="mt-1.5 text-[0.8rem] leading-relaxed text-white/82">{message}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              { label: "වැඩ", value: `${done}/${target}`, icon: CheckCircle2 },
              {
                label: "Routine",
                value: `${activity.routineDoneCount}/${activity.routineTotal}`,
                icon: Repeat2,
              },
              { label: "ඉතිරි", value: String(pending), icon: Clock3 },
              { label: "Streak", value: `${insights.currentStreak}ද`, icon: Flame },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="rounded-xl bg-white/10 px-2 py-2 text-center backdrop-blur-sm">
                  <Icon size={13} className="mx-auto text-[#FFC98A]" />
                  <div className="mt-0.5 font-sans text-[0.96rem] font-extrabold leading-tight text-white">
                    {s.value}
                  </div>
                  <div className="text-[0.62rem] font-bold text-white/65">{s.label}</div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <section className="rounded-[20px] border border-line bg-surface-2/70 p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
              <h4 className="flex items-center gap-1.5 text-[0.84rem] font-extrabold text-ink">
                <CheckCircle2 size={16} className="text-brand" />
                නිම කළ වැඩ
              </h4>
              <span className="pill bg-brand-soft text-brand">{activity.completedTasks.length}</span>
            </div>
            {activity.completedTasks.length > 0 ? (
              <ul className="space-y-1.5">
                {activity.completedTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-start gap-2 rounded-xl bg-surface px-2.5 py-2 ring-1 ring-line"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                      <Check size={11} strokeWidth={3.4} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[0.82rem] font-bold leading-snug text-ink">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-[0.68rem] font-semibold text-muted">
                        {task.completedAt ? `${formatTime(task.completedAt)} ට නිම කළා` : "නිම කළා"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[0.78rem] leading-relaxed text-muted">
                අද තවම වැඩ නිම කරලා නෑ. පොඩි එකකින් හරි පටන් ගන්න — හෙට ලේසි වේවි.
              </p>
            )}
          </section>

          <div className="space-y-3.5">
            <section className="rounded-[20px] border border-line bg-surface-2/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                <h4 className="flex items-center gap-1.5 text-[0.84rem] font-extrabold text-ink">
                  <Repeat2 size={16} className="text-brand" />
                  නිම කළ Routine කොටස්
                </h4>
                <span className="pill bg-brand-soft text-brand">
                  {activity.routineDoneCount}/{activity.routineTotal}
                </span>
              </div>
              {activity.completedBlocks.length > 0 ? (
                <ul className="space-y-1.5">
                  {activity.completedBlocks.map((block) => (
                    <li
                      key={block.id}
                      className={`cat-${block.category} flex items-center gap-2 rounded-xl bg-surface px-2.5 py-2 ring-1 ring-line`}
                    >
                      <span className="cat-soft cat-text flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                        <CategoryIcon category={block.category} size={13} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.8rem] font-bold text-ink">{block.title}</p>
                        <p className="text-[0.67rem] font-semibold text-muted">
                          {block.startTime} – {block.endTime}
                        </p>
                      </div>
                      <CheckCircle2 size={15} className="shrink-0 text-brand" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-[0.77rem] leading-relaxed text-muted">
                  {activity.routineTotal === 0
                    ? "අදට Routine කොටස් සැලසුම් කරලා නෑ."
                    : "අද Routine කොටස් තවම නිම කරලා නෑ."}
                </p>
              )}
              {activity.skippedBlocks.length > 0 ? (
                <p className="mt-2 flex items-center gap-1.5 px-0.5 text-[0.72rem] font-semibold text-muted">
                  <SkipForward size={13} />
                  මඟ හැරි කොටස් {activity.skippedBlocks.length}ක් — හෙට අලුතින් පටන් ගන්න පුළුවන්.
                </p>
              ) : null}
            </section>

            <section className="rounded-[20px] border border-line bg-surface-2/70 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
                <h4 className="flex items-center gap-1.5 text-[0.84rem] font-extrabold text-ink">
                  <Clock3 size={16} className="text-[var(--accent-strong)]" />
                  හෙටට / ඊට පස්සේ ඉතිරි
                </h4>
                <span className="pill bg-accent-soft text-[var(--accent-strong)]">{pending}</span>
              </div>
              {activity.pendingTasks.length > 0 ? (
                <>
                  <ul className="space-y-1">
                    {activity.pendingTasks.slice(0, 5).map((task) => (
                      <li key={task.id} className="flex items-start gap-2 text-[0.79rem] leading-snug">
                        <span className="mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" />
                        <span className="min-w-0 flex-1 break-words font-semibold text-ink">
                          {task.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {activity.pendingTasks.length > 5 ? (
                    <p className="mt-1.5 px-0.5 text-[0.72rem] font-semibold text-muted">
                      තව වැඩ {activity.pendingTasks.length - 5}ක් ලැයිස්තුවේ ඇත.
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm mt-2.5 w-full"
                    onClick={() => {
                      onClose();
                      window.dispatchEvent(new CustomEvent("dailywin-show-all-tasks"));
                    }}
                  >
                    <Target size={14} />
                    සියලු වැඩ බලන්න
                  </button>
                </>
              ) : (
                <p className="flex items-center gap-1.5 rounded-xl bg-brand-soft px-3 py-2.5 text-[0.78rem] font-bold text-brand">
                  <CheckCircle2 size={15} />
                  ඉතිරි වැඩ නෑ — හෙට නැවුම් ආරම්භයක්!
                </p>
              )}
            </section>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl bg-accent-soft px-3.5 py-3">
          <Sparkles size={16} className="mt-0.5 shrink-0 text-[var(--accent-strong)]" />
          <p className="text-[0.8rem] leading-relaxed text-ink">
            <strong className="font-extrabold">දවස සමාලෝචනය කරන්න.</strong> අද ලැබුණු පොඩි ජයග්‍රහණ අගය කරන්න, හෙට කළ යුතු දේ ටිකක් තෝරන්න. ඊළඟ දවස තව ලස්සන වේවි.
          </p>
        </div>
      </div>
    </Modal>
  );
}
