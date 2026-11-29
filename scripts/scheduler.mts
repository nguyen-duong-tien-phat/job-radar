// The schedule inside Docker (launchd does this on a Mac): checks the settings every 20 s and starts ops/daily.sh
// at the run time on the chosen days. daily.sh itself still applies the "every N days" check.
import { spawn } from "node:child_process";
import { runningPid } from "../lib/run";
import { getSettings } from "../lib/settings";

let lastFired = "";
setInterval(() => {
  const s = getSettings();
  const now = new Date();
  const key = `${now.toDateString()} ${now.getHours()}:${now.getMinutes()}`;
  const due = s.mode === "auto" && now.getHours() === s.runHour && now.getMinutes() === s.runMinute && (s.schedule === "every" || s.runDays.includes(now.getDay()));
  if (!due || key === lastFired || runningPid()) return;
  lastFired = key;
  spawn("/bin/bash", ["ops/daily.sh"], { detached: true, stdio: "ignore" }).unref();
}, 20_000);
