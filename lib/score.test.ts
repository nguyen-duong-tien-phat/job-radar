import { describe, expect, it } from "vitest";
import { dedupe, type JobRow, scoreJob } from "./score";

const now = Date.parse("2026-11-28T00:00:00Z");
const job = (over: Partial<JobRow> = {}): JobRow => ({
  id: 1,
  url: "https://x/1",
  source: "topdev",
  official: 0,
  company: "Acme",
  title: "Backend Engineer",
  location: "Hà Nội",
  remote: 0,
  description: "Node.js, TypeScript, PostgreSQL, Kafka",
  salary: null,
  posted_at: "2026-11-27T00:00:00Z",
  first_seen: "2026-11-27T00:00:00Z",
  viewed_at: null,
  saved_at: null,
  ...over,
});
const profile = { skills: ["node.js", "TypeScript", "PostgreSQL", "Docker"], locations: ["hn"] };

describe("scoreJob", () => {
  it("explains the score with matched and missing skills", () => {
    const s = scoreJob(job(), profile, now);
    expect(s.matched).toEqual(["TypeScript", "Node.js", "PostgreSQL"]);
    expect(s.missing).toEqual(["Kafka"]);
    // skills 3/5*50 + 3/4*20 = 45, location 20, fresh 10
    expect(s.score).toBe(75);
  });

  it("ranks a job in the wrong city and old below the same job nearby and new", () => {
    const near = scoreJob(job(), profile, now).score;
    const far = scoreJob(job({ location: "Đà Nẵng", posted_at: "2026-09-01T00:00:00Z" }), profile, now).score;
    expect(far).toBe(near - 15 - 10);
  });

  it("gives remote jobs full location points when the user wants remote", () => {
    expect(scoreJob(job({ location: "Anywhere", remote: 1 }), { ...profile, locations: ["remote"] }, now).score).toBe(75);
  });

  it("gives half skill marks when the posting names no known skill", () => {
    expect(scoreJob(job({ description: "Mô tả ngắn", title: "Developer" }), profile, now).score).toBe(35 + 20 + 10);
  });
});

describe("dedupe", () => {
  it("keeps the official posting of the same job from two sources", () => {
    const a = scoreJob(job({ id: 1, company: "Công ty TNHH Acme", source: "topdev" }), profile, now);
    const b = scoreJob(job({ id: 2, company: "ACME", source: "lever:acme", official: 1, description: "" }), profile, now);
    expect(dedupe([a, b]).map((j) => j.id)).toEqual([2]);
  });
});

describe("sortJobs", () => {
  const a = scoreJob(job({ id: 1, first_seen: "2026-11-20T00:00:00Z", posted_at: "2026-11-27T00:00:00Z" }), profile, now);
  const b = scoreJob(job({ id: 2, first_seen: "2026-11-27T00:00:00Z", posted_at: "2026-11-01T00:00:00Z", description: "Kafka" }), profile, now);
  it("newest found first by default, best match and posted date on request", async () => {
    const { sortJobs } = await import("./score");
    expect(sortJobs([a, b], "new").map((j) => j.id)).toEqual([2, 1]);
    expect(sortJobs([b, a], "match").map((j) => j.id)).toEqual([1, 2]);
    expect(sortJobs([b, a], "posted").map((j) => j.id)).toEqual([1, 2]);
  });
});

describe("filterJobs", () => {
  it("keeps rows by label", async () => {
    const { filterJobs } = await import("./score");
    const rows = [
      job({ id: 1, first_seen: "2026-11-28T10:00:00Z" }),
      job({ id: 2, viewed_at: "2026-11-28T11:00:00Z" }),
      job({ id: 3, saved_at: "2026-11-28T12:00:00Z", viewed_at: "2026-11-28T12:00:00Z" }),
    ];
    const isNew = (f: string) => f >= "2026-11-28T00:00:00Z";
    const ids = (f: Parameters<typeof filterJobs>[1]) => filterJobs(rows, f, isNew).map((j) => j.id);
    expect(ids("all")).toEqual([1, 2, 3]);
    expect(ids("new")).toEqual([1]);
    expect(ids("unviewed")).toEqual([1]);
    expect(ids("viewed")).toEqual([2, 3]);
    expect(ids("saved")).toEqual([3]);
  });
});

describe("searchJobs", () => {
  it("matches every word in title, company, location or skills, ignoring accents", async () => {
    const { searchJobs } = await import("./score");
    const a = scoreJob(job({ id: 1, title: "Backend Engineer", company: "Acme", location: "Hà Nội" }), profile, now);
    const b = scoreJob(job({ id: 2, title: "QA Tester", company: "Beta", location: "TP.HCM", description: "Selenium" }), profile, now);
    expect(searchJobs([a, b], "ha noi backend").map((j) => j.id)).toEqual([1]);
    expect(searchJobs([a, b], "selenium").map((j) => j.id)).toEqual([2]);
    expect(searchJobs([a, b], "  ").map((j) => j.id)).toEqual([1, 2]);
  });
});

describe("filterFacets", () => {
  it("filters by source, area and minimum score", async () => {
    const { filterFacets, jobArea } = await import("./score");
    const a = scoreJob(job({ id: 1, source: "topdev", location: "Quận 1, Hồ Chí Minh" }), profile, now);
    const b = scoreJob(job({ id: 2, source: "lever:acme", official: 1, location: "Anywhere", remote: 1 }), profile, now);
    const c = scoreJob(job({ id: 3, source: "123job", location: "Cần Thơ", description: "" }), profile, now);
    expect([a, b, c].map(jobArea)).toEqual(["hcm", "remote", "other"]);
    const ids = (f: Parameters<typeof filterFacets>[1]) => filterFacets([a, b, c], f).map((j) => j.id);
    expect(ids({ source: "", area: "", min: 0 })).toEqual([1, 2, 3]);
    expect(ids({ source: "ats", area: "", min: 0 })).toEqual([2]);
    expect(ids({ source: "topdev", area: "hcm", min: 0 })).toEqual([1]);
    expect(ids({ source: "", area: "", min: 60 })).toEqual([1, 2]); // c scores 50
  });
});

describe("lastRunSummary", () => {
  it("groups the latest run by source, company pages together, most new first", async () => {
    process.env.JOB_RADAR_DB = ":memory:";
    const { recordRun } = await import("./jobs");
    const { lastRunSummary } = await import("./score");
    recordRun("topdev", "2026-11-20T10:00:00.000Z", { ok: true, fetched: 9, kept: 5, added: 5 }); // an older run
    recordRun("topdev", "2026-11-29T10:00:00.000Z", { ok: true, fetched: 9, kept: 8, added: 1 });
    recordRun("lever:a", "2026-11-29T10:00:01.000Z", { ok: true, fetched: 4, kept: 2, added: 2 });
    recordRun("greenhouse:b", "2026-11-29T10:00:02.000Z", { ok: true, fetched: 3, kept: 1, added: 1 });
    recordRun("claude-search", "2026-11-29T10:00:03.000Z", { ok: false, fetched: 0, kept: 0, added: 0, error: "not logged in" });
    const s = lastRunSummary();
    expect(s?.at).toBe("2026-11-29T10:00:00.000Z");
    expect(s?.results).toEqual([
      { source: "ats", kept: 3, added: 3, ok: true, error: null },
      { source: "topdev", kept: 8, added: 1, ok: true, error: null },
      { source: "claude-search", kept: 0, added: 0, ok: false, error: "not logged in" },
    ]);
  });
});
