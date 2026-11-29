import Link from "next/link";
import type { SourceResult } from "@/lib/score";
import { SOURCE_NAMES, updatedAt } from "@/lib/ui";

/** What the latest run found, per source; each chip filters the board to that source's results. */
export function RunSummary({
  at,
  results,
  active,
  href,
}: {
  at: string;
  results: SourceResult[];
  /** The source the board is filtered by, if any. */
  active: string;
  /** The board URL with some params changed. */
  href: (patch: Record<string, string>) => string;
}) {
  const added = results.reduce((n, r) => n + r.added, 0);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px]">
      <span className="mr-1 text-steel">
        Last run <span className="figure">{updatedAt(at)}</span> ·{" "}
        <span className={added ? "font-semibold text-good" : ""}>{added} new</span>
      </span>
      {results.map((r) => {
        const on = active === r.source;
        return (
          <Link
            key={r.source}
            // A source with new jobs opens those new jobs, otherwise all its jobs; the active chip clears the filter.
            href={on ? href({ src: "", filter: "all" }) : href({ src: r.source, filter: r.added ? "new" : "all" })}
            scroll={false}
            aria-current={on ? "true" : undefined}
            title={r.error ?? `${r.kept} jobs kept, ${r.added} new`}
            className={`flex h-6 items-center gap-1 rounded-md border px-2 transition-colors hover:border-steel ${
              on
                ? "border-paper bg-paper text-ink"
                : !r.ok
                  ? "border-alert/50 text-alert"
                  : r.added
                    ? "border-good/40 text-paper"
                    : "border-seam text-steel"
            }`}
          >
            {SOURCE_NAMES[r.source] ?? r.source}
            <span className={`figure ${!on && r.ok && r.added ? "text-good" : ""}`}>{!r.ok ? "failed" : `+${r.added}`}</span>
          </Link>
        );
      })}
    </div>
  );
}
