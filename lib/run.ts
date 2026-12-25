// A crawl + web search (scripts/run.mts), running in the background.
import { spawn } from "node:child_process";
import { readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, db } from "./db";

export const PID_FILE = path.join(DATA_DIR, "run.pid");

/** The pid of a run in progress (from the app or the schedule), or null. */
export function runningPid(): number | null {
  try {
    const pid = Number(readFileSync(PID_FILE, "utf8"));
    process.kill(pid, 0); // throws when no such process
    return pid;
  } catch {
    return null;
  }
}

/** Minutes since the running run started (the pid file is written at its start), or null when none runs. */
export function runningMinutes(now = Date.now()): number | null {
  if (!runningPid()) return null;
  try {
    return Math.floor((now - statSync(PID_FILE).mtimeMs) / 60_000);
  } catch {
    return null;
  }
}

/** Starts a run unless one is already going. A scheduled one (not forced) stops by itself when none is due. */
export function startRun(force = true): boolean {
  if (runningPid()) return false;
  db(); // ensures data/ exists
  // The desktop app has the scripts bundled; from source they go through tsx.
  const bundled = process.env.JOB_RADAR_SCRIPTS;
  const script = bundled ? [path.join(bundled, "run.mjs")] : ["--import", "tsx", path.join("scripts", "run.mts")];
  const child = spawn(process.execPath, [...script, ...(force ? ["--force"] : [])], { detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", () => rmSync(PID_FILE, { force: true }));
  // Written here too so the board shows "running" before the script gets to write it.
  if (child.pid) writeFileSync(PID_FILE, String(child.pid));
  child.unref();
  return true;
}
