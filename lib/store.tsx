"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AppData,
  BlockStatus,
  CategoryId,
  DeadlineType,
  Goal,
  GoalInput,
  ScheduleBlock,
  ScheduleBlockInput,
  Settings,
  Task,
  TaskInput,
  ThemePref,
  CelebrationStyle,
} from "./types";
import {
  CATEGORY_IDS,
} from "./categories";
import { rolloverTasks } from "./carryover";
import {
  calcStreak,
  completedOnDate,
  getDayActivity,
  type DayActivity,
} from "./stats";
import { clamp, todayKey } from "./dates";
import type { ScheduleTemplate } from "./templates";

export const DATA_KEY = "dailywin-app-v1";
const DATA_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  dailyTarget: 3,
  daySummaryTime: "21:00",
  autoSummary: true,
  defaultReminderTime: "09:00",
  carryOver: false,
  tomorrowReminderEnabled: true,
  tomorrowReminderTime: "20:30",
  celebration: "video",
  theme: "light",
  onboarded: false,
};

export function createDefaultData(): AppData {
  return {
    version: DATA_VERSION,
    tasks: [],
    goals: [],
    blocks: [],
    blockLogs: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function makeId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // fall through
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asCategory(value: unknown): CategoryId {
  return typeof value === "string" && (CATEGORY_IDS as string[]).includes(value)
    ? (value as CategoryId)
    : "other";
}

function asDeadlineType(value: unknown): DeadlineType {
  return value === "today" || value === "week" || value === "custom" ? value : "today";
}

function asIso(value: unknown, fallback: string | null): string | null {
  if (typeof value !== "string") return fallback;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function normalizeTask(raw: unknown): Task | null {
  if (!isRecord(raw)) return null;
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 200) : "";
  if (!title) return null;
  const dueDate =
    typeof raw.dueDate === "string" && DATE_RE.test(raw.dueDate) ? raw.dueDate : todayKey();
  const dueTime =
    typeof raw.dueTime === "string" && TIME_RE.test(raw.dueTime) ? raw.dueTime : null;
  let reminderOffset: number | null = null;
  if (typeof raw.reminderOffset === "number" && Number.isFinite(raw.reminderOffset)) {
    reminderOffset = Math.round(clamp(raw.reminderOffset, -10_080, 0));
  }
  const completed = Boolean(raw.completed);
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : makeId("t"),
    title,
    notes: typeof raw.notes === "string" ? raw.notes.slice(0, 2000) : "",
    deadlineType: asDeadlineType(raw.deadlineType),
    dueDate,
    dueTime,
    reminderOffset,
    category: asCategory(raw.category),
    goalId: typeof raw.goalId === "string" && raw.goalId ? raw.goalId : null,
    carryOver: raw.carryOver === true || raw.carryOver === false ? raw.carryOver : null,
    carriedFrom:
      typeof raw.carriedFrom === "string" && DATE_RE.test(raw.carriedFrom) ? raw.carriedFrom : null,
    completed,
    completedAt: completed ? asIso(raw.completedAt, new Date().toISOString()) : null,
    createdAt: asIso(raw.createdAt, new Date().toISOString()) ?? new Date().toISOString(),
  };
}

function normalizeGoal(raw: unknown): Goal | null {
  if (!isRecord(raw)) return null;
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 160) : "";
  if (!title) return null;
  const targetDate =
    typeof raw.targetDate === "string" && DATE_RE.test(raw.targetDate)
      ? raw.targetDate
      : todayKey();
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : makeId("g"),
    title,
    motivation: typeof raw.motivation === "string" ? raw.motivation.slice(0, 500) : "",
    targetDate,
    category: asCategory(raw.category),
    createdAt: asIso(raw.createdAt, new Date().toISOString()) ?? new Date().toISOString(),
  };
}

function normalizeBlock(raw: unknown): ScheduleBlock | null {
  if (!isRecord(raw)) return null;
  const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 160) : "";
  if (!title) return null;
  if (typeof raw.startTime !== "string" || !TIME_RE.test(raw.startTime)) return null;
  if (typeof raw.endTime !== "string" || !TIME_RE.test(raw.endTime)) return null;
  const rawDays = Array.isArray(raw.days) ? raw.days : [];
  const days = Array.from(
    new Set(
      rawDays.filter(
        (d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6,
      ),
    ),
  ).sort();
  if (days.length === 0) return null;
  let reminderMin: number | null = null;
  if (typeof raw.reminderMin === "number" && Number.isFinite(raw.reminderMin)) {
    reminderMin = Math.round(clamp(raw.reminderMin, 0, 1440));
  }
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : makeId("b"),
    title,
    startTime: raw.startTime,
    endTime: raw.endTime,
    days,
    category: asCategory(raw.category),
    reminderMin,
    createdAt: asIso(raw.createdAt, new Date().toISOString()) ?? new Date().toISOString(),
  };
}

function normalizeLogs(raw: unknown): AppData["blockLogs"] {
  const out: AppData["blockLogs"] = {};
  if (!isRecord(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (value === "done" || value === "skipped") out[key] = value;
  }
  return out;
}

function normalizeSettings(raw: unknown): Settings {
  const r = isRecord(raw) ? raw : {};
  const dailyTarget =
    typeof r.dailyTarget === "number" && Number.isFinite(r.dailyTarget)
      ? Math.round(clamp(r.dailyTarget, 1, 20))
      : DEFAULT_SETTINGS.dailyTarget;
  const theme: ThemePref = r.theme === "light" || r.theme === "dark" || r.theme === "system" ? r.theme : DEFAULT_SETTINGS.theme;
  const celebration: CelebrationStyle =
    r.celebration === "video" ||
    r.celebration === "confetti" ||
    r.celebration === "glow" ||
    r.celebration === "off"
      ? r.celebration
      : DEFAULT_SETTINGS.celebration;
  return {
    name: typeof r.name === "string" ? r.name.trim().slice(0, 40) : "",
    dailyTarget,
    daySummaryTime:
      typeof r.daySummaryTime === "string" && TIME_RE.test(r.daySummaryTime)
        ? r.daySummaryTime
        : DEFAULT_SETTINGS.daySummaryTime,
    autoSummary: typeof r.autoSummary === "boolean" ? r.autoSummary : true,
    defaultReminderTime:
      typeof r.defaultReminderTime === "string" && TIME_RE.test(r.defaultReminderTime)
        ? r.defaultReminderTime
        : DEFAULT_SETTINGS.defaultReminderTime,
    carryOver: typeof r.carryOver === "boolean" ? r.carryOver : DEFAULT_SETTINGS.carryOver,
    tomorrowReminderEnabled:
      typeof r.tomorrowReminderEnabled === "boolean"
        ? r.tomorrowReminderEnabled
        : DEFAULT_SETTINGS.tomorrowReminderEnabled,
    tomorrowReminderTime:
      typeof r.tomorrowReminderTime === "string" && TIME_RE.test(r.tomorrowReminderTime)
        ? r.tomorrowReminderTime
        : DEFAULT_SETTINGS.tomorrowReminderTime,
    celebration,
    theme,
    onboarded: typeof r.onboarded === "boolean" ? r.onboarded : false,
  };
}

export function normalizeAppData(raw: unknown, forceOnboarded = false): AppData {
  if (!isRecord(raw)) {
    return { ...createDefaultData(), settings: { ...DEFAULT_SETTINGS, onboarded: forceOnboarded } };
  }
  const tasks = Array.isArray(raw.tasks)
    ? raw.tasks.map(normalizeTask).filter((t): t is Task => Boolean(t))
    : [];
  const goals = Array.isArray(raw.goals)
    ? raw.goals.map(normalizeGoal).filter((g): g is Goal => Boolean(g))
    : [];
  const blocks = Array.isArray(raw.blocks)
    ? raw.blocks.map(normalizeBlock).filter((b): b is ScheduleBlock => Boolean(b))
    : [];
  const settings = normalizeSettings(raw.settings);
  if (forceOnboarded) settings.onboarded = true;
  return rolloverTasks({
    version: DATA_VERSION,
    tasks,
    goals,
    blocks,
    blockLogs: normalizeLogs(raw.blockLogs),
    settings,
  });
}

interface ToggleResult {
  completed: boolean;
  activity: DayActivity;
  justHitTarget: boolean;
  streak: number;
}

interface StoreValue {
  data: AppData;
  hydrated: boolean;
  addTask: (input: TaskInput) => Task;
  updateTask: (id: string, patch: Partial<TaskInput>) => void;
  toggleTask: (id: string) => ToggleResult | null;
  deleteTask: (id: string) => void;
  addGoal: (input: GoalInput) => Goal;
  updateGoal: (id: string, patch: Partial<GoalInput>) => void;
  deleteGoal: (id: string) => void;
  addBlock: (input: ScheduleBlockInput) => ScheduleBlock;
  updateBlock: (id: string, patch: Partial<ScheduleBlockInput>) => void;
  deleteBlock: (id: string) => void;
  setBlockLog: (blockId: string, dateKey: string, status: BlockStatus | null) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  rolloverToday: () => void;
  applyTemplate: (template: ScheduleTemplate) => number;
  replaceData: (raw: unknown) => void;
  resetData: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(createDefaultData);
  const [hydrated, setHydrated] = useState(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const lastRolloverDayRef = useRef<string | null>(null);

  useEffect(() => {
    let loaded: AppData | null = null;
    try {
      const raw = window.localStorage.getItem(DATA_KEY);
      if (raw) loaded = normalizeAppData(JSON.parse(raw));
    } catch {
      loaded = null;
    }
    if (loaded) {
      dataRef.current = loaded;
      setData(loaded);
    }
    lastRolloverDayRef.current = todayKey();
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / private-mode storage errors; the app still works in memory.
    }
  }, [data, hydrated]);

  const addTask = useCallback((input: TaskInput): Task => {
    const task: Task = {
      id: makeId("t"),
      title: input.title.trim().slice(0, 200),
      notes: (input.notes ?? "").trim().slice(0, 2000),
      deadlineType: input.deadlineType,
      dueDate: input.dueDate,
      dueTime: input.dueTime && TIME_RE.test(input.dueTime) ? input.dueTime : null,
      reminderOffset:
        input.reminderOffset === undefined
          ? 0
          : input.reminderOffset === null
            ? null
            : Math.round(clamp(input.reminderOffset, -10_080, 0)),
      category: input.category,
      goalId: input.goalId || null,
      carryOver: input.carryOver === undefined ? null : input.carryOver,
      carriedFrom: null,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, tasks: [...prev.tasks, task] }));
    return task;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<TaskInput>) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) => {
        if (task.id !== id) return task;
        return {
          ...task,
          ...patch,
          title: patch.title !== undefined ? patch.title.trim().slice(0, 200) : task.title,
          notes: patch.notes !== undefined ? patch.notes.trim().slice(0, 2000) : task.notes,
          dueTime:
            patch.dueTime !== undefined
              ? patch.dueTime && TIME_RE.test(patch.dueTime)
                ? patch.dueTime
                : null
              : task.dueTime,
          reminderOffset:
            patch.reminderOffset !== undefined
              ? patch.reminderOffset === null
                ? null
                : Math.round(clamp(patch.reminderOffset, -10_080, 0))
              : task.reminderOffset,
          goalId: patch.goalId !== undefined ? patch.goalId || null : task.goalId,
          carryOver:
            patch.carryOver !== undefined
              ? patch.carryOver
              : task.carryOver,
        };
      }),
    }));
  }, []);

  const toggleTask = useCallback((id: string): ToggleResult | null => {
    const prev = dataRef.current;
    const target = prev.tasks.find((t) => t.id === id);
    if (!target) return null;
    const now = new Date();
    const today = todayKey(now);
    const prevDone = completedOnDate(prev.tasks, today).length;
    const newCompleted = !target.completed;
    const nextTasks = prev.tasks.map((t) =>
      t.id === id
        ? { ...t, completed: newCompleted, completedAt: newCompleted ? now.toISOString() : null }
        : t,
    );
    const next: AppData = { ...prev, tasks: nextTasks };
    dataRef.current = next;
    setData(next);
    const activity = getDayActivity(next, today);
    return {
      completed: newCompleted,
      activity,
      justHitTarget: newCompleted && prevDone < activity.target && activity.doneCount >= activity.target,
      streak: calcStreak(next, now).current,
    };
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  }, []);

  const addGoal = useCallback((input: GoalInput): Goal => {
    const goal: Goal = {
      id: makeId("g"),
      title: input.title.trim().slice(0, 160),
      motivation: (input.motivation ?? "").trim().slice(0, 500),
      targetDate: input.targetDate,
      category: input.category,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, goals: [...prev.goals, goal] }));
    return goal;
  }, []);

  const updateGoal = useCallback((id: string, patch: Partial<GoalInput>) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? {
              ...g,
              ...patch,
              title: patch.title !== undefined ? patch.title.trim().slice(0, 160) : g.title,
              motivation:
                patch.motivation !== undefined ? patch.motivation.trim().slice(0, 500) : g.motivation,
            }
          : g,
      ),
    }));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
      tasks: prev.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null } : t)),
    }));
  }, []);

  const addBlock = useCallback((input: ScheduleBlockInput): ScheduleBlock => {
    const block: ScheduleBlock = {
      id: makeId("b"),
      title: input.title.trim().slice(0, 160),
      startTime: input.startTime,
      endTime: input.endTime,
      days: Array.from(new Set(input.days)).sort(),
      category: input.category,
      reminderMin:
        input.reminderMin === null ? null : Math.round(clamp(input.reminderMin, 0, 1440)),
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, blocks: [...prev.blocks, block] }));
    return block;
  }, []);

  const updateBlock = useCallback((id: string, patch: Partial<ScheduleBlockInput>) => {
    setData((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => {
        if (b.id !== id) return b;
        return {
          ...b,
          ...patch,
          title: patch.title !== undefined ? patch.title.trim().slice(0, 160) : b.title,
          days: patch.days !== undefined ? Array.from(new Set(patch.days)).sort() : b.days,
          reminderMin:
            patch.reminderMin !== undefined
              ? patch.reminderMin === null
                ? null
                : Math.round(clamp(patch.reminderMin, 0, 1440))
              : b.reminderMin,
        };
      }),
    }));
  }, []);

  const deleteBlock = useCallback((id: string) => {
    setData((prev) => {
      const logs: AppData["blockLogs"] = {};
      const prefix = `${id}|`;
      for (const [k, v] of Object.entries(prev.blockLogs)) {
        if (!k.startsWith(prefix)) logs[k] = v;
      }
      return { ...prev, blocks: prev.blocks.filter((b) => b.id !== id), blockLogs: logs };
    });
  }, []);

  const setBlockLog = useCallback((blockId: string, dateKey: string, status: BlockStatus | null) => {
    setData((prev) => {
      const logs = { ...prev.blockLogs };
      const key = `${blockId}|${dateKey}`;
      if (status === null) delete logs[key];
      else logs[key] = status;
      return { ...prev, blockLogs: logs };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((prev) => {
      const s = { ...prev.settings, ...patch };
      s.dailyTarget = Math.round(clamp(s.dailyTarget, 1, 20));
      s.name = s.name.trim().slice(0, 40);
      return rolloverTasks({ ...prev, settings: s });
    });
  }, []);

  const rolloverToday = useCallback(() => {
    const day = todayKey();
    if (lastRolloverDayRef.current === day) return;
    lastRolloverDayRef.current = day;
    const next = rolloverTasks(dataRef.current, day);
    if (next !== dataRef.current) {
      dataRef.current = next;
      setData(next);
    }
  }, []);

  const applyTemplate = useCallback((template: ScheduleTemplate): number => {
    const nowIso = new Date().toISOString();
    const created: ScheduleBlock[] = template.blocks.map((b) => ({
      id: makeId("b"),
      title: b.title,
      startTime: b.startTime,
      endTime: b.endTime,
      days: [...b.days],
      category: b.category,
      reminderMin: b.reminderMin,
      createdAt: nowIso,
    }));
    setData((prev) => ({ ...prev, blocks: [...prev.blocks, ...created] }));
    return created.length;
  }, []);

  const replaceData = useCallback((raw: unknown) => {
    const next = normalizeAppData(raw, true);
    dataRef.current = next;
    lastRolloverDayRef.current = todayKey();
    setData(next);
  }, []);

  const resetData = useCallback(() => {
    const next: AppData = {
      ...createDefaultData(),
      settings: { ...DEFAULT_SETTINGS, onboarded: true },
    };
    dataRef.current = next;
    lastRolloverDayRef.current = todayKey();
    setData(next);
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      data,
      hydrated,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addGoal,
      updateGoal,
      deleteGoal,
      addBlock,
      updateBlock,
      deleteBlock,
      setBlockLog,
      updateSettings,
      rolloverToday,
      applyTemplate,
      replaceData,
      resetData,
    }),
    [
      data,
      hydrated,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addGoal,
      updateGoal,
      deleteGoal,
      addBlock,
      updateBlock,
      deleteBlock,
      setBlockLog,
      updateSettings,
      rolloverToday,
      applyTemplate,
      replaceData,
      resetData,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
