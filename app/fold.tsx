import type { ReactNode } from "react";

/**
 * A rail section that folds: native <details>, open by default. `meta` sits at the right of the heading;
 * `folded` is the one-line gist shown under it while it is closed.
 */
export function Fold({ title, meta, folded, children }: { title: string; meta?: ReactNode; folded?: ReactNode; children: ReactNode }) {
  return (
    <details open className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-steel transition-transform group-open:rotate-90">
          <path d="M3 2l3 3-3 3" />
        </svg>
        <h2 className="caption">{title}</h2>
        {meta && <span className="ml-auto text-xs text-steel">{meta}</span>}
      </summary>
      {folded && <p className="mt-2 truncate text-[13px] text-steel group-open:hidden">{folded}</p>}
      <div className="mt-3">{children}</div>
    </details>
  );
}
