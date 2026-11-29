import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULTS, hardLimit, parseSettings } from "./settings";

beforeAll(() => {
  process.env.JOB_RADAR_DB = ":memory:";
});

describe("parseSettings", () => {
  it("accepts valid values and keeps defaults for bad or missing ones", () => {
    const s = parseSettings({ theme: "light", mode: "auto", jobsShown: "50", runHour: "25", searches: "3.5", model: "claude-opus-5-5", enoughFit: "10" });
    expect(s).toEqual({ ...DEFAULTS, theme: "light", mode: "auto", jobsShown: 50, model: "claude-opus-5-5", enoughFit: 10 });
    expect(parseSettings({ model: "gpt-5" }).model).toBe(DEFAULTS.model);
    expect(parseSettings({ disabledSources: '["topdev","nope"]' }).disabledSources).toEqual(["topdev"]);
    expect(parseSettings({ disabledSources: ["claude-search"] }).disabledSources).toEqual(["claude-search"]);
    expect(parseSettings({ schedule: "days" }).schedule).toBe("days");
    expect(parseSettings({ schedule: "weekly" }).schedule).toBe(DEFAULTS.schedule);
    expect(parseSettings({ runDays: ["5", 1, "1", 9, "x"] }).runDays).toEqual([1, 5]);
    expect(parseSettings({ runDays: "[0,6]" }).runDays).toEqual([0, 6]);
    expect(parseSettings({ runDays: [] }).runDays).toEqual(DEFAULTS.runDays);
    expect(parseSettings({ searchTerms: "  golang,\n fintech " }).searchTerms).toBe("golang,  fintech");
  });
});

describe("saveSettings / getSettings", () => {
  it("round-trips through the database", async () => {
    const { getSettings, saveSettings } = await import("./settings");
    expect(getSettings()).toEqual(DEFAULTS);
    saveSettings({ ...DEFAULTS, runHour: 7, model: "claude-haiku-5-5", disabledSources: ["careerlink"] });
    expect(getSettings()).toMatchObject({ runHour: 7, model: "claude-haiku-5-5", disabledSources: ["careerlink"] });
  });
});

it("hardLimit is 1.5x the asked limit, rounded up", () => {
  expect(hardLimit({ searches: 8, fetches: 15 })).toEqual({ searches: 12, fetches: 23 });
});

describe("plistXml", () => {
  it("runs ops/daily.sh at the set time with escaped paths", async () => {
    const { plistXml } = await import("./schedule");
    const x = plistXml("/Users/a&b/job-radar", ["/opt/node/bin", "/opt/homebrew/bin"], 7, 5, [0, 1, 2, 3, 4, 5, 6]);
    expect(x).toContain("<string>/Users/a&amp;b/job-radar/ops/daily.sh</string>");
    expect(x).toContain("<string>/opt/node/bin:/opt/homebrew/bin:/usr/bin:/bin</string>");
    expect(x).toContain("<key>Hour</key><integer>7</integer><key>Minute</key><integer>5</integer>");
    expect(x).not.toContain("Weekday");
  });

  it("runs once per chosen weekday", async () => {
    const { plistXml } = await import("./schedule");
    const x = plistXml("/r", [], 7, 5, [1, 5]);
    expect(x).toContain("<array><dict><key>Weekday</key><integer>1</integer><key>Hour</key>");
    expect(x.match(/<key>Weekday<\/key>/g)).toHaveLength(2);
  });
});

describe("run days", () => {
  it("finds the next chosen weekday and names it", async () => {
    const { dayLabel, describeDays, nextRunAt } = await import("./ui");
    const now = new Date(2026, 10, 25, 12, 0); // Wednesday
    const all = [0, 1, 2, 3, 4, 5, 6];
    expect(dayLabel(nextRunAt(18, 0, all, now), now)).toBe("today");
    expect(dayLabel(nextRunAt(8, 0, all, now), now)).toBe("tomorrow");
    expect(dayLabel(nextRunAt(18, 0, [1], now), now)).toBe("Mon");
    expect(dayLabel(nextRunAt(8, 0, [3], now), now)).toBe("Wed"); // today's time has passed: next week
    expect(describeDays([])).toBe("Every day");
    expect(describeDays([5, 1, 2, 3, 4])).toBe("Weekdays");
    expect(describeDays([0, 6])).toBe("Weekends");
    expect(describeDays([5, 1, 3])).toBe("Mon, Wed, Fri");
  });
});
