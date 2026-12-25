"use client";

import {
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { compactTokens, estimateSearchTokens } from "@/lib/estimate";
import type { MODELS, RANGES, Settings } from "@/lib/settings";
import {
  buttonPrimary,
  buttonSecondary,
  closeOnBackdrop,
  dayLabel,
  describeDays,
  nextRunAt,
  sheet,
  SOURCE_GROUPS,
  SOURCE_NAMES,
} from "@/lib/ui";
import { checkClaudeAction, saveSettingsAction, type SettingsState } from "./actions";

type Tab = "general" | "sources" | "ai";
const TABS: [Tab, string][] = [["general", "General"], ["sources", "Sources"], ["ai", "AI & agents"]];
const OPEN = "open-settings";

/** A button elsewhere on the page that opens Settings at a tab. */
export function OpenSettings({ tab, className, children }: { tab: Tab; className: string; children: ReactNode }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(OPEN, { detail: tab }))} className={className}>
      {children}
    </button>
  );
}

type Props = {
  settings: Settings;
  ranges: typeof RANGES;
  models: typeof MODELS;
  companies: number;
  /** Tokens the last Claude web search used, when there was one. */
  lastSearchTokens: number | null;
  /** Whether the claude CLI is logged in; Claude web search cannot be on without it. */
  claudeConnected: boolean;
};

const field =
  "figure h-9 w-20 rounded-md border border-seam-strong bg-transparent px-2.5 text-sm hover:border-steel focus:border-signal focus:outline-none";
const pad = (n: number) => String(n).padStart(2, "0");
/** Monday first; the value is the weekday number (0 = Sunday) that the schedule uses. */
const WEEK: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];

function Row({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 py-[7px] sm:grid-cols-[180px_minmax(0,1fr)] [&>*:last-child]:justify-self-start">
      <label htmlFor={htmlFor} className="text-sm">
        {label}
      </label>
      {children}
    </div>
  );
}

// section + h3 rather than fieldset + legend: Safari lays out a legend differently from Chrome.
function Section({
  title,
  meta,
  hidden,
  children,
}: {
  title: string;
  /** Shown at the right of the heading. */
  meta?: ReactNode;
  hidden?: boolean;
  children: ReactNode;
}) {
  const id = `set-section-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      hidden={hidden}
      className="border-t border-seam px-6 py-[18px] first:border-t-0"
    >
      <div className="mb-2.5 flex items-baseline justify-between gap-4">
        <h3 id={id} className="caption">
          {title}
        </h3>
        {meta && <span className="text-xs text-steel">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export function SettingsDialog({
  settings: s,
  ranges,
  models,
  companies,
  lastSearchTokens,
  claudeConnected,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The estimate follows the limits as they are typed, before saving.
  const [limits, setLimits] = useState({
    searches: s.searches,
    fetches: s.fetches,
    maxJobs: s.maxJobs,
  });
  const estimate = estimateSearchTokens(limits);
  // Fields that only matter for a choice are hidden (not removed, so their saved values still submit).
  const [mode, setMode] = useState(s.mode);
  const [tab, setTab] = useState<Tab>("general");
  const [connected, setConnected] = useState(claudeConnected);
  const [checking, setChecking] = useState(false);
  const [serverConnected, setServerConnected] = useState(claudeConnected);
  if (serverConnected !== claudeConnected) {
    setServerConnected(claudeConnected);
    setConnected(claudeConnected);
  }
  useEffect(() => {
    const open = (e: Event) => {
      setTab((e as CustomEvent<Tab>).detail);
      dialog.current?.showModal();
    };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);
  const [enabled, setEnabled] = useState(
    () =>
      new Set(
        Object.keys(SOURCE_NAMES).filter(
          (k) =>
            !s.disabledSources.includes(k) &&
            (claudeConnected || k !== "claude-search"),
        ),
      ),
  );
  const claudeOn = enabled.has("claude-search");
  // What the schedule fields say right now, for the summary line.
  const [plan, setPlan] = useState({ schedule: s.schedule, days: s.runDays, time: `${pad(s.runHour)}:${pad(s.runMinute)}`, every: s.searchEveryDays });
  const [hh, mm] = plan.time.split(":").map(Number);
  const picked = plan.days.length ? plan.days : [0, 1, 2, 3, 4, 5, 6];
  const summary =
    mode === "manual"
      ? "Runs only when you press Find jobs"
      : [
          plan.schedule === "days" ? `${describeDays(plan.days)} at ${plan.time}` : `Every ${plan.every} ${plan.every === 1 ? "day" : "days"} at ${plan.time}`,
          plan.schedule === "days" && Number.isFinite(hh + mm) ? `next ${dayLabel(nextRunAt(hh, mm, picked))}` : null,
          claudeOn ? "Claude web search included" : null,
        ]
          .filter(Boolean)
          .join(" · ");
  const toggle = (keys: string[], on: boolean) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (on && k === "claude-search" && !connected) continue;
        if (on) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    saveSettingsAction,
    { error: null, savedAt: null },
  );

  useEffect(() => {
    if (state.savedAt) dialog.current?.close();
  }, [state.savedAt]);

  const num = (name: keyof typeof ranges, label: string) => (
    <Row label={label} htmlFor={`set-${name}`}>
      <input
        id={`set-${name}`}
        name={name}
        type="number"
        inputMode="numeric"
        required
        min={ranges[name][0]}
        max={ranges[name][1]}
        defaultValue={s[name]}
        className={field}
      />
    </Row>
  );

  // A number filled into the Claude sentence.
  const blank = (name: keyof typeof ranges, label: string) => (
    <input
      name={name}
      aria-label={label}
      type="number"
      inputMode="numeric"
      required
      min={ranges[name][0]}
      max={ranges[name][1]}
      defaultValue={s[name]}
      className="figure inline-block h-8 w-14 rounded-md border border-seam-strong bg-transparent px-2 text-center align-middle text-sm hover:border-steel focus:border-signal focus:outline-none"
    />
  );

  const radios = (name: string, options: [string, string][], value: string) => (
    <div role="radiogroup" aria-label={name} className="inline-flex gap-0.5 rounded-[7px] bg-seam p-0.5">
      {options.map(([v, label]) => (
        <label key={v} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={v}
            defaultChecked={value === v}
            className="peer sr-only"
          />
          <span className="flex h-[30px] items-center rounded-[5px] px-3 text-[13px] text-steel transition-colors hover:text-paper peer-checked:bg-slate peer-checked:font-medium peer-checked:text-paper peer-checked:ring-1 peer-checked:ring-seam-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal">
            {label}
          </span>
        </label>
      ))}
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label="Settings"
        title="Settings"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-seam-strong text-steel transition-colors hover:border-steel hover:text-paper"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        >
          <path d="M2 4h7M12 4h2M2 12h2M7 12h7" />
          <circle cx="10.5" cy="4" r="1.5" />
          <circle cx="5.5" cy="12" r="1.5" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        onMouseDown={closeOnBackdrop}
        aria-labelledby="settings-title"
        className={`${sheet} w-[min(44rem,100vw)]`}
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          action={action}
          onChange={(e) => {
            const f = new FormData(e.currentTarget);
            setMode(f.get("mode") === "auto" ? "auto" : "manual");
            setPlan({
              schedule: f.get("schedule") === "every" ? "every" : "days",
              days: f.getAll("runDay").map(Number),
              time: String(f.get("runTime") ?? ""),
              every: Number(f.get("searchEveryDays")) || 1,
            });
            setLimits({
              searches: Number(f.get("searches")) || 0,
              fetches: Number(f.get("fetches")) || 0,
              maxJobs: Number(f.get("maxJobs")) || 0,
            });
          }}
        >
          <div className="flex items-center justify-between px-5 py-4">
            <h2 id="settings-title" className="font-semibold">
              Settings
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-md text-steel hover:bg-seam hover:text-paper"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                aria-hidden="true"
              >
                <path
                  d="M1 1l8 8M9 1L1 9"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <nav aria-label="Settings sections" className="flex gap-[22px] px-6">
            {TABS.map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                aria-current={tab === t ? "true" : undefined}
                className={`-mb-px h-9 border-b-2 text-sm transition-colors ${tab === t ? "border-signal font-medium text-paper" : "border-transparent text-steel hover:text-paper"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          {/* Hidden, not removed, so the other tab's values still submit. */}
          <div className="min-h-0 flex-1 overflow-y-auto border-t border-seam">
            <div hidden={tab !== "general"}>
                <Section title="Appearance">
                  <Row label="Theme">
                    {radios(
                      "theme",
                      [
                        ["dark", "Dark"],
                        ["light", "Light"],
                      ],
                      s.theme,
                    )}
                  </Row>
                  {num("jobsShown", "Jobs per page")}
                </Section>

                <Section title="Run">
                  <Row label="Keywords" htmlFor="set-searchTerms">
                    <input
                      id="set-searchTerms"
                      name="searchTerms"
                      defaultValue={s.searchTerms}
                      maxLength={100}
                      placeholder="golang, fintech"
                      className="h-9 w-52 rounded-md border border-seam-strong bg-transparent px-2.5 text-sm placeholder:text-steel hover:border-steel focus:border-signal focus:outline-none"
                    />
                  </Row>
                  <Row label="Mode">
                    {radios(
                      "mode",
                      [
                        ["manual", "Manual"],
                        ["auto", "Automatic"],
                      ],
                      s.mode,
                    )}
                  </Row>
                  <div hidden={mode !== "auto"}>
                    <Row label="Repeat">
                      {radios(
                        "schedule",
                        [
                          ["days", "Days of week"],
                          ["every", "Every N days"],
                        ],
                        s.schedule,
                      )}
                    </Row>
                    <div hidden={plan.schedule !== "days"}>
                      <Row label="Run on">
                        <div role="group" aria-label="Run on" className="flex gap-1">
                          {WEEK.map(([day, name]) => (
                            <label key={day} className="cursor-pointer">
                              <input type="checkbox" name="runDay" value={day} defaultChecked={s.runDays.includes(day)} className="peer sr-only" />
                              <span className="flex h-8 w-10 items-center justify-center rounded-md border border-seam-strong text-[13px] text-steel transition-colors hover:text-paper peer-checked:border-paper peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal">
                                {name}
                              </span>
                            </label>
                          ))}
                        </div>
                      </Row>
                    </div>
                    <div hidden={plan.schedule !== "every"}>{num("searchEveryDays", "Every (days)")}</div>
                    <Row label="Run time" htmlFor="set-runTime">
                      <input
                        id="set-runTime"
                        name="runTime"
                        type="time"
                        required
                        defaultValue={`${pad(s.runHour)}:${pad(s.runMinute)}`}
                        className={`${field} w-28`}
                      />
                    </Row>
                  </div>
                  <p role="status" className="mt-3 flex gap-3 rounded-md bg-seam px-3 py-2 text-[13px]">
                    <span className="caption shrink-0 pt-px">Summary</span>
                    <span>{summary}</span>
                  </p>
                </Section>
              </div>
            <div hidden={tab !== "sources"}>
              <Section
                title="Sources"
                meta={
                  lastSearchTokens !== null && (
                    <>
                      Last Claude run <span className="figure text-paper">{compactTokens(lastSearchTokens)}</span> tokens
                    </>
                  )
                }
              >
                <div className="grid gap-5 sm:grid-cols-3">
                  {SOURCE_GROUPS.map((group) => {
                    const on = group.keys.filter((k) => enabled.has(k)).length;
                    return (
                      <div key={group.title} role="group" aria-label={group.title} className="flex flex-col gap-1.5">
                        <label className="mb-1.5 flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
                          <input
                            type="checkbox"
                            aria-label={`All ${group.title} sources`}
                            checked={on === group.keys.length}
                            ref={(el) => {
                              if (el) el.indeterminate = on > 0 && on < group.keys.length;
                            }}
                            onChange={(e) => toggle(group.keys, e.target.checked)}
                            className="size-[15px] accent-[var(--signal)]"
                          />
                          {group.title}
                        </label>
                        {group.keys.map((key) => (
                          <label key={key} className="grid cursor-pointer grid-cols-[15px_minmax(0,1fr)] items-start gap-x-2 text-[13px]">
                            <input
                              type="checkbox"
                              name="source"
                              value={key}
                              checked={enabled.has(key)}
                              disabled={key === "claude-search" && !connected}
                              onChange={(e) => toggle([key], e.target.checked)}
                              className="mt-[3px] size-[15px] accent-[var(--signal)]"
                            />
                            <span className={enabled.has(key) ? "" : "opacity-55"}>
                              {SOURCE_NAMES[key]}
                              {key === "ats" && <span className="figure"> ({companies})</span>}
                              <span className="figure block text-[11px] text-steel">
                                {key === "claude-search"
                                  ? connected
                                    ? `≤ ${compactTokens(estimate)} tokens`
                                    : "Not logged in"
                                  : "0 tokens"}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </Section>
              <Section title="Claude web search" hidden={!claudeOn}>
                {/* Read as the instruction Claude gets, with the numbers as blanks to fill. */}
                <p className="py-2 text-[15px] leading-[2.6]">
                  Using{" "}
                  <select
                    name="model"
                    aria-label="Model"
                    defaultValue={s.model}
                    className="select inline-block h-9 rounded-md border border-seam-strong bg-slate pr-8 pl-2.5 align-middle text-sm hover:border-steel focus:border-signal focus:outline-none"
                  >
                    {Object.entries(models).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                  , search the web at most {blank("searches", "Max searches")}{" "}
                  times and read at most {blank("fetches", "Max pages read")}{" "}
                  pages. Return up to {blank("maxJobs", "Max jobs returned")}{" "}
                  jobs, and stop as soon as{" "}
                  {blank("enoughJobs", "Stop early at jobs")} jobs fit my CV at
                  least {blank("enoughFit", "Minimum fit out of 10")}/10.
                </p>
              </Section>
            </div>
            <div hidden={tab !== "ai"}>
              <Section title="Search agent">
                <div className="flex flex-col gap-3.5 rounded-lg border border-seam p-4">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-seam text-xs font-semibold">Cl</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">Claude</span>
                      <span className="block text-xs text-steel">Anthropic · web search</span>
                    </span>
                    <span className={`flex items-center gap-1.5 text-xs ${connected ? "text-good" : "text-steel"}`}>
                      <span className={`size-1.5 rounded-full ${connected ? "bg-good" : "bg-steel"}`} />
                      {connected ? "Logged in" : "Not logged in"}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={claudeOn}
                      aria-label="Use Claude for search"
                      disabled={!connected}
                      onClick={() => toggle(["claude-search"], !claudeOn)}
                      className={`relative h-[18px] w-8 rounded-full transition-colors disabled:opacity-50 ${claudeOn ? "bg-signal" : "bg-seam-strong"}`}
                    >
                      <span className={`absolute top-0.5 size-3.5 rounded-full transition-[left] ${claudeOn ? "left-4 bg-ink" : "left-0.5 bg-paper"}`} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="figure flex-1 rounded bg-seam px-2.5 py-1.5 text-xs">claude auth login</code>
                    <button
                      type="button"
                      disabled={checking}
                      onClick={async () => {
                        setChecking(true);
                        setConnected(await checkClaudeAction());
                        setChecking(false);
                      }}
                      className={`${buttonSecondary} h-[30px] px-3 text-[13px]`}
                    >
                      {checking ? "Checking…" : "Check"}
                    </button>
                  </div>
                </div>
              </Section>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-seam px-5 py-4">
            <button type="submit" disabled={pending} className={buttonPrimary}>
              {pending ? "Saving…" : "Save settings"}
            </button>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className={buttonSecondary}
            >
              Close
            </button>
            {state.error && (
              <p role="alert" className="w-full text-sm text-alert">
                {state.error}
              </p>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}
