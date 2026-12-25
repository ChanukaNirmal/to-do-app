"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Clock3,
  FileText,
  Pencil,
  Repeat2,
  Target,
} from "lucide-react";
import type { Task } from "@/lib/types";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { CategoryChip } from "@/components/ui/CategoryChip";
import { getDeadlineInfo } from "@/lib/stats";
import { formatTime } from "@/lib/dates";
import { pickEncouragement } from "@/lib/quotes";
import { celebrate } from "@/lib/celebrate";

interface TaskItemProps {
  task: Task;
  onEdit: (task: Task) => void;
  dense?: boolean;
  showGoal?: boolean;
}

export function TaskItem({ task, onEdit, dense = false, showGoal = true }: TaskItemProps) {
  const { data, toggleTask } = useStore();
  const { toast } = useToast();
  const [pulse, setPulse] = useState(false);
  const deadline = useMemo(() => getDeadlineInfo(task, new Date()), [task]);
  const goal = showGoal && task.goalId ? data.goals.find((g) => g.id === task.goalId) : null;

  function handleToggle() {
    const res = toggleTask(task.id);
    if (!res) return;
    if (res.completed) {
      setPulse(true);
      window.setTimeout(() => setPulse(false), 320);
      if (res.justHitTarget) {
        void celebrate("target");
        const streakText =
          res.streak > 1
            ? ` දින ${res.streak}ක් අඛණ්ඩව Target එක සම්පූර්ණ කරනවා! 🔥`
            : " Today Missions සම්පූර්ණයි! 🎉";
        toast(`නියමයි! ${streakText}`, { kind: "celebrate", duration: 6000 });
      } else {
        if (res.activity.doneCount === 1) void celebrate("small");
        toast(pickEncouragement(res.activity.doneCount * 3 + task.title.length), { kind: "success" });
      }
    } else {
      toast("වැඩේ නැවත කරන්න ලැයිස්තුවට දැම්මා.", { kind: "info" });
    }
  }

  const toneClass =
    deadline.tone === "overdue"
      ? "text-danger"
      : deadline.tone === "soon"
        ? "text-[var(--accent-strong)]"
        : "text-muted";

  return (
    <div
      className={`group flex items-start gap-3 rounded-2xl transition-colors hover:bg-surface-2 ${
        dense ? "px-1.5 py-2" : "px-2.5 py-2.5 sm:px-3"
      } ${task.completed ? "opacity-90" : ""}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={task.completed ? `${task.title} — නැවත කරන්න` : `${task.title} — නිම කළා ලෙස සලකුණු කරන්න`}
        onClick={handleToggle}
        className={`mt-0.5 flex h-[1.45rem] w-[1.45rem] shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
          task.completed
            ? "border-brand bg-brand text-white shadow-[0_6px_12px_-6px_var(--brand)]"
            : "border-line-strong bg-surface text-transparent hover:border-brand hover:bg-brand-soft"
        } ${pulse ? "animate-pop" : ""}`}
      >
        <Check size={14} strokeWidth={3.2} />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p
            className={`min-w-0 break-words text-[0.95rem] font-bold leading-[1.55] text-ink ${
              task.completed ? "strike-done" : ""
            }`}
          >
            {task.title}
          </p>
          {task.notes ? (
            <span className="text-muted" title={task.notes}>
              <FileText size={13} aria-hidden="true" />
            </span>
          ) : null}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <CategoryChip category={task.category} short className="px-2 py-0.5 text-[0.73rem]" />
          {task.completed && task.completedAt ? (
            <span className="inline-flex items-center gap-1 text-[0.73rem] font-semibold text-brand">
              <Check size={12} strokeWidth={2.8} />
              {formatTime(task.completedAt)}ට නිම කළා
            </span>
          ) : (
            <>
              <span
                className={`pill bg-surface-2 px-2 py-0.5 text-[0.73rem] ${
                  deadline.tone === "overdue"
                    ? "bg-danger-soft text-danger"
                    : "border border-line text-muted"
                }`}
              >
                {deadline.typeLabel}
              </span>
              <span className={`inline-flex items-center gap-1 text-[0.73rem] font-semibold ${toneClass}`}>
                <Clock3 size={12} strokeWidth={2.3} aria-hidden="true" />
                {deadline.timeLabel}
              </span>
            </>
          )}
          {task.carriedFrom && !task.completed ? (
            <span className="pill bg-accent-soft px-2 py-0.5 text-[0.73rem] text-[var(--accent-strong)]">
              <Repeat2 size={11} className="mr-1 inline" aria-hidden="true" />
              පෙර දිනයේ සිට
            </span>
          ) : null}
          {goal ? (
            <span className="inline-flex max-w-[12rem] items-center gap-1 truncate text-[0.72rem] font-semibold text-muted">
              <Target size={12} className="shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate">{goal.title}</span>
            </span>
          ) : null}
        </div>

        {task.notes && dense ? (
          <p className="mt-1.5 line-clamp-2 text-[0.78rem] leading-relaxed text-muted">{task.notes}</p>
        ) : null}
      </div>

      <button
        type="button"
        className={`icon-btn -mr-1 -mt-1 h-8 w-8 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${
          dense ? "hidden" : ""
        }`}
        onClick={() => onEdit(task)}
        aria-label={`${task.title} සංස්කරණය කරන්න`}
      >
        <Pencil size={15} />
      </button>
    </div>
  );
}
