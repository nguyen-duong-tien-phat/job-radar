import { db } from "./db";
import { SOURCE_NAMES } from "./ui";

export const MODELS = { "claude-fable-5-2": "Fable 5.2", "claude-opus-5-5": "Opus 5.5", "claude-sonnet-5-5": "Sonnet 5.5", "claude-haiku-5-5": "Haiku 5.5" } as const;

export type Settings = {
  theme: "dark" | "light";
  /** manual: runs only from the "Find jobs" button; auto: also at runHour:runMinute on each of runDays (launchd). */
  mode: "manual" | "auto";
  jobsShown: number;
  runHour: number;
  runMinute: number;
  /** How automatic runs repeat: on `runDays`, or every `searchEveryDays` days. */
  schedule: "days" | "every";
  /** Weekdays an automatic run happens on, 0 = Sunday … 6 = Saturday; never empty. */
  runDays: number[];
  /** With schedule "every": days between automatic runs. */
  searchEveryDays: number;
  model: keyof typeof MODELS;
  searches: number;
  fetches: number;
  maxJobs: number;
  enoughJobs: number;
  enoughFit: number;
  /** Keys of SOURCE_NAMES that are turned off. */
  disabledSources: string[];
  /** Extra keywords for finding jobs (TopDev search and the Claude prompt), comma separated. */
  searchTerms: string;
};

export const DEFAULTS: Settings = {
  theme: "dark",
  mode: "manual",
  jobsShown: 100,
  runHour: 18,
  runMinute: 0,
  schedule: "every",
  runDays: [0, 1, 2, 3, 4, 5, 6],
  searchEveryDays: 2,
  model: "claude-sonnet-5-5",
  searches: 8,
  fetches: 15,
  maxJobs: 20,
  enoughJobs: 5,
  enoughFit: 9,
  disabledSources: [],
  searchTerms: "",
};

/** Allowed range for every number, used by the form and by validation. */
export const RANGES: Record<Exclude<keyof Settings, "theme" | "mode" | "model" | "disabledSources" | "searchTerms" | "runDays" | "schedule">, [number, number]> = {
  jobsShown: [20, 500],
  runHour: [0, 23],
  runMinute: [0, 59],
  searchEveryDays: [1, 14],
  searches: [1, 20],
  fetches: [1, 40],
  maxJobs: [5, 50],
  enoughJobs: [1, 20],
  enoughFit: [5, 10],
};

/** Stored values over defaults; anything unknown or out of range falls back to the default. */
export function getSettings(): Settings {
  const rows = db().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  return parseSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

/** Validates raw form or stored values (strings) into Settings. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const s: Settings = { ...DEFAULTS };
  if (raw.theme === "light" || raw.theme === "dark") s.theme = raw.theme;
  if (raw.mode === "manual" || raw.mode === "auto") s.mode = raw.mode;
  if (raw.schedule === "days" || raw.schedule === "every") s.schedule = raw.schedule;
  if (typeof raw.searchTerms === "string") s.searchTerms = raw.searchTerms.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 100);
  // Lists are stored as JSON; from the form they arrive as arrays.
  const list = (v: unknown): unknown => {
    if (typeof v !== "string") return v;
    try {
      return JSON.parse(v);
    } catch {
      return [];
    }
  };
  const off = list(raw.disabledSources);
  const days = list(raw.runDays);
  if (Array.isArray(days)) {
    const set = [...new Set(days.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
    if (set.length) s.runDays = set; // none picked keeps the daily default
  }
  if (Array.isArray(off)) s.disabledSources = off.filter((k): k is string => typeof k === "string" && Object.hasOwn(SOURCE_NAMES, k));
  if (typeof raw.model === "string" && Object.hasOwn(MODELS, raw.model)) s.model = raw.model as Settings["model"];
  for (const [key, [min, max]] of Object.entries(RANGES) as [keyof typeof RANGES, [number, number]][]) {
    const n = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== "" && Number.isInteger(n) && n >= min && n <= max) s[key] = n;
  }
  return s;
}

export function saveSettings(s: Settings) {
  const conn = db();
  const put = conn.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value");
  conn.exec("BEGIN");
  try {
    for (const [k, v] of Object.entries(s)) put.run(k, Array.isArray(v) ? JSON.stringify(v) : String(v));
    conn.exec("COMMIT");
  } catch (e) {
    conn.exec("ROLLBACK");
    throw e;
  }
}

/** Hard stop for a Claude run: half again above what the prompt asks, in case the model ignores the limit. */
export const hardLimit = (s: Pick<Settings, "searches" | "fetches">) => ({ searches: Math.ceil(s.searches * 1.5), fetches: Math.ceil(s.fetches * 1.5) });
