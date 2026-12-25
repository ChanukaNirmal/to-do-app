export type CategoryId = "work" | "study" | "health" | "personal" | "other";

export type DeadlineType = "today" | "week" | "custom";

export type ThemePref = "light" | "dark" | "system";

export type CelebrationStyle = "video" | "confetti" | "glow" | "off";

export type ViewId = "today" | "schedule" | "goals" | "insights" | "settings";

export type BlockStatus = "done" | "skipped";

export interface Task {
  id: string;
  title: string;
  notes: string;
  deadlineType: DeadlineType;
  /** Local calendar day in YYYY-MM-DD */
  dueDate: string;
  /** Local time in HH:mm, or null for "any time that day" */
  dueTime: string | null;
  /** Minutes before the due moment. 0 = at the moment, null = no reminder */
  reminderOffset: number | null;
  category: CategoryId;
  goalId: string | null;
  /** null = follow Settings.carryOver; true/false = per-task override */
  carryOver: boolean | null;
  /** Original due date when an unfinished task was rolled into a later day */
  carriedFrom: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface TaskInput {
  title: string;
  notes?: string;
  deadlineType: DeadlineType;
  dueDate: string;
  dueTime?: string | null;
  reminderOffset?: number | null;
  category: CategoryId;
  goalId?: string | null;
  carryOver?: boolean | null;
}

export interface Goal {
  id: string;
  title: string;
  motivation: string;
  /** Local calendar day in YYYY-MM-DD */
  targetDate: string;
  category: CategoryId;
  createdAt: string;
}

export interface GoalInput {
  title: string;
  motivation?: string;
  targetDate: string;
  category: CategoryId;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  /** JS weekdays: 0 = Sunday … 6 = Saturday */
  days: number[];
  category: CategoryId;
  /** Minutes before start time. 0 = at start, null = no reminder */
  reminderMin: number | null;
  createdAt: string;
}

export interface ScheduleBlockInput {
  title: string;
  startTime: string;
  endTime: string;
  days: number[];
  category: CategoryId;
  reminderMin: number | null;
}

export interface Settings {
  name: string;
  dailyTarget: number;
  daySummaryTime: string;
  autoSummary: boolean;
  defaultReminderTime: string;
  /** Automatically show unfinished tasks again on the next day */
  carryOver: boolean;
  /** Evening reminder to add tomorrow's tasks when carryOver is off */
  tomorrowReminderEnabled: boolean;
  tomorrowReminderTime: string;
  /** What to show when Today Missions, a Goal, or the Daily Routine reaches 100% */
  celebration: CelebrationStyle;
  theme: ThemePref;
  onboarded: boolean;
}

/** Key format: `${blockId}|${YYYY-MM-DD}` */
export type BlockLogs = Record<string, BlockStatus>;

export interface AppData {
  version: 1;
  tasks: Task[];
  goals: Goal[];
  blocks: ScheduleBlock[];
  blockLogs: BlockLogs;
  settings: Settings;
}

export interface EntitlementInfo {
  active: boolean;
  lifetime: boolean;
  validUntil: string | null;
  grantedAt?: string;
  planDays?: number;
}
