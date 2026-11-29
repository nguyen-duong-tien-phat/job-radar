import type { SourceResult } from "@/lib/score";
import { SOURCE_NAMES, updatedAt } from "@/lib/ui";

/** What the latest run found, per source: new jobs, or that the source failed. */
export function RunSummary({
  at,
  results,
}: {
  at: string;
  results: SourceResult[];
}) {
  const added = results.reduce((n, r) => n + r.added, 0);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px]">
      <span className="mr-1 text-steel">
        Last run <span className="figure">{updatedAt(at)}</span> ·{" "}
        <span className={added ? "font-semibold text-good" : ""}>
          {added} new
        </span>
      </span>
      {results.map((r) => (
        <span
          key={r.source}
          title={r.error ?? `${r.kept} jobs kept, ${r.added} new`}
          className={`flex h-6 items-center gap-1 rounded-md border px-2 ${
            !r.ok
              ? "border-alert/50 text-alert"
              : r.added
                ? "border-good/40 text-paper"
                : "border-seam text-steel"
          }`}
        >
          {SOURCE_NAMES[r.source] ?? r.source}
          <span className={`figure ${!r.ok ? "" : r.added ? "text-good" : ""}`}>
            {!r.ok ? "failed" : `+${r.added}`}
          </span>
        </span>
      ))}
    </div>
  );
}
