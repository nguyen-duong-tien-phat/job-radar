import Link from "next/link";
import type { ReactNode } from "react";
import type { Profile } from "@/lib/db";
import {
  type Area,
  AREAS,
  type Filter,
  filterFacets,
  FILTERS,
  filterJobs,
  MIN_SCORES,
  lastCrawlAt,
  lastRunSummary,
  latestRunStart,
  rankedJobs,
  searchJobs,
  type Sort,
  SORTS,
  sortJobs,
} from "@/lib/score";
import { readProgress } from "@/lib/progress";
import { runningMinutes } from "@/lib/run";
import { scheduleInstalled } from "@/lib/schedule";
import {
  claudeConnected,
  companyCount,
  lastSearchError,
  lastSearchTokens,
} from "@/lib/claude-search";
import { getSettings, MODELS, RANGES } from "@/lib/settings";
import {
  ago,
  buttonSecondary,
  nextRunAt,
  dayLabel,
  scoreBar,
  scoreText,
  SOURCE_GROUPS,
  SOURCE_NAMES,
  sourceName,
  updatedAt,
} from "@/lib/ui";
import { FilterSelect } from "./filter-select";
import { JobDetail, JobRowButton } from "./job-detail";
import { splitSections, unreadable } from "@/lib/sections";
import { BoardSearch } from "./board-search";
import { Radar } from "./radar";
import { RunButton } from "./run-button";
import { RunProgress } from "./run-progress";
import { RunSummary } from "./run-summary";
import { SaveButton } from "./save-button";
import { OpenSettings, SettingsDialog } from "./settings-dialog";

// The board's own width (container query), not the viewport, decides its columns: it sits beside the profile.
const COLS =
  "grid-cols-[3rem_minmax(0,1fr)] @3xl:grid-cols-[3.5rem_minmax(0,1fr)_12rem_9rem_4.5rem]";

const pad = (n: number) => String(n).padStart(2, "0");

/** Automatic mode: when the next run happens, instead of the "Find jobs" button. */
function ScheduleInfo({
  hour,
  minute,
  days,
  everyDays,
  installed,
}: {
  hour: number;
  minute: number;
  /** Weekdays it runs on (0 = Sunday). */
  days: number[];
  /** With an every-N-days schedule, N; else null. */
  everyDays: number | null;
  installed: boolean;
}) {
  if (!installed) {
    return (
      <p role="alert" className="flex items-center gap-2 text-[13px] text-alert">
        <span className="size-1.5 rounded-full bg-alert" />
        Schedule not installed
      </p>
    );
  }
  // Every N days: not before N days after the last run (4 hours of slack, as the run itself allows).
  const last = latestRunStart();
  const due = everyDays !== null && last ? Date.parse(last) + everyDays * 86_400_000 - 4 * 3_600_000 : 0;
  const next = nextRunAt(hour, minute, days, undefined, due);
  return (
    <p className="flex items-center gap-2 text-[13px] whitespace-nowrap text-steel">
      <span className="size-1.5 rounded-full bg-good" />
      <span>
        Auto {dayLabel(next)}{" "}
        <span className="figure text-paper">
          {pad(hour)}:{pad(minute)}
        </span>
        {everyDays !== null && (
          <>
            {" "}
            · every <span className="figure text-paper">{everyDays}</span>d
          </>
        )}
      </span>
    </p>
  );
}

/** No job stored yet: what a run would read, and the ways to start one. */
function NoJobs({ sources, model, running, minutes }: { sources: string[]; model: string; running: boolean; minutes: number | null }) {
  const claude = sources.includes("claude-search");
  return (
    <div className="my-auto flex flex-col items-center gap-7 py-16 text-center">
      <svg width="120" height="120" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="56" stroke="var(--seam-strong)" />
        <circle cx="60" cy="60" r="38" stroke="var(--seam-strong)" />
        <circle cx="60" cy="60" r="20" stroke="var(--seam-strong)" />
        <path d="M4 60h112M60 4v112" stroke="var(--seam)" />
        <path d="M60 60L60 4A56 56 0 0 1 108.5 32Z" fill="var(--signal-dim)" />
        <path d="M60 60L108.5 32" stroke="var(--signal)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="60" cy="60" r="3" fill="var(--signal)" />
      </svg>
      <div className="flex flex-col items-center gap-1.5">
        <h2 className="text-[22px] font-semibold tracking-tight">No jobs yet</h2>
        <p className="text-sm text-steel">
          <span className="figure text-paper">{sources.length}</span> sources · Claude web search {claude ? `on · ${model}` : "off"}
        </p>
      </div>
      <ul className="flex max-w-[520px] flex-wrap justify-center gap-1.5">
        {sources.map((k) => (
          <li key={k} className="rounded-md bg-seam px-2 py-0.5 text-[13px] text-steel">
            {SOURCE_NAMES[k]}
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2.5">
        <RunButton running={running} minutes={minutes} />
        <OpenSettings tab="sources" className={`${buttonSecondary} h-9 px-4`}>
          Sources
        </OpenSettings>
      </div>
      {!process.env.JOB_RADAR_SCRIPTS && (
        <p className="text-[13px] text-steel">
          or <code className="figure rounded bg-seam px-1.5 py-0.5 text-xs text-paper">npm run crawl</code>
        </p>
      )}
    </div>
  );
}

/** The board's state from the URL, each value checked against what it may be. */
function readQuery(query: Record<string, string>) {
  const sort: Sort =
    query.sort === "match" || query.sort === "posted" ? query.sort : "new";
  const filter: Filter = Object.hasOwn(FILTERS, query.filter ?? "")
    ? (query.filter as Filter)
    : "all";
  const area: Area | "" = Object.hasOwn(AREAS, query.loc ?? "")
    ? (query.loc as Area)
    : "";
  const source = Object.hasOwn(SOURCE_NAMES, query.src ?? "") ? query.src : "";
  const min = (MIN_SCORES as readonly number[]).includes(Number(query.min))
    ? Number(query.min)
    : 0;
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  return {
    sort,
    filter,
    area,
    source,
    min,
    page,
    q: (query.q ?? "").slice(0, 100),
  };
}

export async function JobBoard({
  profile,
  query,
  aside,
}: {
  profile: Profile;
  /** The page's search params. */
  query: Record<string, string>;
  /** The profile and CV, shown in the rail. */
  aside: ReactNode;
}) {
  const { sort, filter, area, source, min, page, q } = readQuery(query);
  /** This board's URL with some params changed; any change other than the page goes back to page 1. */
  const href = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(query);
    if (!("page" in patch)) next.delete("page");
    for (const [k, v] of Object.entries(patch)) {
      const isDefault =
        v === "" ||
        (k === "sort" && v === "new") ||
        (k === "filter" && v === "all") ||
        (k === "page" && v === 1);
      if (isDefault) next.delete(k);
      else next.set(k, String(v));
    }
    return next.size ? `/?${next}` : "/";
  };
  const all = sortJobs(rankedJobs(profile), sort);
  const crawled = lastCrawlAt();
  const runStart = latestRunStart();
  const settings = getSettings();
  // Page size: the board's ?size= when it is one of the choices, else the Settings default.
  const sizes = [...new Set([25, 50, 100, 200, settings.jobsShown])].sort((a, b) => a - b);
  const shown = sizes.includes(Number(query.size)) ? Number(query.size) : settings.jobsShown;
  const minutes = runningMinutes();
  const claudeError = settings.disabledSources.includes("claude-search")
    ? null
    : lastSearchError();
  const running = minutes !== null;
  const summary = running ? null : lastRunSummary();
  // Found by the latest run; everything else was found earlier.
  const isNew = (firstSeen: string) =>
    runStart !== null && firstSeen >= runStart;
  const searched = filterFacets(searchJobs(all, q), { source, area, min });
  const jobs = filterJobs(searched, filter, isNew);
  const counts = Object.fromEntries(
    (Object.keys(FILTERS) as Filter[]).map((f) => [
      f,
      filterJobs(searched, f, isNew).length,
    ]),
  ) as Record<Filter, number>;
  const newCount = counts.new;
  const pages = Math.max(1, Math.ceil(jobs.length / shown));
  const current = Math.min(page, pages);
  const pageJobs = jobs.slice((current - 1) * shown, current * shown);
  const faceted = Boolean(source || area || min || filter !== "all");

  return (
    // Desktop: one screen, the rail and the list each scroll on their own. Phone: stacked, jobs first.
    <div className="flex flex-col lg:h-dvh">
      <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b border-seam px-4 py-3 sm:px-7">
        <h1 className="flex items-center gap-2.5 font-semibold tracking-tight">
          <Radar />
          Job Radar
        </h1>
        {all.length > 0 && (
          <p className="flex flex-wrap gap-x-3.5 text-[13px] text-steel">
            <span>
              <span className="figure text-paper">{all.length}</span> jobs
            </span>
            <span>
              <span className="figure text-signal">{newCount}</span> new
            </span>
            {crawled && (
              <span>
                updated <span className="figure">{updatedAt(crawled)}</span>
              </span>
            )}
          </p>
        )}
        <div className="ml-auto flex items-center gap-2.5">
          {settings.mode === "auto" && !running ? (
            <>
              <ScheduleInfo
                hour={settings.runHour}
                minute={settings.runMinute}
                days={settings.schedule === "days" ? settings.runDays : [0, 1, 2, 3, 4, 5, 6]}
                everyDays={settings.schedule === "every" ? settings.searchEveryDays : null}
                installed={scheduleInstalled()}
              />
              <RunButton running={false} label="Run now" secondary />
            </>
          ) : (
            <RunButton running={running} minutes={minutes} />
          )}
          <SettingsDialog
            settings={settings}
            ranges={RANGES}
            models={MODELS}
            companies={companyCount()}
            lastSearchTokens={lastSearchTokens()}
            claudeConnected={await claudeConnected()}
          />
        </div>
      </header>

      {running && <RunProgress {...readProgress()} minutes={minutes} />}

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="order-last flex flex-col gap-7 border-seam px-4 py-6 sm:px-7 lg:order-none lg:overflow-y-auto lg:border-r [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {aside}
          {summary && <RunSummary {...summary} active={source} href={href} claudeError={claudeError} />}
          {claudeError && !running && !summary && (
            <p
              role="alert"
              className="rounded-md bg-alert/10 px-3 py-2 text-[13px] text-alert"
            >
              Claude web search failed: {claudeError}
            </p>
          )}
        </div>

        <section
          aria-labelledby="jobs-title"
          className="@container flex min-h-0 flex-col px-4 pt-3 sm:px-7 max-lg:max-h-[80dvh]"
        >
          <h2 id="jobs-title" className="sr-only">
            Jobs for you
          </h2>

          {all.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-seam">
                <nav aria-label="Filter" className="flex flex-wrap gap-x-5">
                  {(Object.keys(FILTERS) as Filter[]).map((f) => (
                    <Link
                      key={f}
                      href={href({ filter: f })}
                      scroll={false}
                      aria-current={filter === f ? "true" : undefined}
                      className={`-mb-px flex h-9 items-center gap-1.5 border-b-2 text-sm transition-colors ${
                        filter === f
                          ? "border-signal font-medium text-paper"
                          : "border-transparent text-steel hover:text-paper"
                      }`}
                    >
                      {FILTERS[f]}
                      <span className="figure text-xs text-steel">
                        {counts[f]}
                      </span>
                    </Link>
                  ))}
                </nav>
                <BoardSearch />
              </div>
              <div className="flex flex-wrap items-center gap-2 py-3">
                <FilterSelect
                  name="sort"
                  label="Sort"
                  prefix="Sort"
                  value={sort}
                  base="new"
                  options={Object.entries(SORTS) as [string, string][]}
                />
                <span className="mx-1 h-4 w-px bg-seam" aria-hidden="true" />
                <FilterSelect
                  name="src"
                  label="Source"
                  prefix="Source"
                  value={source}
                  options={[["", "All"]]}
                  groups={SOURCE_GROUPS.map((g) => ({
                    label: g.title,
                    options: g.keys.map(
                      (k) => [k, SOURCE_NAMES[k]] as [string, string],
                    ),
                  }))}
                />
                <FilterSelect
                  name="loc"
                  label="Location"
                  prefix="Location"
                  value={area}
                  options={[
                    ["", "All"],
                    ...(Object.entries(AREAS) as [string, string][]),
                  ]}
                />
                <FilterSelect
                  name="min"
                  label="Minimum score"
                  prefix="Score"
                  value={min ? String(min) : ""}
                  options={[
                    ["", "Any"],
                    ...MIN_SCORES.map(
                      (m) => [String(m), `${m}+`] as [string, string],
                    ),
                  ]}
                />
                {faceted && (
                  <Link
                    href={href({ src: "", loc: "", min: "", filter: "all" })}
                    scroll={false}
                    className="rounded-md px-2 py-1 text-[13px] text-steel transition-colors hover:bg-seam hover:text-paper"
                  >
                    Clear
                  </Link>
                )}
                <span className="figure ml-auto text-[13px] text-steel">
                  {jobs.length
                    ? `${(current - 1) * shown + 1}–${Math.min(current * shown, jobs.length)} of ${jobs.length}`
                    : "0 jobs"}
                </span>
              </div>
            </>
          )}

          {all.length === 0 ? (
            <NoJobs
              sources={Object.keys(SOURCE_NAMES).filter((k) => !settings.disabledSources.includes(k))}
              model={MODELS[settings.model]}
              running={running}
              minutes={minutes}
            />
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center text-sm">
              <p>
                No {filter === "all" ? "" : `${FILTERS[filter].toLowerCase()} `}
                jobs
                {q ? ` matching “${q}”` : ""}.
              </p>
              <Link href="/" className={buttonSecondary}>
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="relative min-h-0 flex-1 overflow-y-auto">
              <div
                className={`sticky top-0 z-10 hidden gap-4 border-b border-seam bg-ink py-2.5 pr-14 pl-5 @3xl:grid ${COLS}`}
                aria-hidden="true"
              >
                <span className="caption">Score</span>
                <span className="caption">Job</span>
                <span className="caption">Company · source</span>
                <span className="caption">Location</span>
                <span className="caption text-right">Posted</span>
              </div>
              <ol>
                {pageJobs.map((j) => (
                  // Rows found by an earlier run are dimmed; new ones carry a "New" tag.
                  <li
                    key={j.id}
                    className="relative border-b border-seam last:border-b-0"
                  >
                    <JobRowButton
                      id={j.id}
                      className={`grid gap-x-4 gap-y-1 py-3.5 pr-14 pl-5 transition-colors hover:bg-slate focus-visible:-outline-offset-2 ${COLS}`}
                    >
                      <span className="row-span-3 @3xl:row-span-1">
                        <span
                          className={`figure block text-xl leading-tight font-medium ${scoreText(j.score)}`}
                        >
                          <span className="sr-only">Score </span>
                          {j.score}
                        </span>
                        <span
                          aria-hidden="true"
                          className="mt-1.5 block h-[3px] w-8 rounded-full bg-seam"
                        >
                          <span
                            className={`block h-full rounded-full ${scoreBar(j.score)}`}
                            style={{ width: `${j.score}%` }}
                          />
                        </span>
                      </span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {(isNew(j.first_seen) || j.viewed_at) && (
                          <span className="mb-1 flex gap-1.5">
                            {isNew(j.first_seen) && (
                              <span className="rounded bg-signal px-1.5 py-0.5 text-[11px] leading-none font-bold tracking-wide text-ink uppercase">
                                New
                              </span>
                            )}
                            {j.viewed_at && (
                              <span className="rounded bg-seam-strong px-1.5 py-0.5 text-[11px] leading-none font-bold tracking-wide text-paper uppercase">
                                Viewed
                              </span>
                            )}
                          </span>
                        )}
                        <span className={`block font-medium ${isNew(j.first_seen) ? "" : "text-paper/75"}`}>{j.title}</span>
                        {!j.matched.length && !j.missing.length && (
                          <span className="mt-0.5 block text-sm text-steel">
                            {unreadable(splitSections(j.description)) ? (
                              <span className="text-warm">Details unreadable</span>
                            ) : (
                              "No skills listed"
                            )}
                          </span>
                        )}
                      </span>
                      <span className="col-start-2 min-w-0 text-sm @3xl:col-start-auto">
                        <span className="block truncate">{j.company || "—"}</span>
                        <span
                          className={`flex items-center gap-1.5 truncate text-xs ${j.official ? "text-good" : "text-steel"}`}
                        >
                          {j.official ? (
                            <svg
                              width="10"
                              height="8"
                              viewBox="0 0 10 8"
                              aria-hidden="true"
                              className="shrink-0"
                            >
                              <path
                                d="M1 4l2.5 2.5L9 1"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : null}
                          {sourceName(j.source)}
                        </span>
                      </span>
                      <span className="col-start-2 flex flex-wrap gap-x-3 text-sm text-steel @3xl:col-start-auto @3xl:block">
                        <span
                          className={`block truncate ${j.remote ? "text-cool" : ""}`}
                        >
                          {j.remote ? "Remote" : j.location}
                        </span>
                        {j.salary && (
                          <span className="figure block truncate text-xs">
                            {j.salary}
                          </span>
                        )}
                        <span className="figure ml-auto @3xl:hidden">
                          {ago(j.posted_at ?? j.first_seen)}
                        </span>
                      </span>
                      <span className="hidden text-right text-sm text-steel @3xl:block">
                        <span className="figure block">
                          {ago(j.posted_at ?? j.first_seen)}
                        </span>
                        {!isNew(j.first_seen) && (
                          <span className="block text-xs">
                            seen {ago(j.first_seen)}
                          </span>
                        )}
                      </span>
                    </JobRowButton>
                    {/* Outside the row button: a button cannot hold another button. */}
                    <SaveButton
                      id={j.id}
                      saved={Boolean(j.saved_at)}
                      className="absolute top-3 right-3"
                    />
                  </li>
                ))}
              </ol>
              <nav
                aria-label="Pages"
                className="sticky bottom-0 flex items-center gap-3 border-t border-seam bg-ink py-3 text-sm text-steel"
              >
                <FilterSelect
                  name="size"
                  label="Jobs per page"
                  value={String(shown)}
                  base={String(settings.jobsShown)}
                  options={sizes.map((n) => [String(n), `${n} / page`] as [string, string])}
                />
                {pages > 1 && (
                  <>
                    {current > 1 ? (
                      <Link
                        href={href({ page: current - 1 })}
                        scroll={false}
                        className={`${buttonSecondary} ml-auto h-8 px-4`}
                      >
                        ← Prev
                      </Link>
                    ) : (
                      <span aria-disabled="true" className={`${buttonSecondary} ml-auto h-8 px-4 opacity-45`}>
                        ← Prev
                      </span>
                    )}
                    <span>
                      Page <span className="figure text-paper">{current}</span>{" "}
                      of <span className="figure">{pages}</span>
                    </span>
                    {current < pages ? (
                      <Link
                        href={href({ page: current + 1 })}
                        scroll={false}
                        className={`${buttonSecondary} h-8 px-4`}
                      >
                        Next →
                      </Link>
                    ) : (
                      <span aria-disabled="true" className={`${buttonSecondary} h-8 px-4 opacity-45`}>
                        Next →
                      </span>
                    )}
                  </>
                )}
              </nav>
            </div>
          )}
        </section>
      </div>
      <JobDetail />
    </div>
  );
}
