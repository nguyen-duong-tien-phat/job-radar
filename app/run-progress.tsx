import type { ClaudeProgress, CrawlProgress } from "@/lib/progress";
import { sourceName } from "@/lib/ui";

/** `active`: still working, so a light sweeps across the bar. */
function Bar({
  value,
  max,
  tone = "bg-signal",
  active = false,
}: {
  value: number;
  max: number;
  tone?: string;
  active?: boolean;
}) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span
      className={`block h-1.5 w-full overflow-hidden rounded-full bg-seam ${active ? "loading-sweep" : ""}`}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <span
        className={`block h-full rounded-full transition-[width] duration-500 ${tone}`}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

const CLAUDE_PHASE: Record<ClaudeProgress["phase"], string> = {
  checking: "Checking login…",
  searching: "Searching the web",
  saving: "Saving results",
  done: "Done",
  skipped: "Skipped",
  failed: "Failed",
};

/** While a run is going: the crawl's sources done and the Claude search's searches and pages used. */
export function RunProgress({
  crawl,
  claude,
  minutes,
}: {
  crawl: CrawlProgress | null;
  claude: ClaudeProgress | null;
  minutes: number;
}) {
  const claudeActive = claude?.phase === "checking" || claude?.phase === "searching" || claude?.phase === "saving";
  const names = (keys: string[]) =>
    [
      ...new Set(
        keys.map((k) => (k.includes(":") ? "Company pages" : sourceName(k))),
      ),
    ].join(", ");
  return (
    <div
      className="grid gap-4 border-b border-seam bg-slate px-4 py-3.5 text-[13px] sm:px-7 md:grid-cols-2 md:gap-8"
      aria-live="polite"
    >
      <div>
        <p className="mb-1.5 flex justify-between gap-3">
          <span className="font-medium">Crawling sources</span>
          <span className="figure text-steel">
            {crawl ? `${crawl.done.length}/${crawl.total}` : "starting"} ·{" "}
            {minutes}m
          </span>
        </p>
        <Bar value={crawl?.done.length ?? 0} max={crawl?.total ?? 1} active={!crawl || crawl.running.length > 0} />
        <p className="mt-1.5 truncate text-steel">
          {crawl && crawl.running.length > 0
            ? `Reading ${names(crawl.running)}`
            : crawl
              ? "All sources read"
              : "…"}
          {crawl && crawl.added > 0 && (
            <span className="text-good"> · {crawl.added} new</span>
          )}
        </p>
      </div>
      <div>
        <p className="mb-1.5 flex justify-between gap-3">
          <span className="font-medium">Claude web search</span>
          <span
            className={claude?.phase === "failed" ? "text-alert" : "text-steel"}
          >
            {claude ? CLAUDE_PHASE[claude.phase] : "waiting"}
          </span>
        </p>
        {claude && claude.phase !== "skipped" && claude.phase !== "failed" ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Bar value={claude.searches} max={claude.maxSearches} tone="bg-cool" active={claudeActive} />
              <p className="figure mt-1 text-steel">
                {claude.searches}/{claude.maxSearches} searches
              </p>
            </div>
            <div>
              <Bar value={claude.fetches} max={claude.maxFetches} tone="bg-cool" active={claudeActive} />
              <p className="figure mt-1 text-steel">
                {claude.fetches}/{claude.maxFetches} pages
              </p>
            </div>
          </div>
        ) : (
          <p className="truncate text-steel">{claude?.note ?? "…"}</p>
        )}
      </div>
    </div>
  );
}
