import type { MouseEvent } from "react";

export const buttonPrimary =
  "inline-flex h-10 shrink-0 items-center whitespace-nowrap justify-center rounded-md bg-signal px-5 text-sm font-semibold text-ink transition-colors hover:bg-signal-bright disabled:cursor-wait disabled:opacity-60";

export const buttonSecondary =
  "inline-flex h-10 shrink-0 items-center whitespace-nowrap justify-center rounded-md border border-seam-strong px-5 text-sm font-medium text-paper transition-colors hover:border-steel hover:bg-seam disabled:cursor-wait disabled:opacity-60";

/** onMouseDown for a modal <dialog> whose content fills it: a press on the backdrop lands on the dialog itself, so close it. */
export const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
};

/** A right-hand sheet: a modal <dialog> pinned to the right edge; each caller adds its width. */
export const sheet =
  "sheet m-0 ml-auto h-dvh max-h-none max-w-none flex-col rounded-none border-0 border-l border-seam-strong bg-slate p-0 text-paper backdrop:bg-black/60 open:flex";

/** Score bands carry colour: strong green, workable amber, weak grey. */
export const scoreText = (s: number) => (s >= 75 ? "text-good" : s >= 55 ? "text-warm" : "text-steel");
export const scoreBar = (s: number) => (s >= 75 ? "bg-good" : s >= 55 ? "bg-warm" : "bg-steel");

const two = (n: number) => String(n).padStart(2, "0");

/** "20:29 28/11", local time. Built by hand: Intl's vi-VN separators differ between ICU versions. */
export function updatedAt(iso: string): string {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())} ${two(d.getDate())}/${two(d.getMonth() + 1)}`;
}

/** "3h", "yesterday", "5d", "2mo" since an ISO date. */
export function ago(iso: string | null, now = Date.now()): string {
  const hours = (now - Date.parse(iso ?? "")) / 3_600_000;
  if (!Number.isFinite(hours)) return "—";
  if (hours < 1) return "just now";
  if (hours < 24) return `${Math.floor(hours)}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  return days < 60 ? `${days}d` : `${Math.floor(days / 30)}mo`;
}

/** Sources that can be turned off in Settings; "ats" stands for every company careers page. */
export const SOURCE_NAMES: Record<string, string> = {
  ats: "Company careers pages",
  remoteok: "Remote OK",
  arbeitnow: "Arbeitnow",
  weworkremotely: "We Work Remotely",
  "hn-hiring": "HN Who is hiring",
  topdev: "TopDev",
  vieclam24h: "Vieclam24h",
  careerlink: "CareerLink",
  "123job": "123job",
  "claude-search": "Claude web search",
};

/** Where each source's jobs come from, for grouping in Settings. */
export const SOURCE_GROUPS: { title: string; keys: string[] }[] = [
  { title: "Vietnam", keys: ["topdev", "vieclam24h", "careerlink", "123job"] },
  { title: "International", keys: ["remoteok", "arbeitnow", "weworkremotely", "hn-hiring"] },
  { title: "Companies & web search", keys: ["ats", "claude-search"] },
];

export const sourceName = (source: string) => SOURCE_NAMES[source] ?? "Company careers page";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The first time at hour:minute after `after` (and after `notBefore`, ms) that falls on one of `days` (0 = Sunday). */
export function nextRunAt(hour: number, minute: number, days: number[], after = new Date(), notBefore = 0): Date {
  after = new Date(Math.max(after.getTime(), notBefore));
  for (let i = 0; i <= 7; i++) {
    const at = new Date(after);
    at.setDate(at.getDate() + i);
    at.setHours(hour, minute, 0, 0);
    if (at > after && days.includes(at.getDay())) return at;
  }
  return after; // unreachable for a non-empty `days`
}

/** "today", "tomorrow" or the weekday name of a date. */
export function dayLabel(at: Date, now = new Date()): string {
  const diff = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  return diff === 0 ? "today" : diff === 1 ? "tomorrow" : WEEKDAYS[at.getDay()];
}

/** "Every day", "Weekdays", "Weekends" or "Mon, Wed, Fri" (Monday first); none picked means every day. */
export function describeDays(days: number[]): string {
  const picked = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  const key = picked.join();
  if (!picked.length || picked.length === 7) return "Every day";
  if (key === "1,2,3,4,5") return "Weekdays";
  if (key === "6,0") return "Weekends";
  return picked.map((d) => WEEKDAYS[d]).join(", ");
}
