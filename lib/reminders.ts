import { combineDateTime, toDateKey, todayKey } from "./dates";
import type { AppData, ScheduleBlock, Settings, Task } from "./types";
import { blocksForDate, getLog } from "./stats";

export const FIRED_REMINDERS_KEY = "dailywin-fired-reminders-v1";

export type ReminderKind = "task" | "block" | "plan";

export interface ReminderItem {
  key: string;
  kind: ReminderKind;
  title: string;
  context: string;
  remindAt: Date;
  blockId?: string;
  taskId?: string;
  dateKey: string;
  /** How late a reminder may still be delivered (e.g. after reopening the app). */
  lateWindowMs: number;
}

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

export function taskReminderAt(task: Task, settings: Settings): Date | null {
  if (task.completed || task.reminderOffset === null) return null;
  const base = task.dueTime
    ? combineDateTime(task.dueDate, task.dueTime)
    : combineDateTime(task.dueDate, settings.defaultReminderTime);
  return new Date(base.getTime() + task.reminderOffset * MIN);
}

export function taskReminderKey(task: Task): string {
  return `task:${task.id}:${task.dueDate}:${task.dueTime ?? "any"}:${task.reminderOffset}`;
}

function blockReminderKey(block: ScheduleBlock, dateKey: string): string {
  return `block:${block.id}:${dateKey}:${block.startTime}:${block.reminderMin}`;
}

function taskReminderItem(task: Task, settings: Settings): ReminderItem | null {
  const remindAt = taskReminderAt(task, settings);
  if (!remindAt) return null;
  const when = task.dueTime ? `${task.dueDate === todayKey() ? "අද" : ""} ${task.dueTime}`.trim() : "අද";
  return {
    key: taskReminderKey(task),
    kind: "task",
    title: task.title,
    context: `කාර්යය මතක් කිරීම · ${when}`,
    remindAt,
    taskId: task.id,
    dateKey: task.dueDate,
    lateWindowMs: task.dueTime ? 3 * HOUR : 45 * MIN,
  };
}

function blockReminderItem(
  block: ScheduleBlock,
  dateKey: string,
  today: string,
): ReminderItem {
  const start = combineDateTime(dateKey, block.startTime);
  const remindAt = new Date(start.getTime() - (block.reminderMin ?? 0) * MIN);
  const label = dateKey === today ? "අද" : dateKey === todayKey(new Date(start.getTime() - DAY)) ? "හෙට" : dateKey;
  return {
    key: blockReminderKey(block, dateKey),
    kind: "block",
    title: block.title,
    context: `Routine කොටස · ${label} ${block.startTime} – ${block.endTime}`,
    remindAt,
    blockId: block.id,
    dateKey,
    lateWindowMs: 25 * MIN,
  };
}

function planTomorrowItem(data: AppData, now: Date): ReminderItem | null {
  const settings = data.settings;
  if (settings.carryOver || !settings.tomorrowReminderEnabled) return null;
  const day = todayKey(now);
  const remindAt = combineDateTime(day, settings.tomorrowReminderTime);
  return {
    key: `plan:${day}`,
    kind: "plan",
    title: "හෙට දවස සැලසුම් කරමු ✨",
    context: "හෙට කරන්න ඉන්න වැඩ ටික දැන්ම එකතු කරන්න",
    remindAt,
    dateKey: day,
    lateWindowMs: 4 * HOUR,
  };
}

/** Reminders that should be delivered right now and are not too stale. */
export function collectDueReminders(data: AppData, now: Date): ReminderItem[] {
  const items: ReminderItem[] = [];
  const today = todayKey(now);
  const plan = planTomorrowItem(data, now);
  if (plan) {
    const late = now.getTime() - plan.remindAt.getTime();
    if (late >= 0 && late <= plan.lateWindowMs) items.push(plan);
  }
  for (const task of data.tasks) {
    const item = taskReminderItem(task, data.settings);
    if (!item) continue;
    const late = now.getTime() - item.remindAt.getTime();
    if (late >= 0 && late <= item.lateWindowMs) items.push(item);
  }
  const blocks = blocksForDate(data.blocks, today);
  for (const block of blocks) {
    if (block.reminderMin === null) continue;
    const log = getLog(data.blockLogs, block.id, today);
    if (log === "done" || log === "skipped") continue;
    const item = blockReminderItem(block, today, today);
    const late = now.getTime() - item.remindAt.getTime();
    if (late >= 0 && late <= item.lateWindowMs) items.push(item);
  }
  return items.sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime());
}

/** Next reminders over the coming week (for the settings screen). */
export function getUpcomingReminders(data: AppData, now: Date, limit = 4): ReminderItem[] {
  const items: ReminderItem[] = [];
  const today = todayKey(now);
  const plan = planTomorrowItem(data, now);
  if (plan && plan.remindAt.getTime() > now.getTime()) items.push(plan);
  for (const task of data.tasks) {
    const item = taskReminderItem(task, data.settings);
    if (item && item.remindAt.getTime() > now.getTime()) items.push(item);
  }
  for (let d = 0; d < 8; d += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const dateKey = toDateKey(date);
    for (const block of blocksForDate(data.blocks, dateKey)) {
      if (block.reminderMin === null) continue;
      const log = getLog(data.blockLogs, block.id, dateKey);
      if (log === "done" || log === "skipped") continue;
      const item = blockReminderItem(block, dateKey, today);
      if (item.remindAt.getTime() > now.getTime()) items.push(item);
    }
  }
  return items.sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime()).slice(0, limit);
}

export function loadFiredReminders(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(FIRED_REMINDERS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const cutoff = Date.now() - 7 * DAY;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "number" && v > cutoff) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveFiredReminders(fired: Record<string, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(fired));
  } catch {
    // Storage may be unavailable; reminders still work for this session.
  }
}
