"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BellRing, Clock3, Repeat2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastProvider";
import { CATEGORIES } from "@/lib/categories";
import { CategoryIcon } from "@/components/ui/CategoryChip";
import type { CategoryId, ScheduleBlock, ScheduleBlockInput } from "@/lib/types";
import {
  formatDuration,
  fromDateKey,
  timeToMinutes,
  WEEKDAY_SHORT,
} from "@/lib/dates";

interface ScheduleBlockModalProps {
  open: boolean;
  onClose: () => void;
  block?: ScheduleBlock | null;
  defaultDateKey: string;
}

const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: "0", label: "ආරම්භ වන වේලාවට" },
  { value: "10", label: "මිනිත්තු 10කට පෙර" },
  { value: "30", label: "මිනිත්තු 30කට පෙර" },
  { value: "60", label: "පැයකට පෙර" },
  { value: "none", label: "මතක් නොකරන්න" },
];

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const PRESETS: { label: string; days: number[] }[] = [
  { label: "දිනපතා", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "සතියේ දින", days: [1, 2, 3, 4, 5] },
  { label: "සති අන්තය", days: [0, 6] },
];

function weekdaySetLabel(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return "දිනපතා";
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "සතියේ දිනවල";
  if (set.size === 2 && set.has(0) && set.has(6)) return "සති අන්තයේ";
  return WEEK_ORDER.filter((d) => set.has(d))
    .map((d) => WEEKDAY_SHORT[d])
    .join(", ");
}

export function ScheduleBlockModal({ open, onClose, block = null, defaultDateKey }: ScheduleBlockModalProps) {
  const { data, addBlock, updateBlock, deleteBlock } = useStore();
  const { toast } = useToast();

  const defaultWeekday = fromDateKey(defaultDateKey).getDay();
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [days, setDays] = useState<number[]>([defaultWeekday]);
  const [category, setCategory] = useState<CategoryId>("personal");
  const [reminder, setReminder] = useState("10");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (block) {
      setTitle(block.title);
      setStartTime(block.startTime);
      setEndTime(block.endTime);
      setDays([...block.days]);
      setCategory(block.category);
      setReminder(block.reminderMin === null ? "none" : String(block.reminderMin));
    } else {
      setTitle("");
      setStartTime("09:00");
      setEndTime("10:00");
      setDays([defaultWeekday]);
      setCategory("personal");
      setReminder("10");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, block?.id, defaultWeekday]);

  const durationPreview = useMemo(() => {
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) return null;
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) return null;
    return formatDuration(startTime, endTime);
  }, [startTime, endTime]);

  function toggleDay(d: number) {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
    if (error) setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("කොටසට නමක් දෙන්න.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) {
      setError("ආරම්භය සහ අවසාන වේලාවන් හරියටම තෝරන්න.");
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError("අවසන් වේලාව ආරම්භක වේලාවට පසුව තියෙන්න ඕනේ.");
      return;
    }
    if (days.length === 0) {
      setError("අඩුම තරමේ එක් දිනයක්වත් තෝරන්න.");
      return;
    }
    const s = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    const conflict = data.blocks.find(
      (b) =>
        b.id !== block?.id &&
        b.days.some((d) => days.includes(d)) &&
        s < timeToMinutes(b.endTime) &&
        endMin > timeToMinutes(b.startTime),
    );
    if (conflict) {
      setError(`මේ වේලාව "${conflict.title}" (${conflict.startTime} – ${conflict.endTime}) සමඟ ගැටෙනවා. වෙනත් වේලාවක් තෝරන්න.`);
      return;
    }
    const input: ScheduleBlockInput = {
      title: cleanTitle,
      startTime,
      endTime,
      days,
      category,
      reminderMin: reminder === "none" ? null : Number(reminder),
    };
    if (block) {
      updateBlock(block.id, input);
      toast("Routine කොටස යාවත්කාලීන කළා ✅", { kind: "success" });
    } else {
      addBlock(input);
      toast("අලුත් Routine කොටස එකතු කළා ✨", { kind: "success" });
    }
    onClose();
  }

  const deleting = confirmDelete && block;

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={block ? "Routine කොටස වෙනස් කරන්න" : "Daily Routine"}
      title={block ? "කොටසේ විස්තර" : "අලුත් Routine කොටසක්"}
      size="lg"
      footer={
        deleting ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.86rem] font-semibold text-ink">මේ කොටස සහ එහි සලකුණු ඉවත් කරන්නද?</p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm flex-1 sm:flex-none" onClick={() => setConfirmDelete(false)}>
                අත්හරින්න
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm flex-1 sm:flex-none"
                onClick={() => {
                  if (!block) return;
                  deleteBlock(block.id);
                  toast("Routine කොටස මකා දැමුවා", { kind: "info" });
                  onClose();
                }}
              >
                ඔව්, මකන්න
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {block ? (
              <button
                type="button"
                className="btn btn-danger-soft btn-sm px-3"
                onClick={() => setConfirmDelete(true)}
                aria-label="කොටස මකන්න"
              >
                <Trash2 size={15} />
                මකන්න
              </button>
            ) : null}
            <div className="flex-1" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              අවලංගු
            </button>
            <button type="submit" form="block-form" className="btn btn-primary">
              {block ? "වෙනස්කම් සුරකින්න" : "Routine එකට එකතු කරන්න"}
            </button>
          </div>
        )
      }
    >
      <form id="block-form" onSubmit={handleSubmit} className="space-y-5 pt-1" noValidate>
        <div>
          <label htmlFor="block-title" className="field-label">
            මේ කාලයේ කරන්නේ මොකක්ද?
          </label>
          <input
            id="block-title"
            type="text"
            className="input py-3 text-[1rem] font-semibold"
            placeholder="උදා: උදෑසන අභ්‍යාසය, පාඩම් කාලය, ප්‍රධාන වැඩ"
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="block-start" className="field-label flex items-center gap-1.5">
              <Clock3 size={14} className="text-muted" />
              ආරම්භය
            </label>
            <input
              id="block-start"
              type="time"
              className="input"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                if (error) setError(null);
              }}
              required
            />
          </div>
          <div>
            <label htmlFor="block-end" className="field-label">
              අවසානය
            </label>
            <input
              id="block-end"
              type="time"
              className="input"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                if (error) setError(null);
              }}
              required
            />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-brand-soft px-3.5 py-2.5 text-[0.8rem] font-bold text-brand">
          <Clock3 size={15} />
          {durationPreview ? (
            <span>කාලසීමාව: {durationPreview} · {startTime} – {endTime}</span>
          ) : (
            <span className="text-danger">අවසන් වේලාව ආරම්භයට පසුව තියෙන්න ඕනේ</span>
          )}
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="field-label mb-0 flex items-center gap-1.5">
              <Repeat2 size={15} className="text-muted" />
              නැවත නැවතත් යන දින
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setDays(p.days);
                    if (error) setError(null);
                  }}
                  className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[0.7rem] font-bold text-muted transition hover:border-brand/50 hover:text-brand"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((d) => {
              const active = days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-0.5 rounded-2xl border py-2 text-[0.72rem] font-bold transition ${
                    active
                      ? "border-brand bg-brand text-white shadow-[0_8px_16px_-10px_var(--brand)]"
                      : "border-line bg-surface-2 text-muted hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {WEEKDAY_SHORT[d]}
                </button>
              );
            })}
          </div>
          <p className="field-hint">
            {days.length === 0
              ? "දිනයක් තෝරන්න."
              : `මේ කොටස ${weekdaySetLabel(days)} නැවත නැවතත් ස්වයංක්‍රීයව Routine එකට එනවා.`}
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

        <div>
          <label htmlFor="block-reminder" className="field-label flex items-center gap-1.5">
            <BellRing size={14} className="text-muted" />
            මතක් කිරීම
          </label>
          <select
            id="block-reminder"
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
          <p className="field-hint">මතක් කිරීම් ලැබෙන්නේ app එක විවෘතව හෝ පසුබිමේ ක්‍රියාත්මකව ඇති විටයි. දැනුම්දීම් සක්‍රීය කරලා තියෙනවාද බලන්න.</p>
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
