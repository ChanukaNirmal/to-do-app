import { todayKey } from "./dates";
import type { AppData, Settings, Task } from "./types";

/** Resolve whether an unfinished task should be shown again on the next day. */
export function taskCarriesOver(task: Task, settings: Settings): boolean {
  return task.carryOver === null ? settings.carryOver : task.carryOver;
}

/**
 * Move unfinished tasks that opted into carry-over from past days into `today`.
 * Tasks that opted out stay on their original date and are not shown in Today's
 * list — the evening "plan tomorrow" reminder prompts the user to add them anew.
 */
export function rolloverTasks(data: AppData, day: string = todayKey()): AppData {
  let changed = false;
  const tasks = data.tasks.map((task) => {
    if (task.completed || task.dueDate >= day || !taskCarriesOver(task, data.settings)) {
      return task;
    }
    changed = true;
    return {
      ...task,
      dueDate: day,
      deadlineType: "today" as const,
      carriedFrom: task.carriedFrom ?? task.dueDate,
      reminderOffset: task.reminderOffset ?? 0,
    };
  });
  return changed ? { ...data, tasks } : data;
}
