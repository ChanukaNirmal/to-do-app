"use client";

import React, { useMemo, useState } from "react";
import { CalendarPlus, Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { addDaysKey, formatDayHeading, todayKey } from "@/lib/dates";

interface TomorrowPlanModalProps {
  open: boolean;
  onClose: () => void;
  nowMs: number;
}

export function TomorrowPlanModal({ open, onClose, nowMs }: TomorrowPlanModalProps) {
  const { data, addTask, deleteTask } = useStore();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [added, setAdded] = useState<string[]>([]);

  const today = todayKey(new Date(nowMs));
  const tomorrow = addDaysKey(today, 1);
  const planned = useMemo(
    () => data.tasks.filter((t) => !t.completed && t.dueDate === tomorrow),
    [data.tasks, tomorrow],
  );

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const task = addTask({
      title: clean,
      deadlineType: "custom",
      dueDate: tomorrow,
      dueTime: null,
      reminderOffset: 0,
      category: "personal",
      goalId: null,
    });
    setAdded((prev) => [task.id, ...prev]);
    setTitle("");
    toast("හෙට සඳහා වැඩ එකතු කළා ✨", { kind: "success" });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="හෙට දවස සැලසුම් කරන්න"
      title={`හෙට කරන්න ඉන්න වැඩ ටික`}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.78rem] font-semibold text-muted">
            හෙට සඳහා {planned.length}ක් සැලසුම් කරලා තියෙනවා
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            <Check size={16} />
            සූදානම්
          </button>
        </div>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="flex items-center gap-3 rounded-2xl border border-brand/20 bg-brand-soft px-4 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <CalendarPlus size={19} />
          </span>
          <div className="min-w-0">
            <div className="text-[0.92rem] font-extrabold text-brand">
              {formatDayHeading(tomorrow, true)}
            </div>
            <p className="mt-0.5 text-[0.78rem] leading-relaxed text-ink/80">
              රෑ ඉඳන් හෙට කරන්න ඕනේ දේවල් ලියලා තියන්න. හෙට උදෑසන ඒවා ඔයාගේ &ldquo;අද&rdquo; ලැයිස්තුවේ පෙන්නනවා.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="card-flat flex items-center gap-2 p-2 pl-4">
          <Plus size={18} className="shrink-0 text-brand" aria-hidden="true" />
          <input
            id="tomorrow-task-input"
            type="text"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.92rem] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-muted/75"
            placeholder="හෙට කරන්න ඕනේ මොකක්ද? ලියලා Enter ඔබන්න…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            autoFocus
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={!title.trim()}>
            එකතු කරන්න
          </button>
        </form>

        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[0.78rem] font-extrabold text-ink">හෙට ලැයිස්තුව</span>
            <span className="pill bg-surface-2 text-muted">{planned.length}ක්</span>
          </div>
          {planned.length > 0 ? (
            <ul className="space-y-1.5">
              {planned.map((task) => (
                <li
                  key={task.id}
                  className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 transition ${
                    added.includes(task.id)
                      ? "border-brand/30 bg-brand-soft/60 animate-enter"
                      : "border-line bg-surface-2/60"
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-brand">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1 break-words text-[0.88rem] font-bold text-ink">
                    {task.title}
                  </span>
                  <button
                    type="button"
                    className="icon-btn h-8 w-8 text-muted hover:text-danger"
                    aria-label={`${task.title} ඉවත් කරන්න`}
                    onClick={() => {
                      deleteTask(task.id);
                      setAdded((prev) => prev.filter((id) => id !== task.id));
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-line px-4 py-7 text-center">
              <Sparkles size={20} className="mx-auto mb-2 text-accent" />
              <p className="text-[0.82rem] font-semibold text-muted">
                තවම හෙට වැඩ එකතු කරලා නෑ. උඩින් පළවෙනි වැඩේ ලියන්න!
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
