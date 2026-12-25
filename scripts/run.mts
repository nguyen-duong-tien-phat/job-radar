// One run: crawl every source and the Claude web search, side by side (they do not depend on each other).
// Scheduled runs pass no args and stop at once unless one is due; "Find jobs" passes --force.
// Runs from source through tsx (ops/daily.sh) and, in the desktop app, bundled next to the other scripts.
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readdirSync, rmSync, writeFileSync, writeSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA_DIR } from "../lib/db";
import { PID_FILE } from "../lib/run";
import { latestRunStart } from "../lib/score";
import { getSettings } from "../lib/settings";

/** Weekday schedules already fire on those days only; "every N days" waits until N days since the last run. */
function due() {
  const s = getSettings();
  const last = latestRunStart();
  const hours = last ? (Date.now() - Date.parse(last)) / 3_600_000 : Infinity;
  // 4 hours of slack for a scheduler that fires a little early
  return s.schedule !== "every" || hours >= s.searchEveryDays * 24 - 4;
}

const args = process.argv.slice(2);
if (!args.includes("--force") && !due()) process.exit(0);

mkdirSync(path.join(DATA_DIR, "logs"), { recursive: true });
writeFileSync(PID_FILE, String(process.pid));
process.on("exit", () => rmSync(PID_FILE, { force: true }));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => process.exit(1));
// the board shows this run's progress only
for (const f of readdirSync(DATA_DIR)) if (/^progress-.*\.json$/.test(f)) rmSync(path.join(DATA_DIR, f), { force: true });

const now = new Date();
const log = openSync(path.join(DATA_DIR, "logs", `${now.toISOString().slice(0, 7)}.log`), "a");
writeSync(log, `=== ${now.toISOString()} ${args.join(" ")}\n`);
const self = fileURLToPath(import.meta.url);
const script = (name: string, ...rest: string[]) =>
  new Promise<void>((done) => {
    // execArgv carries the tsx loader when running from source
    const child = spawn(process.execPath, [...process.execArgv, path.join(path.dirname(self), name + path.extname(self)), ...rest], { stdio: ["ignore", log, log], windowsHide: true });
    child.on("error", (e) => {
      writeSync(log, `${name}: ${e.message}\n`);
      done();
    });
    child.on("close", () => done());
  });
await Promise.all([script("crawl"), script("claude-search", ...args)]);
closeSync(log);
