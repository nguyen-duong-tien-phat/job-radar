// Exit 0 when a scheduled run is due, 3 when not (ops/daily.sh then stops).
// Weekday schedules are already fired by launchd on those days; "every N days" waits until N days since the last run.
import { latestRunStart } from "../lib/score";
import { getSettings } from "../lib/settings";

const s = getSettings();
const last = latestRunStart();
const hours = last ? (Date.now() - Date.parse(last)) / 3_600_000 : Infinity;
// 4 hours of slack for a scheduler that fires a little early
process.exit(s.schedule === "every" && hours < s.searchEveryDays * 24 - 4 ? 3 : 0);
