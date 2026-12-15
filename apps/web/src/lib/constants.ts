import {
  CheckSquareOffset,
  ClockCounterClockwise,
  GitDiff,
  Kanban,
  ListMagnifyingGlass,
  SquaresFour,
  TerminalWindow,
} from "@phosphor-icons/react";
import type { View } from "../../../../packages/shared/state.ts";

export const PAGES = [
  {
    name: "Overview",
    title: "Release Overview",
    subtitle:
      "Grouped SARIF findings, Gemini triage runs, and release sign-off status.",
    icon: SquaresFour,
  },
  {
    name: "Findings",
    title: "Findings",
    subtitle:
      "Inspect every grouped finding, rule identifier, and raw SARIF pointer.",
    icon: ListMagnifyingGlass,
  },
  {
    name: "Reviews",
    title: "Human Reviews",
    subtitle:
      "Review prioritized proposals, edit ownership, and authorize remediation tickets.",
    icon: CheckSquareOffset,
  },
  {
    name: "Tickets",
    title: "Remediation Tickets",
    subtitle:
      "Track approved engineering actions until human verification confirms closure.",
    icon: Kanban,
  },
  {
    name: "Compare",
    title: "Release Comparison",
    subtitle:
      "Compare baseline scans against follow-up builds to verify fixes and catch regressions.",
    icon: GitDiff,
  },
  {
    name: "History",
    title: "Activity History",
    subtitle:
      "Chronological workspace record of imports, triage runs, reviews, and ticket updates.",
    icon: ClockCounterClockwise,
  },
  {
    name: "CLI & MCP",
    title: "CLI & MCP",
    subtitle:
      "Connect local terminals and Model Context Protocol clients using bearer credentials.",
    icon: TerminalWindow,
  },
] as const;

export const LEVEL_LABELS: Record<string, string> = {
  error: "Critical",
  warning: "Warning",
  note: "Advisory",
  none: "Unrated",
  unknown: "Pending",
};

export const FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "error", label: "Critical" },
  { key: "warning", label: "Warning" },
  { key: "note", label: "Advisory" },
] as const;

/**
 * Backend API wire values preserved intact for untouched Zod enum validation.
 */
export const ANALYSIS_GOALS = [
  {
    wire: "Prioritaskan risiko rilis",
    label: "Prioritize release blockers",
  },
  {
    wire: "Periksa bukti yang berbeda",
    label: "Inspect conflicting evidence",
  },
] as const;

export async function api(path: string, body?: object) {
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await res.json()) as View & { error: string; key: string };
  if (res.status === 401 && path === "state") throw Error("expired");
  if (!res.ok) throw Error(result.error);
  return result;
}
