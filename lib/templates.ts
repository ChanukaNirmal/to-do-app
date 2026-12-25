import type { CategoryId } from "./types";

export interface TemplateBlock {
  title: string;
  startTime: string;
  endTime: string;
  days: number[];
  category: CategoryId;
  reminderMin: number | null;
}

export interface ScheduleTemplate {
  id: string;
  name: string;
  description: string;
  emoji: string;
  blocks: TemplateBlock[];
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];

export const SCHEDULE_TEMPLATES: ScheduleTemplate[] = [
  {
    id: "balanced",
    name: "සමතුලිත දවස",
    description: "උදෑසන චලනය, ප්‍රධාන වැඩ සහ රාත්‍රී සමාලෝචනය",
    emoji: "🌤️",
    blocks: [
      {
        title: "අවදි වී හිත හදාගන්න",
        startTime: "06:30",
        endTime: "07:00",
        days: EVERY_DAY,
        category: "personal",
        reminderMin: 0,
      },
      {
        title: "උදෑසන අභ්‍යාසය",
        startTime: "07:00",
        endTime: "07:30",
        days: EVERY_DAY,
        category: "health",
        reminderMin: 10,
      },
      {
        title: "දවසේ ප්‍රධාන වැඩ",
        startTime: "09:00",
        endTime: "12:00",
        days: WEEKDAYS,
        category: "work",
        reminderMin: 15,
      },
      {
        title: "ඉගෙනීමට වෙන් කළ කාලය",
        startTime: "17:00",
        endTime: "18:00",
        days: WEEKDAYS,
        category: "study",
        reminderMin: 10,
      },
      {
        title: "දවසේ සමාලෝචනය සහ හෙටේ සැලසුම",
        startTime: "21:00",
        endTime: "21:30",
        days: EVERY_DAY,
        category: "personal",
        reminderMin: 5,
      },
    ],
  },
  {
    id: "study",
    name: "ඉගෙනුම් දවස",
    description: "අවධානය තියාගෙන ඉගෙනීමට සැකසූ Routine එකක්",
    emoji: "📚",
    blocks: [
      {
        title: "උදෑසන නැවුම් වීම",
        startTime: "06:00",
        endTime: "06:30",
        days: EVERY_DAY,
        category: "health",
        reminderMin: 0,
      },
      {
        title: "අවධානය යොමු කරන පාඩම් කාලය",
        startTime: "07:00",
        endTime: "09:00",
        days: EVERY_DAY,
        category: "study",
        reminderMin: 10,
      },
      {
        title: "පාසල් / විශ්වවිද්‍යාල වැඩ",
        startTime: "09:30",
        endTime: "13:30",
        days: WEEKDAYS,
        category: "study",
        reminderMin: 15,
      },
      {
        title: "සවස් කාලයේ පුනරීක්ෂණය",
        startTime: "16:30",
        endTime: "18:00",
        days: WEEKDAYS,
        category: "study",
        reminderMin: 10,
      },
      {
        title: "හෙටේ පාඩම් සැලසුම",
        startTime: "21:00",
        endTime: "21:20",
        days: EVERY_DAY,
        category: "personal",
        reminderMin: 0,
      },
    ],
  },
];
