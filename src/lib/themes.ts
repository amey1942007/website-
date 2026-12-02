import type { CSSProperties } from "react";
import type { VerticalId } from "@/content/problem-statements";

/** Sodium night. One accent for the whole club. Vertical id is ignored on purpose. */
export const palette = {
  field: "#121417",
  fieldInk: "#f4f6f8",
  paper: "#f7f8f9",
  ink: "#14181f",
  muted: "#4d5866",
  accent: "#ff4d1c",
} as const;

export function themeStyle(id?: VerticalId): CSSProperties {
  void id;
  return { "--accent": palette.accent } as CSSProperties;
}
