import type {
  AppData,
  BlockLogs,
  BlockStatus,
  Goal,
  ScheduleBlock,
  Task,
} from "./types";
import {
  addDays,
  addDaysKey,
  combineDateTime,
  diffCalendarDays,
  formatShortDate,
  fromDateKey,
  getWeekDayKeys,
  getWeekStart,
  timeToMinutes,
  toDateKey,
  todayKey,
} from "./dates";

export function logKey(blockId: string, dateKey: string): string {
  return `${blockId}|${dateKey}`;
}

export function getLog(logs: BlockLogs, blockId: string, dateKey: string): BlockStatus | null {
  return logs[logKey(blockId, dateKey)] ?? null;
}

export function blocksForDate(blocks: ScheduleBlock[], dateKey: string): ScheduleBlock[] {
  const weekday = fromDateKey(dateKey).getDay();
  return blocks
    .filter((b) => b.days.includes(weekday))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

export function completedOnDate(tasks: Task[], dateKey: string): Task[] {
  return tasks
    .filter((t) => {
      if (!t.completed || !t.completedAt) return false;
      const at = new Date(t.completedAt);
      return !Number.isNaN(at.getTime()) && toDateKey(at) === dateKey;
    })
    .sort((a, b) => (a.completedAt! < b.completedAt! ? -1 : 1));
}

/** Pending tasks scheduled for this exact day (carry-over tasks are rolled forward beforehand). */
export function pendingUpTo(tasks: Task[], dateKey: string): Task[] {
  return tasks
    .filter((t) => !t.completed && t.dueDate === dateKey)
    .sort(compareTasksForToday);
}

export function compareTasksForToday(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
  if (a.dueTime) return -1;
  if (b.dueTime) return 1;
  return a.createdAt < b.createdAt ? -1 : 1;
}

export interface DayActivity {
  dateKey: string;
  completedTasks: Task[];
  completedBlocks: ScheduleBlock[];
  skippedBlocks: ScheduleBlock[];
  pendingTasks: Task[];
  doneCount: number;
  routineDoneCount: number;
  routineTotal: number;
  target: number;
  hitTarget: boolean;
  progressPercent: number;
}

export function getDayActivity(data: AppData, dateKey: string): DayActivity {
  const completedTasks = completedOnDate(data.tasks, dateKey);
  const dayBlocks = blocksForDate(data.blocks, dateKey);
  const completedBlocks: ScheduleBlock[] = [];
  const skippedBlocks: ScheduleBlock[] = [];
  for (const block of data.blocks) {
    const log = getLog(data.blockLogs, block.id, dateKey);
    if (log === "done") completedBlocks.push(block);
    else if (log === "skipped") skippedBlocks.push(block);
  }
  completedBlocks.sort((a, b) => a.startTime.localeCompare(b.startTime));
  skippedBlocks.sort((a, b) => a.startTime.localeCompare(b.startTime));

  const pendingTasks = pendingUpTo(data.tasks, dateKey).sort(compareTasksForToday);
  const target = Math.max(1, data.settings.dailyTarget);
  const doneCount = completedTasks.length;
  return {
    dateKey,
    completedTasks,
    completedBlocks,
    skippedBlocks,
    pendingTasks,
    doneCount,
    routineDoneCount: completedBlocks.length,
    routineTotal: dayBlocks.length,
    target,
    hitTarget: doneCount >= target,
    progressPercent: Math.min(100, Math.round((doneCount / target) * 100)),
  };
}

export interface StreakInfo {
  current: number;
  best: number;
  qualifiedDates: Set<string>;
}

export function getCompletionCounts(tasks: Task[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const task of tasks) {
    if (!task.completed || !task.completedAt) continue;
    const at = new Date(task.completedAt);
    if (Number.isNaN(at.getTime())) continue;
    const key = toDateKey(at);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export function calcStreak(data: AppData, now: Date = new Date()): StreakInfo {
  const target = Math.max(1, data.settings.dailyTarget);
  const counts = getCompletionCounts(data.tasks);
  const qualified = new Set<string>();
  for (const [key, count] of counts) {
    if (count >= target) qualified.add(key);
  }

  const today = todayKey(now);
  let cursor = qualified.has(today) ? today : addDaysKey(today, -1);
  let current = 0;
  while (qualified.has(cursor)) {
    current += 1;
    cursor = addDaysKey(cursor, -1);
  }

  const sorted = Array.from(qualified).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of sorted) {
    if (prev && diffCalendarDays(prev, key) === 1) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = key;
  }

  return { current, best, qualifiedDates: qualified };
}

export interface HeatCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
  isFuture: boolean;
}

export interface HeatWeek {
  weekStartKey: string;
  monthLabel: string;
  cells: HeatCell[];
}

export function getHeatmap(data: AppData, now: Date = new Date(), weeks = 16): HeatWeek[] {
  const target = Math.max(1, data.settings.dailyTarget);
  const counts = getCompletionCounts(data.tasks);
  const today = todayKey(now);
  const currentWeekStart = getWeekStart(now);
  const result: HeatWeek[] = [];
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const weekStart = addDays(currentWeekStart, -7 * w);
    const cells: HeatCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const key = toDateKey(addDays(weekStart, d));
      const count = counts.get(key) ?? 0;
      const ratio = count / target;
      const level: 0 | 1 | 2 | 3 = ratio >= 1 ? 3 : ratio >= 0.5 ? 2 : ratio > 0 ? 1 : 0;
      cells.push({ dateKey: key, count, level, isToday: key === today, isFuture: key > today });
    }
    result.push({
      weekStartKey: toDateKey(weekStart),
      monthLabel: `${weekStart.getMonth() + 1}`,
      cells,
    });
  }
  return result;
}

export interface Insights {
  target: number;
  currentStreak: number;
  bestStreak: number;
  totalCompleted: number;
  hitTargetDays: number;
  weekKeys: string[];
  weekCounts: number[];
  weekTotal: number;
  weeklyTarget: number;
  weeklyPercent: number;
  lastWeekTotal: number;
  categoryCounts: Record<string, number>;
  totalBlocksDone: number;
  goalsCompleted: number;
  activeDays: number;
  last7Hit: number;
}

export function getInsights(data: AppData, now: Date = new Date()): Insights {
  const target = Math.max(1, data.settings.dailyTarget);
  const counts = getCompletionCounts(data.tasks);
  const streak = calcStreak(data, now);
  const weekKeys = getWeekDayKeys(now);
  const weekCounts = weekKeys.map((k) => counts.get(k) ?? 0);
  const prevWeekKeys = getWeekDayKeys(addDays(getWeekStart(now), -7));
  const categoryCounts: Record<string, number> = {};
  let totalCompleted = 0;
  for (const task of data.tasks) {
    if (!task.completed) continue;
    totalCompleted += 1;
    categoryCounts[task.category] = (categoryCounts[task.category] ?? 0) + 1;
  }
  const totalBlocksDone = Object.values(data.blockLogs).filter((s) => s === "done").length;
  let goalsCompleted = 0;
  for (const goal of data.goals) {
    const linked = data.tasks.filter((t) => t.goalId === goal.id);
    if (linked.length > 0 && linked.every((t) => t.completed)) goalsCompleted += 1;
  }
  const last7Keys = Array.from({ length: 7 }, (_, i) => addDaysKey(todayKey(now), -i));
  const last7Hit = last7Keys.filter((k) => streak.qualifiedDates.has(k)).length;

  return {
    target,
    currentStreak: streak.current,
    bestStreak: streak.best,
    totalCompleted,
    hitTargetDays: streak.qualifiedDates.size,
    weekKeys,
    weekCounts,
    weekTotal: weekCounts.reduce((a, b) => a + b, 0),
    weeklyTarget: target * 7,
    weeklyPercent: Math.min(100, Math.round((weekCounts.reduce((a, b) => a + b, 0) / (target * 7)) * 100)),
    lastWeekTotal: prevWeekKeys.reduce((sum, k) => sum + (counts.get(k) ?? 0), 0),
    categoryCounts,
    totalBlocksDone,
    goalsCompleted,
    activeDays: counts.size,
    last7Hit,
  };
}

export interface GoalProgress {
  linked: Task[];
  done: number;
  total: number;
  pending: Task[];
  percent: number;
  complete: boolean;
  daysLeft: number;
  overdue: boolean;
}

export function getGoalProgress(goal: Goal, data: AppData, now: Date = new Date()): GoalProgress {
  const linked = data.tasks.filter((t) => t.goalId === goal.id);
  const done = linked.filter((t) => t.completed).length;
  const total = linked.length;
  const pending = linked
    .filter((t) => !t.completed)
    .sort((a, b) => (a.dueDate === b.dueDate ? 0 : a.dueDate < b.dueDate ? -1 : 1));
  const complete = total > 0 && done === total;
  const daysLeft = diffCalendarDays(todayKey(now), goal.targetDate);
  return {
    linked,
    done,
    total,
    pending,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
    complete,
    daysLeft,
    overdue: daysLeft < 0 && !complete,
  };
}

export type DeadlineTone = "overdue" | "soon" | "normal" | "done";

export interface DeadlineInfo {
  typeLabel: string;
  timeLabel: string;
  dateLabel: string;
  tone: DeadlineTone;
}

const DEADLINE_TYPE_LABEL = {
  today: "අද",
  week: "මේ සතියේ",
  custom: "විශේෂ දිනය",
} as const;

export function getDeadlineInfo(task: Task, now: Date = new Date()): DeadlineInfo {
  const typeLabel = DEADLINE_TYPE_LABEL[task.deadlineType];
  const dateLabel = formatShortDate(task.dueDate);
  if (task.completed) {
    return { typeLabel, timeLabel: "නිම කළා", dateLabel, tone: "done" };
  }
  const today = todayKey(now);
  if (task.dueDate < today) {
    const days = diffCalendarDays(task.dueDate, today);
    return {
      typeLabel,
      timeLabel: days <= 1 ? "ඊයේ ප්‍රමාද විය" : `දින ${days}ක් ප්‍රමාදයි`,
      dateLabel,
      tone: "overdue",
    };
  }
  if (task.dueDate === today) {
    if (!task.dueTime) {
      return { typeLabel, timeLabel: "අද අවසන් වීමට පෙර", dateLabel, tone: "normal" };
    }
    const due = combineDateTime(task.dueDate, task.dueTime);
    const diff = due.getTime() - now.getTime();
    if (diff < 0) {
      const mins = Math.max(1, Math.ceil(-diff / 60_000));
      let text: string;
      if (mins < 60) text = `මිනිත්තු ${mins}ක් ප්‍රමාදයි`;
      else {
        const h = Math.floor(mins / 60);
        const rem = mins % 60;
        text = rem ? `පැය ${h}යි මිනිත්තු ${rem}ක් ප්‍රමාදයි` : `පැය ${h}ක් ප්‍රමාදයි`;
      }
      return { typeLabel, timeLabel: text, dateLabel, tone: "overdue" };
    }
    if (diff <= 3_600_000) {
      const mins = Math.max(1, Math.ceil(diff / 60_000));
      return { typeLabel, timeLabel: `තව මිනිත්තු ${mins}ක්`, dateLabel, tone: "soon" };
    }
    return { typeLabel, timeLabel: `අද ${task.dueTime}ට`, dateLabel, tone: "normal" };
  }
  const days = diffCalendarDays(today, task.dueDate);
  if (days === 1) {
    return {
      typeLabel,
      timeLabel: task.dueTime ? `හෙට ${task.dueTime}ට` : "හෙට",
      dateLabel,
      tone: "normal",
    };
  }
  const prefix = task.deadlineType === "week" ? "මේ සතියේ" : `දින ${days}කින්`;
  return {
    typeLabel,
    timeLabel: `${prefix} · ${formatShortDate(task.dueDate)}${task.dueTime ? ` ${task.dueTime}` : ""}`,
    dateLabel,
    tone: "normal",
  };
}

export interface NextSchedule {
  kind: "current" | "next";
  block: ScheduleBlock;
  start: Date;
  end: Date;
}

export function getNextSchedule(
  data: AppData,
  now: Date = new Date(),
): NextSchedule | null {
  const today = todayKey(now);
  const weekday = fromDateKey(today).getDay();
  const blocks = data.blocks
    .filter((b) => b.days.includes(weekday))
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const openBlocks = blocks.filter((b) => {
    const log = getLog(data.blockLogs, b.id, today);
    return log !== "done" && log !== "skipped";
  });
  const current = openBlocks.find((b) => {
    const s = timeToMinutes(b.startTime);
    const e = timeToMinutes(b.endTime);
    return s <= nowMin && nowMin < e;
  });
  if (current) {
    return {
      kind: "current",
      block: current,
      start: combineDateTime(today, current.startTime),
      end: combineDateTime(today, current.endTime),
    };
  }
  const next = openBlocks.find((b) => timeToMinutes(b.startTime) > nowMin);
  if (next) {
    return {
      kind: "next",
      block: next,
      start: combineDateTime(today, next.startTime),
      end: combineDateTime(today, next.endTime),
    };
  }
  return null;
}

/** Tasks due after today, sorted by nearest deadline (for "upcoming" tab). */
export function upcomingTasks(tasks: Task[], today: string): Task[] {
  return tasks
    .filter((t) => !t.completed && t.dueDate > today)
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      if (a.dueTime && b.dueTime) return a.dueTime.localeCompare(b.dueTime);
      if (a.dueTime) return -1;
      if (b.dueTime) return 1;
      return a.createdAt < b.createdAt ? -1 : 1;
    });
}
