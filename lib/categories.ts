import type { CategoryId } from "./types";

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  short: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: "work", label: "රැකියාව", short: "රැකියා" },
  { id: "study", label: "අධ්‍යාපනය", short: "අධ්‍යාපන" },
  { id: "health", label: "සෞඛ්‍යය", short: "සෞඛ්‍ය" },
  { id: "personal", label: "පෞද්ගලික", short: "පෞද්ගලික" },
  { id: "other", label: "වෙනත්", short: "වෙනත්" },
];

export const CATEGORY_LABEL: Record<CategoryId, string> = {
  work: "රැකියාව",
  study: "අධ්‍යාපනය",
  health: "සෞඛ්‍යය",
  personal: "පෞද්ගලික",
  other: "වෙනත්",
};

export const CATEGORY_IDS: CategoryId[] = CATEGORIES.map((c) => c.id);
