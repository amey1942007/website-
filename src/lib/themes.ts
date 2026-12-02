import type { CSSProperties } from "react";
import type { VerticalId } from "@/content/problem-statements";

/** One blueprint sheet. Verticals change only the title-block accent. */
export const blueprint = {
  sheet: "#d5e4f0",
  paper: "#f5f9fc",
  ink: "#10283f",
  muted: "#34556f",
  rule: "#8aafc9",
  ruleStrong: "#1a4f86",
  ok: "#14633c",
  bad: "#8f2d2d",
} as const;

export const accents: Record<VerticalId, string> = {
  coding: "#1a4f86",
  mechanical: "#8c3a2a",
  electronics: "#1d6a48",
};

export const sheetNumbers: Record<VerticalId, string> = {
  coding: "CS-01",
  mechanical: "MD-01",
  electronics: "EE-01",
};

export function themeStyle(id: VerticalId): CSSProperties {
  return { "--accent": accents[id] } as CSSProperties;
}
