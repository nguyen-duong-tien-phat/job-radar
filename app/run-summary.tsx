import Link from "next/link";
import type { SourceResult } from "@/lib/score";
import { SOURCE_NAMES, updatedAt } from "@/lib/ui";
import { Fold } from "./fold";

/** What the latest run found, per source; each row filters the board to that source's results. */
export function RunSummary({
  at,
  results,
  active,
  href,
  claudeError,
}: {
  at: string;
  results: SourceResult[];
  /** The source the board is filtered by, if any. */
  active: string;
  /** The board URL with some params changed. */
  href: (patch: Record<string, string>) => string;
  /** Why the last Claude web search failed, if it did. */
  claudeError: string | null;
}) {
  const added = results.reduce((n, r) => n + r.added, 0);
  const failed = results.filter((r) => !r.ok).length;
  return (
    <Fold
      title="Last run"
      meta={
        <>
          <span className="figure">{updatedAt(at)}</span> · <span className={`figure ${added ? "text-good" : ""}`}>+{added}</span>
          {failed > 0 && <span className="text-alert group-open:hidden"> · {failed} failed</span>}
        </>
      }
    >
      <ul className="-mx-2">
        {results.map((r) => {
          const on = active === r.source;
          return (
            <li key={r.source}>
              <Link
                // A source with new jobs opens those new jobs, otherwise all its jobs; the active row clears the filter.
                href={on ? href({ src: "", filter: "all" }) : href({ src: r.source, filter: r.added ? "new" : "all" })}
                scroll={false}
                aria-current={on ? "true" : undefined}
                title={r.error ?? `${r.kept} jobs kept, ${r.added} new`}
                className={`flex h-7 items-center justify-between gap-2 rounded-md px-2 text-[13px] transition-colors hover:bg-seam hover:text-paper ${on ? "bg-seam text-paper" : "text-steel"}`}
              >
                <span className="truncate">{SOURCE_NAMES[r.source] ?? r.source}</span>
                <span className={`figure text-xs ${!r.ok ? "text-alert" : r.added ? "text-good" : ""}`}>{!r.ok ? "failed" : `+${r.added}`}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {claudeError && (
        <p role="alert" className="mt-2 rounded-md bg-alert/10 px-2.5 py-2 text-[13px] text-alert">
          Claude web search failed: {claudeError}
        </p>
      )}
    </Fold>
  );
}
