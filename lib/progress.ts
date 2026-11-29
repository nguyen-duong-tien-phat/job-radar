// Live progress of a run, written by the crawl and the Claude search (each to its own file, since they run
// side by side in separate processes) and read by the board while a run is going.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./db";

export type CrawlProgress = { total: number; done: string[]; running: string[]; added: number };
export type ClaudeProgress = {
  phase: "checking" | "searching" | "saving" | "done" | "skipped" | "failed";
  model: string;
  searches: number;
  fetches: number;
  maxSearches: number;
  maxFetches: number;
  note?: string;
};

const file = (name: "crawl" | "claude") => path.join(DATA_DIR, `progress-${name}.json`);

/** Written to a temp file and renamed, so a reader never sees half a file. */
export function writeProgress(name: "crawl", p: CrawlProgress): void;
export function writeProgress(name: "claude", p: ClaudeProgress): void;
export function writeProgress(name: "crawl" | "claude", p: CrawlProgress | ClaudeProgress) {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${file(name)}.tmp`;
  writeFileSync(tmp, JSON.stringify(p));
  renameSync(tmp, file(name));
}

export function readProgress(): { crawl: CrawlProgress | null; claude: ClaudeProgress | null } {
  const read = <T,>(name: "crawl" | "claude"): T | null => {
    try {
      return JSON.parse(readFileSync(file(name), "utf8")) as T;
    } catch {
      return null;
    }
  };
  return { crawl: read<CrawlProgress>("crawl"), claude: read<ClaudeProgress>("claude") };
}
