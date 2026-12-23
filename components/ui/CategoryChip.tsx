"use client";

import React from "react";
import {
  BriefcaseBusiness,
  GraduationCap,
  HeartPulse,
  Layers,
  UserRound,
} from "lucide-react";
import type { CategoryId } from "@/lib/types";
import { CATEGORY_LABEL } from "@/lib/categories";

const ICONS = {
  work: BriefcaseBusiness,
  study: GraduationCap,
  health: HeartPulse,
  personal: UserRound,
  other: Layers,
} as const;

export function CategoryIcon({ category, size = 15 }: { category: CategoryId; size?: number }) {
  const Icon = ICONS[category] ?? Layers;
  return <Icon size={size} strokeWidth={2.1} aria-hidden="true" />;
}

export function CategoryChip({
  category,
  className = "",
  short = false,
}: {
  category: CategoryId;
  className?: string;
  short?: boolean;
}) {
  return (
    <span className={`cat-${category} cat-soft cat-text pill ${className}`}>
      <CategoryIcon category={category} size={12} />
      {short ? CATEGORY_LABEL[category].replace("රැකියාව", "රැකියා").replace("අධ්‍යාපනය", "අධ්‍යාපන").replace("සෞඛ්‍යය", "සෞඛ්‍ය").replace("පෞද්ගලික", "පෞද්ගලික") : CATEGORY_LABEL[category]}
    </span>
  );
}
