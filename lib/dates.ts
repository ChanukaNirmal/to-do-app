export const WEEKDAY_SHORT = ["ඉරි", "සඳු", "අඟ", "බදා", "බ්‍රහ", "සිකු", "සෙන"] as const;
export const WEEKDAY_LONG = [
  "ඉරිදා",
  "සඳුදා",
  "අඟහරුවාදා",
  "බදාදා",
  "බ්‍රහස්පතින්දා",
  "සිකුරාදා",
  "සෙනසුරාදා",
] as const;
export const MONTHS = [
  "ජනවාරි",
  "පෙබරවාරි",
  "මාර්තු",
  "අප්‍රේල්",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝස්තු",
  "සැප්තැම්බර්",
  "ඔක්තෝබර්",
  "නොවැම්බර්",
  "දෙසැම්බර්",
] as const;
export const MONTHS_SHORT = [
  "ජන",
  "පෙබ",
  "මාර්",
  "අප්‍රේ",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝ",
  "සැප්",
  "ඔක්",
  "නොවැ",
  "දෙසැ",
] as const;

export const DAY_MS = 86_400_000;

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function addDaysKey(key: string, days: number): string {
  return toDateKey(addDays(fromDateKey(key), days));
}

/** Monday 00:00 of the calendar week containing `date`. */
export function getWeekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  return addDays(d, -offset);
}

/** Sunday of the calendar week containing `date`. */
export function getWeekEnd(date: Date): Date {
  return addDays(getWeekStart(date), 6);
}

export function getWeekDayKeys(date: Date | string): string[] {
  const d = typeof date === "string" ? fromDateKey(date) : date;
  const start = getWeekStart(d);
  return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(start, i)));
}

/** Whole calendar days from `fromKey` to `toKey` (positive when toKey is later). */
export function diffCalendarDays(fromKey: string, toKey: string): number {
  const a = fromDateKey(fromKey);
  const b = fromDateKey(toKey);
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY_MS);
}

export function combineDateTime(dateKey: string, time: string | null | undefined, fallback = "00:00"): Date {
  const base = fromDateKey(dateKey);
  const [h, m] = (time || fallback).split(":").map(Number);
  base.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return base;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(total: number): string {
  const normalized = ((total % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(normalized / 60))}:${pad2(normalized % 60)}`;
}

export function formatDuration(startTime: string, endTime: string): string {
  let mins = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (mins < 0) mins += 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `පැය ${h}ක් මිනිත්තු ${m}ක්`;
  if (h) return `පැය ${h}ක්`;
  return `මිනිත්තු ${m}ක්`;
}

export function formatDayHeading(key: string, withYear = false): string {
  const d = fromDateKey(key);
  const base = `${WEEKDAY_LONG[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return withYear ? `${base}, ${d.getFullYear()}` : base;
}

export function formatShortDate(key: string, withWeekday = false): string {
  const d = fromDateKey(key);
  const base = `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
  return withWeekday ? `${WEEKDAY_SHORT[d.getDay()]}, ${base}` : base;
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} · ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "දැන්";
  const totalMin = Math.ceil(ms / 60_000);
  if (totalMin < 60) return `මිනිත්තු ${totalMin}කින්`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) return m ? `පැය ${h}යි මිනිත්තු ${m}කින්` : `පැය ${h}කින්`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `දින ${d}කින් පැය ${rh}කින්` : `දින ${d}කින්`;
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return "සුබ රාත්‍රියක්";
  if (hour < 12) return "සුබ උදෑසනක්";
  if (hour < 17) return "සුබ දහවලක්";
  if (hour < 20) return "සුබ සවසක්";
  return "සුබ රාත්‍රියක්";
}

export function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / DAY_MS);
}

export function nextOccurrenceOfTime(time: string, now: Date): Date {
  const [h, m] = time.split(":").map(Number);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next;
}

export function getNextSevenDays(fromKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysKey(fromKey, i));
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
