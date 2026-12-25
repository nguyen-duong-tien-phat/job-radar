// The schedule inside Docker and the desktop app (launchd does this from source on a Mac): checks the settings every
// 20 s and starts a run at the run time on the chosen days. scripts/run.mts itself still applies the "every N days" check.
import { startRun } from "../lib/run";
import { getSettings } from "../lib/settings";

let lastFired = "";
setInterval(() => {
  const s = getSettings();
  const now = new Date();
  const key = `${now.toDateString()} ${now.getHours()}:${now.getMinutes()}`;
  const due = s.mode === "auto" && now.getHours() === s.runHour && now.getMinutes() === s.runMinute && (s.schedule === "every" || s.runDays.includes(now.getDay()));
  if (!due || key === lastFired) return;
  lastFired = key;
  startRun(false);
}, 20_000);
