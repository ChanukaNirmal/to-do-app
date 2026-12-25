"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, Flag, Quote, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import type { CategoryId, Goal } from "@/lib/types";
import { addDaysKey, todayKey } from "@/lib/dates";

interface GoalModalProps {
  open: boolean;
  onClose: () => void;
  goal?: Goal | null;
}

const COLOR_OPTIONS: { id: CategoryId; label: string; className: string }[] = [
  { id: "personal", label: "මරකත", className: "cat-personal" },
  { id: "work", label: "නීල", className: "cat-work" },
  { id: "study", label: "දම්", className: "cat-study" },
  { id: "health", label: "රෝස", className: "cat-health" },
  { id: "other", label: "තැඹිලි", className: "cat-other" },
];

export function GoalModal({ open, onClose, goal = null }: GoalModalProps) {
  const { addGoal, updateGoal, deleteGoal } = useStore();
  const { toast } = useToast();
  const today = todayKey();

  const [title, setTitle] = useState("");
  const [motivation, setMotivation] = useState("");
  const [targetDate, setTargetDate] = useState(addDaysKey(today, 30));
  const [category, setCategory] = useState<CategoryId>("personal");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (goal) {
      setTitle(goal.title);
      setMotivation(goal.motivation);
      setTargetDate(goal.targetDate);
      setCategory(goal.category);
    } else {
      setTitle("");
      setMotivation("");
      setTargetDate(addDaysKey(today, 30));
      setCategory("personal");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Goal එකේ නම ලියන්න.");
      return;
    }
    if (!targetDate) {
      setError("Goal එකට අවසන් වන දිනයක් තෝරන්න.");
      return;
    }
    const keepingOriginalPast = Boolean(goal) && targetDate === goal!.targetDate;
    if (targetDate < today && !keepingOriginalPast) {
      setError("අද හෝ ඉදිරි දිනයක් තෝරන්න.");
      return;
    }
    if (goal) {
      updateGoal(goal.id, { title: cleanTitle, motivation: motivation.trim(), targetDate, category });
      toast("Goal එක යාවත්කාලීන කළා ✅", { kind: "success" });
    } else {
      addGoal({ title: cleanTitle, motivation: motivation.trim(), targetDate, category });
      toast("අලුත් Goal එකක්! පියවරෙන් පියවර යමු 🎯", { kind: "success" });
    }
    onClose();
  }

  const presets = [
    { label: "සතියකින්", days: 7 },
    { label: "මාසයකින්", days: 30 },
    { label: "මාස 3කින්", days: 90 },
  ];

  const deleting = confirmDelete && goal;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={goal ? "Goal එක වෙනස් කරන්න" : "අලුත් Goal එකක්"}
      title={goal ? "Goal එකේ විස්තර" : "මොකක්ද ඔයා ජයගන්න හිතන් ඉන්නේ?"}
      size="md"
      footer={
        deleting ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.83rem] font-semibold leading-relaxed text-ink">
              Goal එක මකන්නද? සම්බන්ධ වැඩ ඉවත් නොවේ — ඒවා සාමාන්‍ය වැඩ ලෙස ඉතුරු වේ.
            </p>
            <div className="flex shrink-0 gap-2">
              <button type="button" className="btn btn-ghost btn-sm flex-1 sm:flex-none" onClick={() => setConfirmDelete(false)}>
                අත්හරින්න
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm flex-1 sm:flex-none"
                onClick={() => {
                  if (!goal) return;
                  deleteGoal(goal.id);
                  toast("Goal එක මකා දැමුවා", { kind: "info" });
                  onClose();
                }}
              >
                ඔව්, මකන්න
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {goal ? (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm px-3"
                onClick={() => setConfirmDelete(true)}
                aria-label="Goal එක මකන්න"
              >
                <Trash2 size={15} />
                මකන්න
              </button>
            ) : null}
            <div className="flex-1" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              අවලංගු
            </button>
            <button type="submit" form="goal-form" className="btn btn-primary">
              {goal ? "වෙනස්කම් සුරකින්න" : "Goal එක හදන්න"}
            </button>
          </div>
        )
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="space-y-5 pt-1" noValidate>
        <div>
          <label htmlFor="goal-title" className="field-label">
            Goal
          </label>
          <input
            id="goal-title"
            type="text"
            className="input py-3 text-[1rem] font-semibold"
            placeholder="උදා: ඉංග්‍රීසියෙන් සාකච්ඡා කරන්න ඉගෙන ගන්න"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            maxLength={160}
            autoComplete="off"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="goal-motivation" className="field-label flex items-center gap-1.5">
            <Quote size={14} className="text-muted" />
            ඇයි මේක ඔයාට වැදගත්? <span className="font-medium text-muted">(අමතර)</span>
          </label>
          <textarea
            id="goal-motivation"
            className="textarea"
            rows={2}
            placeholder="අමාරු වෙලාවට මතක් කරගන්න ඔයාගේ හේතුව…"
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            maxLength={500}
          />
          <p className="field-hint">මේක Goal එකේ කාඩ්පතේ පෙන්වයි — අමාරු දවස්වල ඔයාට ශක්තියක් වේවි.</p>
        </div>

        <div>
          <label htmlFor="goal-date" className="field-label flex items-center gap-1.5">
            <CalendarDays size={14} className="text-muted" />
            Goal එකට අවසන් විය යුතු දිනය
          </label>
          <input
            id="goal-date"
            type="date"
            className="input"
            min={goal && goal.targetDate < today ? undefined : today}
            value={targetDate}
            onChange={(e) => {
              setTargetDate(e.target.value);
              if (error) setError(null);
            }}
            required
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {presets.map((p) => {
              const date = addDaysKey(today, p.days);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setTargetDate(date)}
                  className={`rounded-full border px-3 py-1 text-[0.74rem] font-bold transition ${
                    targetDate === date
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-surface-2 text-muted hover:border-brand/40 hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="field-label flex items-center gap-1.5">
            <Flag size={14} className="text-muted" />
            Goal එකේ වර්ණය
          </span>
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`${c.className} inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition ${
                    active
                      ? "cat-border cat-soft cat-text shadow-[inset_0_0_0_1px_var(--cat)]"
                      : "border-line bg-surface-2 text-muted hover:text-ink"
                  }`}
                  aria-pressed={active}
                >
                  <span className={`h-3 w-3 rounded-full cat-bg ${active ? "ring-2 ring-white/70" : ""}`} />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-[0.82rem] font-semibold text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
