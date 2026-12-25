"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trophy,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { TaskItem } from "@/components/tasks/TaskItem";
import { GoalModal } from "@/components/goals/GoalModal";
import { getGoalProgress, type GoalProgress } from "@/lib/stats";
import type { Goal, Task, TaskInput } from "@/lib/types";
import { todayKey } from "@/lib/dates";

interface GoalsViewProps {
  nowMs: number;
  onOpenTaskModal: (opts?: { task?: Task; defaults?: Partial<TaskInput> }) => void;
}

export function GoalsView({ nowMs, onOpenTaskModal }: GoalsViewProps) {
  const { data } = useStore();
  const now = new Date(nowMs);
  const today = todayKey(now);
  const [goalModal, setGoalModal] = useState<{ open: boolean; goal: Goal | null }>({
    open: false,
    goal: null,
  });

  const goalRows = useMemo(() => {
    return data.goals
      .map((goal) => ({ goal, progress: getGoalProgress(goal, data, now) }))
      .sort((a, b) => {
        if (a.progress.complete !== b.progress.complete) return a.progress.complete ? 1 : -1;
        return a.goal.targetDate.localeCompare(b.goal.targetDate);
      });
  }, [data, now]);

  const activeRows = goalRows.filter((r) => !r.progress.complete);
  const completedRows = goalRows.filter((r) => r.progress.complete);
  const avgProgress =
    goalRows.length > 0
      ? Math.round(goalRows.reduce((sum, r) => sum + r.progress.percent, 0) / goalRows.length)
      : 0;

  return (
    <div className="stagger space-y-6 sm:space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="eyebrow mb-1.5 flex items-center gap-1.5">
            <Target size={13} />
            Goals · පියවරෙන් පියවර
          </div>
          <h1 className="font-display text-[1.65rem] font-extrabold leading-tight tracking-[-0.015em] text-ink sm:text-[2rem]">
            Goals
          </h1>
          <p className="mt-1.5 max-w-[40rem] text-[0.88rem] leading-relaxed text-muted">
            ලොකු Goal එකක් පොඩි වැඩවලට කඩලා, එකින් එක නිම කරන්න. Goal එකට තව කොච්චර දුරද කියලා මෙතනින් බලාගන්න — හැම පියවරක්ම වැදගත්.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm self-start sm:self-auto"
          onClick={() => setGoalModal({ open: true, goal: null })}
        >
          <Plus size={16} />
          නව Goal එකක්
        </button>
      </div>

      {goalRows.length > 0 ? (
        <>
          <section className="card grid grid-cols-3 divide-x divide-line p-1.5 sm:p-2">
            <div className="px-3 py-3 text-center sm:py-4">
              <div className="font-sans text-[1.5rem] font-extrabold leading-none text-ink">{data.goals.length}</div>
              <div className="mt-1.5 text-[0.72rem] font-bold text-muted">මුළු Goals</div>
            </div>
            <div className="px-3 py-3 text-center sm:py-4">
              <div className="font-sans text-[1.5rem] font-extrabold leading-none text-brand">{completedRows.length}</div>
              <div className="mt-1.5 text-[0.72rem] font-bold text-muted">සම්පූර්ණ වූ</div>
            </div>
            <div className="px-3 py-3 text-center sm:py-4">
              <div className="font-sans text-[1.5rem] font-extrabold leading-none text-[var(--accent-strong)]">{avgProgress}%</div>
              <div className="mt-1.5 text-[0.72rem] font-bold text-muted">සාමාන්‍ය ප්‍රගතිය</div>
            </div>
          </section>

          {activeRows.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeRows.map(({ goal, progress }) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  progress={progress}
                  today={today}
                  onEdit={() => setGoalModal({ open: true, goal })}
                  onAddStep={() =>
                    onOpenTaskModal({
                      defaults: {
                        goalId: goal.id,
                        category: goal.category,
                        deadlineType: "custom",
                        dueDate: goal.targetDate >= today ? goal.targetDate : today,
                      },
                    })
                  }
                  onEditTask={(task) => onOpenTaskModal({ task })}
                />
              ))}
            </div>
          ) : (
            <div className="card flex flex-col items-center px-5 py-8 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-[20px] bg-brand-soft text-brand">
                <Trophy size={26} />
              </div>
              <h2 className="font-display text-[1.1rem] font-extrabold text-ink">හැම Goal එකම සම්පූර්ණයි! 🏆</h2>
              <p className="mt-1.5 max-w-[26rem] text-[0.85rem] leading-relaxed text-muted">
                නියමයි! දැන් ඊළඟ ලොකු සිහිනයට පියවර තබන්න. අලුත් Goal එකක් හදලා ආරම්භ කරන්න.
              </p>
            </div>
          )}

          {completedRows.length > 0 ? (
            <div>
              <div className="mb-2.5 flex items-center gap-2">
                <Trophy size={16} className="text-accent" />
                <h2 className="font-display text-[1rem] font-extrabold text-ink">සම්පූර්ණ කළ Goals</h2>
                <span className="pill bg-brand-soft text-brand">{completedRows.length}</span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {completedRows.map(({ goal, progress }) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    progress={progress}
                    today={today}
                    onEdit={() => setGoalModal({ open: true, goal })}
                    onAddStep={() =>
                      onOpenTaskModal({
                        defaults: {
                          goalId: goal.id,
                          category: goal.category,
                          deadlineType: "custom",
                          dueDate: goal.targetDate >= today ? goal.targetDate : today,
                        },
                      })
                    }
                    onEditTask={(task) => onOpenTaskModal({ task })}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <section className="card overflow-hidden">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
            <div className="flex flex-col items-start p-6 sm:p-8">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[20px] bg-brand-soft text-brand">
                <Target size={27} />
              </div>
              <h2 className="font-display text-[1.3rem] font-extrabold leading-snug text-ink sm:text-[1.5rem]">
                ලොකු Goal එකක් හිතුවාද?
                <br />
                ඒක පොඩි පියවරවලට කඩමු.
              </h2>
              <p className="mt-3 max-w-[30rem] text-[0.9rem] leading-relaxed text-muted">
                Goal එකක් හදලා, ඒකට අවශ්‍ය වැඩ ටික පියවර විදියට එකතු කරන්න. එක පියවරක් නිම කරන හැම වතාවකම, Goal එකට තව කොච්චර දුරද කියලා ඔයාට පේනවා. පොඩි පියවර එකතු වෙලා ලොකු දිනුමක් වෙනවා.
              </p>
              <button
                type="button"
                className="btn btn-primary mt-5"
                onClick={() => setGoalModal({ open: true, goal: null })}
              >
                <Plus size={17} />
                පළවෙනි Goal එක හදන්න
              </button>
            </div>
            <div className="relative flex flex-col justify-center gap-3 border-t border-line bg-surface-2 p-6 sm:p-8 lg:border-l lg:border-t-0">
              <div className="text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-muted">උදාහරණ</div>
              {[
                { icon: "🗣️", text: "ඉංග්‍රීසියෙන් සාකච්ඡා කරන්න ඉගෙන ගන්න", sub: "දින 60 · පියවර 12" },
                { icon: "📚", text: "විභාගයට සූදානම් වෙන්න", sub: "දින 30 · පියවර 15" },
                { icon: "🏃", text: "සතියට 4 වතාවක් ව්‍යායාම කරන්න", sub: "දින 90 · පියවර 24" },
              ].map((ex) => (
                <div key={ex.text} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3">
                  <span className="text-[1.25rem]" aria-hidden="true">{ex.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[0.85rem] font-bold text-ink">{ex.text}</div>
                    <div className="mt-0.5 text-[0.72rem] font-semibold text-muted">{ex.sub}</div>
                  </div>
                  <CheckCircle2 size={17} className="shrink-0 text-line-strong" />
                </div>
              ))}
              <p className="mt-1 text-[0.76rem] leading-relaxed text-muted">
                ඔයාගේ Goal එකට ගැලපෙන විදියට වෙනස් කරගන්න — මේවා නිකම්ම උදාහරණ පමණයි.
              </p>
            </div>
          </div>
        </section>
      )}

      <GoalModal
        open={goalModal.open}
        onClose={() => setGoalModal({ open: false, goal: null })}
        goal={goalModal.goal}
      />
    </div>
  );
}

function GoalCard({
  goal,
  progress,
  today,
  onEdit,
  onAddStep,
  onEditTask,
}: {
  goal: Goal;
  progress: GoalProgress;
  today: string;
  onEdit: () => void;
  onAddStep: () => void;
  onEditTask: (task: Task) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const visiblePending = expanded ? progress.pending : progress.pending.slice(0, 3);
  const extraCount = progress.pending.length - 3;

  let deadlineLabel: string;
  let deadlineClass: string;
  if (progress.complete) {
    deadlineLabel = "සම්පූර්ණයි";
    deadlineClass = "bg-brand text-white";
  } else if (progress.overdue) {
    const days = Math.abs(progress.daysLeft);
    deadlineLabel = days === 1 ? "ඊයේ අවසන් විය" : `දින ${days}ක් ප්‍රමාදයි`;
    deadlineClass = "bg-danger-soft text-danger";
  } else if (progress.daysLeft === 0) {
    deadlineLabel = "අද අවසන් දිනය";
    deadlineClass = "bg-accent-soft text-[var(--accent-strong)]";
  } else {
    deadlineLabel = `තව දින ${progress.daysLeft}ක්`;
    deadlineClass = "bg-surface-2 text-muted";
  }

  return (
    <article className={`card relative overflow-hidden p-5 ${progress.complete ? "bg-surface-2/70" : ""}`}>
      <span className={`cat-${goal.category} absolute inset-x-0 top-0 h-1 cat-bg`} />
      <div className="flex items-start gap-3">
        <div className={`cat-${goal.category} cat-soft cat-text flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}>
          {progress.complete ? <Trophy size={21} /> : <Target size={21} />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={`break-words font-display text-[1.04rem] font-extrabold leading-snug text-ink ${progress.complete ? "opacity-80" : ""}`}>
            {goal.title}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className={`pill ${deadlineClass}`}>
              <CalendarClock size={12} />
              {deadlineLabel}
            </span>
            <span className="text-[0.72rem] font-semibold text-muted">
              අවසන් දිනය · {formatGoalDate(goal.targetDate)}
            </span>
          </div>
        </div>
        <button type="button" className="icon-btn -mr-1 -mt-1" onClick={onEdit} aria-label={`${goal.title} සංස්කරණය කරන්න`}>
          <Pencil size={15} />
        </button>
      </div>

      {goal.motivation ? (
        <p className="mt-3 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[0.81rem] font-semibold leading-relaxed text-ink">
          <span className="mr-1 text-[var(--accent-strong)]">“</span>
          {goal.motivation}
          <span className="ml-1 text-[var(--accent-strong)]">”</span>
        </p>
      ) : null}

      <div className="mt-4">
        <div className="mb-1.5 flex items-end justify-between gap-2">
          <div className="text-[0.8rem] font-bold text-ink">
            {progress.total > 0 ? (
              <>
                පියවර {progress.done}ක් / {progress.total}ක් නිමයි
              </>
            ) : (
              "තවම පියවර නැත"
            )}
          </div>
          <span className={`cat-${goal.category} cat-text font-sans text-[1.05rem] font-extrabold leading-none`}>
            {progress.percent}%
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
          <div
            className={`cat-${goal.category} cat-bg h-full rounded-full transition-[width] duration-700 ease-out`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <p className="mt-2 text-[0.79rem] leading-relaxed text-muted">
          {progress.complete
            ? "Goal එක සම්පූර්ණයි! ඔයා නියම කරලා තියෙනවා. 🎉"
            : progress.total === 0
              ? "පළවෙනි පියවර එකතු කරලා Goal එකට තව කොච්චර දුරද කියලා බලාගන්න."
              : progress.overdue
                ? `Goal එකට තව පියවර ${progress.pending.length}ක් ඉතිරියි. දවස පහුවුණත් ගමන නවත්තන්න එපා — අද එක පියවරකින් පටන් ගන්න.`
                : progress.pending.length === 0
                  ? "ඉතිරි පියවර නෑ — Goal එක ළඟයි!"
                  : `Goal එකට තව පියවර ${progress.pending.length}ක්. දවසකට එකක් හෝ දෙකක් නිම කළොත් Goal එක ළඟයි!`}
        </p>
      </div>

      {progress.pending.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-line bg-surface-2/60 p-1.5">
          <div className="px-2 pb-1 pt-1.5 text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-muted">
            ඊළඟ පියවර
          </div>
          {visiblePending.map((task) => (
            <TaskItem key={task.id} task={task} onEdit={onEditTask} dense showGoal={false} />
          ))}
          {extraCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl py-2 text-[0.76rem] font-bold text-brand transition hover:bg-brand-soft"
            >
              {expanded ? "අඩුවෙන් පෙන්වන්න" : `තව පියවර ${extraCount}ක් පෙන්වන්න`}
              <ArrowRight size={13} className={expanded ? "-rotate-90 transition" : "transition"} />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-soft btn-sm" onClick={onAddStep}>
          <Plus size={15} />
          පියවරක් එකතු කරන්න
        </button>
        {progress.complete ? (
          <span className="ml-auto inline-flex items-center gap-1.5 text-[0.76rem] font-bold text-brand">
            <CheckCircle2 size={15} />
            නිම කළා
          </span>
        ) : progress.total > 0 ? (
          <span className="ml-auto text-[0.73rem] font-semibold text-muted">
            {today === goal.targetDate ? "අද දවසයි!" : ""}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function formatGoalDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const months = ["ජන", "පෙබ", "මාර්", "අප්‍රේ", "මැයි", "ජූනි", "ජූලි", "අගෝ", "සැප්", "ඔක්", "නොවැ", "දෙසැ"];
  return `${months[(m || 1) - 1]} ${d}, ${y}`;
}
