"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CalendarRange,
  ChevronDown,
  Clock3,
  Flag,
  Repeat2,
  Sun,
  Target,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { CATEGORIES } from "@/lib/categories";
import { CategoryIcon } from "@/components/ui/CategoryChip";
import type { CategoryId, DeadlineType, Task, TaskInput } from "@/lib/types";
import {
  addDaysKey,
  combineDateTime,
  formatDateTime,
  fromDateKey,
  getWeekDayKeys,
  getWeekEnd,
  toDateKey,
  todayKey,
  WEEKDAY_SHORT,
} from "@/lib/dates";

export interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: Partial<TaskInput>;
}

const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: "0", label: "නියමිත වේලාවට" },
  { value: "-10", label: "මිනිත්තු 10කට පෙර" },
  { value: "-30", label: "මිනිත්තු 30කට පෙර" },
  { value: "-60", label: "පැයකට පෙර" },
  { value: "-1440", label: "දිනකට පෙර" },
  { value: "none", label: "මතක් නොකරන්න" },
];

export function TaskModal({ open, onClose, task = null, defaults }: TaskModalProps) {
  const { data, addTask, updateTask, deleteTask } = useStore();
  const { toast } = useToast();
  const today = todayKey();
  const weekEndKey = toDateKey(getWeekEnd(new Date()));
  const weekDays = useMemo(() => getWeekDayKeys(new Date()).filter((k) => k >= today), [today]);

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<DeadlineType>("today");
  const [customDate, setCustomDate] = useState("");
  const [weekDate, setWeekDate] = useState(weekEndKey);
  const [dueTime, setDueTime] = useState("");
  const [reminder, setReminder] = useState("0");
  const [category, setCategory] = useState<CategoryId>("personal");
  const [goalId, setGoalId] = useState("");
  const [carryOver, setCarryOver] = useState<boolean | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (task) {
      setTitle(task.title);
      setNotes(task.notes);
      setMode(task.deadlineType);
      setCustomDate(task.dueDate);
      setWeekDate(
        task.deadlineType === "week"
          ? task.dueDate >= today && task.dueDate <= weekEndKey
            ? task.dueDate
            : weekEndKey
          : weekEndKey,
      );
      setDueTime(task.dueTime ?? "");
      const offset = task.reminderOffset === null ? "none" : String(task.reminderOffset);
      setReminder(REMINDER_OPTIONS.some((o) => o.value === offset) ? offset : "0");
      setCategory(task.category);
      setGoalId(task.goalId ?? "");
      setCarryOver(task.carryOver);
      setShowMore(Boolean(task.notes || task.goalId));
    } else {
      setTitle("");
      setNotes("");
      const initialMode = defaults?.deadlineType ?? "today";
      setMode(initialMode);
      setCustomDate(
        initialMode === "custom" && defaults?.dueDate && defaults.dueDate >= today
          ? defaults.dueDate
          : addDaysKey(today, 7),
      );
      setWeekDate(weekEndKey);
      setDueTime(defaults?.dueTime ?? "");
      setReminder(
        defaults?.reminderOffset === null
          ? "none"
          : defaults?.reminderOffset !== undefined
            ? String(defaults.reminderOffset)
            : "0",
      );
      setCategory(defaults?.category ?? "personal");
      setGoalId(defaults?.goalId ?? "");
      setCarryOver(defaults?.carryOver ?? null);
      setShowMore(Boolean(defaults?.notes || defaults?.goalId));
    }
    // Only re-initialise when the modal opens or switches task.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const resolvedDate = mode === "today" ? today : mode === "week" ? weekDate : customDate;

  const reminderPreview = useMemo(() => {
    if (reminder === "none" || !resolvedDate) return null;
    try {
      const base = combineDateTime(
        resolvedDate,
        dueTime || data.settings.defaultReminderTime,
      );
      if (Number.isNaN(base.getTime())) return null;
      const at = new Date(base.getTime() + Number(reminder) * 60_000);
      return formatDateTime(at);
    } catch {
      return null;
    }
  }, [reminder, resolvedDate, dueTime, data.settings.defaultReminderTime]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("වැඩේ නම ලියන්න.");
      return;
    }
    if (mode === "week" && !weekDate) {
      setError("මේ සතියේ දිනයක් තෝරන්න.");
      return;
    }
    if (mode === "custom") {
      if (!customDate) {
        setError("විශේෂ දිනය තෝරන්න.");
        return;
      }
      const keepingOriginalOverdue =
        Boolean(task) && task!.deadlineType === "custom" && customDate === task!.dueDate;
      if (customDate < today && !keepingOriginalOverdue) {
        setError("අද හෝ ඉදිරි දිනයක් තෝරන්න.");
        return;
      }
    }
    if (dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)) {
      setError("වේලාව නිවැරදිව තෝරන්න.");
      return;
    }
    const input: TaskInput = {
      title: cleanTitle,
      notes: notes.trim(),
      deadlineType: mode,
      dueDate: resolvedDate,
      dueTime: dueTime || null,
      reminderOffset: reminder === "none" ? null : Number(reminder),
      category,
      goalId: goalId || null,
      carryOver,
    };
    if (task) {
      updateTask(task.id, input);
      toast("වැඩ වෙනස් කළා ✅", { kind: "success" });
    } else {
      addTask(input);
      toast("අලුත් වැඩ එකතු කළා ✨", { kind: "success" });
    }
    onClose();
  }

  const deleting = confirmDelete && task;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={task ? "වැඩ වෙනස් කරන්න" : "අලුත් වැඩක්"}
      title={task ? "වැඩේ විස්තර" : "අද / සතියේ / විශේෂ දිනයට වැඩක්"}
      size="lg"
      footer={
        deleting ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.86rem] font-semibold text-ink">මේ වැඩේ ඉතිරි වැඩ ලැයිස්තුවෙන් ඉවත් කරන්නද?</p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm flex-1 sm:flex-none" onClick={() => setConfirmDelete(false)}>
                අත්හරින්න
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm flex-1 sm:flex-none"
                onClick={() => {
                  if (!task) return;
                  deleteTask(task.id);
                  toast("වැඩ මකා දැමුවා", { kind: "info" });
                  onClose();
                }}
              >
                ඔව්, මකන්න
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {task ? (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm px-3"
                onClick={() => setConfirmDelete(true)}
                aria-label="වැඩ මකන්න"
              >
                <Trash2 size={15} />
                <span className="hidden sm:inline">මකන්න</span>
              </button>
            ) : null}
            <div className="flex-1" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              අවලංගු
            </button>
            <button type="submit" form="task-form" className="btn btn-primary">
              {task ? "වෙනස්කම් සුරකින්න" : "ලැයිස්තුවට එකතු කරන්න"}
            </button>
          </div>
        )
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-5 pt-1" noValidate>
        <div>
          <label htmlFor="task-title" className="field-label">
            මොකද කරන්න ඕනේ?
          </label>
          <input
            id="task-title"
            type="text"
            className="input py-3 text-[1rem] font-semibold"
            placeholder="උදා: ගණිත පුහුණු පත්‍රිකාව අවසන් කරන්න"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            maxLength={200}
            autoComplete="off"
            autoFocus
          />
        </div>

        <div>
          <span className="field-label">කවදාටද?</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "today", label: "අද", sub: "අද ඇතුළත", icon: Sun },
                { id: "week", label: "මේ සතියේ", sub: "සතිය අවසානයට", icon: CalendarRange },
                { id: "custom", label: "විශේෂ දිනය", sub: "දිනයක් තෝරන්න", icon: Flag },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMode(opt.id);
                    setError(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-2xl border px-3 py-2.5 text-left transition ${
                    active
                      ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--brand)]"
                      : "border-line bg-surface-2 hover:border-line-strong"
                  }`}
                  aria-pressed={active}
                >
                  <Icon size={17} className={active ? "text-brand" : "text-muted"} />
                  <span className={`text-[0.82rem] font-extrabold leading-tight ${active ? "text-brand" : "text-ink"}`}>
                    {opt.label}
                  </span>
                  <span className="text-[0.68rem] leading-tight text-muted">{opt.sub}</span>
                </button>
              );
            })}
          </div>

          {mode === "week" ? (
            <div className="mt-3 rounded-2xl border border-line bg-surface-2 p-3">
              <p className="mb-2 text-[0.76rem] font-semibold text-muted">
                මේ සතියේ කවදාටද? <span className="text-muted/80">(ඉරිදාට පෙර අවසන් කරන්න පුළුවන්)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {weekDays.map((k) => {
                  const d = fromDateKey(k);
                  const active = weekDate === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setWeekDate(k)}
                      className={`flex min-w-[3.1rem] flex-col items-center rounded-xl border px-2 py-1.5 transition ${
                        active
                          ? "border-brand bg-brand text-white"
                          : "border-line bg-surface text-ink hover:border-brand/50"
                      }`}
                    >
                      <span className={`text-[0.66rem] font-bold ${active ? "text-white/80" : "text-muted"}`}>
                        {WEEKDAY_SHORT[d.getDay()]}
                      </span>
                      <span className="text-[0.86rem] font-extrabold leading-tight">{d.getDate()}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode === "custom" ? (
            <div className="mt-3">
              <label htmlFor="task-custom-date" className="mb-1.5 block text-[0.76rem] font-semibold text-muted">
                අවසන් විය යුතු දිනය
              </label>
              <input
                id="task-custom-date"
                type="date"
                className="input"
                min={task && task.deadlineType === "custom" && task.dueDate < today ? undefined : today}
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value);
                  if (error) setError(null);
                }}
              />
              {task && task.deadlineType === "custom" && customDate === task.dueDate && task.dueDate < today ? (
                <p className="field-hint text-danger">මේ වැඩේ නියමිත දිනය පහුවෙලා. දිගටම තියාගන්න නම් අලුත් දිනයක් තෝරන්න.</p>
              ) : (
                <p className="field-hint">විශේෂ දිනයකට හෝ දිගුකාලීන ඉලක්කයකට වැඩ සැලසුම් කරන්න.</p>
              )}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-time" className="field-label flex items-center gap-1.5">
              <Clock3 size={14} className="text-muted" />
              වේලාව <span className="font-medium text-muted">(අමතර)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="task-time"
                type="time"
                className="input"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
              />
              {dueTime ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0"
                  onClick={() => setDueTime("")}
                >
                  ඉවත් කරන්න
                </button>
              ) : null}
            </div>
          </div>
          <div>
            <label htmlFor="task-reminder" className="field-label flex items-center gap-1.5">
              <BellRing size={14} className="text-muted" />
              මතක් කිරීම
            </label>
            <select
              id="task-reminder"
              className="select"
              value={reminder}
              onChange={(e) => setReminder(e.target.value)}
            >
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {reminderPreview ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[0.8rem] font-semibold text-ink">
            <CalendarClock size={16} className="shrink-0 text-accent" />
            <span>
              මතක් වේ: <span className="font-extrabold">{reminderPreview}</span>
              {!dueTime ? <span className="font-medium text-muted"> (වේලාවක් නැති නිසා පෙරනිමි වේලාවෙන්)</span> : null}
            </span>
          </div>
        ) : null}

        <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
          <span className="field-label flex items-center gap-1.5">
            <Repeat2 size={14} className="text-brand" />
            ඉතිරි වුණොත් ඊළඟ දවසෙත් පෙන්නන්නද?
          </span>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {(
              [
                {
                  value: null,
                  label: "සැකසුම් අනුව",
                  sub: data.settings.carryOver ? "දැන්: ඔව්" : "දැන්: නෑ",
                },
                { value: true, label: "ඔව්, ඊළඟ දවසෙත්", sub: "නිම කරන තුරු" },
                { value: false, label: "නෑ, එදිනට විතරයි", sub: "ඊළඟ දවසේ අලුතින්" },
              ] as const
            ).map((opt) => {
              const active = carryOver === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => setCarryOver(opt.value)}
                  aria-pressed={active}
                  className={`rounded-xl border px-3 py-2 text-left transition ${
                    active
                      ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--brand)]"
                      : "border-line bg-surface hover:border-line-strong"
                  }`}
                >
                  <span className={`block text-[0.8rem] font-extrabold ${active ? "text-brand" : "text-ink"}`}>
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-[0.68rem] font-medium text-muted">{opt.sub}</span>
                </button>
              );
            })}
          </div>
          <p className="field-hint mt-2">
            නිම නොකළ වැඩ ඊළඟ දවසට ගෙනියන්න ඕනේ නම් &ldquo;ඔව්&rdquo; තෝරන්න. එහෙම නැත්නම් සවස &ldquo;හෙට වැඩ එකතු කරන්න&rdquo; මතක් කිරීමක් ලැබෙනවා.
          </p>
        </div>

        <div>
          <span className="field-label">වර්ගය</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`cat-${c.id} inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.8rem] font-bold transition ${
                    active
                      ? "cat-border cat-soft cat-text shadow-[inset_0_0_0_1px_var(--cat)]"
                      : "border-line bg-surface-2 text-muted hover:text-ink"
                  }`}
                  aria-pressed={active}
                >
                  <CategoryIcon category={c.id} size={14} />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
          >
            <span className="flex items-center gap-2 text-[0.82rem] font-bold text-ink">
              <Target size={15} className="text-muted" />
              සටහන් සහ ඉලක්කය
              {goalId ? <span className="pill bg-brand-soft text-brand">ඉලක්කයකට සම්බන්ධයි</span> : null}
            </span>
            <ChevronDown size={17} className={`text-muted transition ${showMore ? "rotate-180" : ""}`} />
          </button>
          {showMore ? (
            <div className="space-y-3.5 border-t border-line px-4 pb-4 pt-3.5">
              <div>
                <label htmlFor="task-goal" className="mb-1.5 block text-[0.76rem] font-semibold text-muted">
                  ඉලක්කයකට සම්බන්ධ කරන්න (අමතර)
                </label>
                {data.goals.length > 0 ? (
                  <select
                    id="task-goal"
                    className="select"
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                  >
                    <option value="">ඉලක්කයකට සම්බන්ධ නැත</option>
                    {data.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-[0.78rem] leading-relaxed text-muted">
                    තවම ඉලක්ක හදලා නෑ. &ldquo;ඉලක්ක&rdquo; පිටුවෙන් ලොකු ඉලක්කයක් හදලා, එයාට පියවර මේ විදියට එකතු කරන්න පුළුවන්.
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="task-notes" className="mb-1.5 block text-[0.76rem] font-semibold text-muted">
                  සටහන් (අමතර)
                </label>
                <textarea
                  id="task-notes"
                  className="textarea"
                  rows={2}
                  placeholder="පොඩි විස්තරයක්, ලින්ක් එකක් හෝ මතක් කරගන්න දෙයක්…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={2000}
                />
              </div>
            </div>
          ) : null}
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
