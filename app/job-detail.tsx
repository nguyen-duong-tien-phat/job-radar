"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Scored } from "@/lib/score";
import { type JobSections, unreadable } from "@/lib/sections";
import { ago, buttonPrimary, buttonSecondary, closeOnBackdrop, scoreText, sheet, sourceName } from "@/lib/ui";
import { setSavedAction } from "./actions";

type Detail = Omit<Scored, "description"> & { sections: JobSections };

const OPEN_EVENT = "job:open";

/** Opens the detail dialog for a job; the board rows call this instead of linking out. */
export const openJob = (id: number) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));

/** A board row: a button that opens the job inside the app. */
export function JobRowButton({ id, className, children }: { id: number; className: string; children: ReactNode }) {
  return (
    <button type="button" onClick={() => openJob(id)} className={`w-full text-left ${className}`}>
      {children}
    </button>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="caption mb-1">{label}</p>
      <div className="text-sm [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

/** A section of the detail sheet that folds, open by default. */
function Fold({ title, count, tone, children }: { title: string; count?: number; tone?: string; children: ReactNode }) {
  return (
    <details open className="group border-t border-seam px-5 py-4">
      <summary className="caption flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="transition-transform group-open:rotate-90">
          <path d="M3 2l3 3-3 3" />
        </svg>
        {title}
        {count !== undefined && <span className={`figure ${tone}`}>{count}</span>}
      </summary>
      <div className="mt-2.5">{children}</div>
    </details>
  );
}

function Block({ title, text, muted }: { title: string; text: string; muted?: boolean }) {
  if (!text) return null;
  return (
    <Fold title={title}>
      <p className={`text-sm leading-relaxed whitespace-pre-line [overflow-wrap:anywhere] ${muted ? "text-steel" : ""}`}>{text}</p>
    </Fold>
  );
}

/** The one detail dialog of the board: facts, fit, scope, requirements, benefits; the original posting only on request. */
export function JobDetail() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [job, setJob] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onOpen = async (e: Event) => {
      const id = (e as CustomEvent<number>).detail;
      setJob(null);
      setLoading(true);
      setError(null);
      dialog.current?.showModal();
      try {
        const res = await fetch(`/api/jobs/${id}`);
        if (!res.ok) throw new Error();
        setJob(await res.json());
        setLoading(false);
        router.refresh(); // the row now shows "Viewed"
      } catch {
        setError("Could not load this job.");
        setLoading(false);
      }
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [router]);

  const s = job?.sections;
  const saved = Boolean(job?.saved_at);
  const toggleSaved = async () => {
    if (!job) return;
    setJob({ ...job, saved_at: saved ? null : new Date().toISOString() });
    await setSavedAction(job.id, !saved);
  };
  const hasSections = s && (s.scope || s.requirements || s.benefits);

  return (
    <dialog
      ref={dialog}
        onMouseDown={closeOnBackdrop}
      aria-label={job?.title ?? "Job"}
      className={`${sheet} w-[min(40rem,100vw)]`}
    >
      <div className="flex items-start gap-4 px-5 py-5">
        {job && <span className={`figure shrink-0 text-3xl leading-none font-medium ${scoreText(job.score)}`}>{job.score}</span>}
        <div className="min-w-0 flex-1">
          {!loading ? (
            <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{job?.title ?? "Job"}</h2>
          ) : (
            <span className="block py-1" aria-label="Loading job">
              <span className="skeleton loading-sweep block h-5 w-2/3" />
              <span className="skeleton loading-sweep mt-2 block h-3.5 w-1/3" />
            </span>
          )}
          {job && (
            <p className="text-sm text-steel">
              {job.company || "—"} · <span className={job.official ? "text-good" : ""}>{sourceName(job.source)}</span>
            </p>
          )}
        </div>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-steel hover:bg-seam hover:text-paper">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="border-t border-seam px-5 py-4 text-sm text-alert">{error}</p>}
        {loading && (
          <div aria-hidden="true">
            <div className="grid grid-cols-2 gap-4 border-t border-seam px-5 py-4 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <span key={i}>
                  <span className="skeleton loading-sweep block h-2.5 w-14" />
                  <span className="skeleton loading-sweep mt-2 block h-4 w-24" />
                </span>
              ))}
            </div>
            {[0, 1].map((s) => (
              <div key={s} className="border-t border-seam px-5 py-4">
                <span className="skeleton loading-sweep block h-2.5 w-20" />
                {["w-full", "w-11/12", "w-4/5", "w-2/3"].map((w) => (
                  <span key={w} className={`skeleton loading-sweep mt-2.5 block h-3.5 ${w}`} />
                ))}
              </div>
            ))}
          </div>
        )}
        {job && s && (
          <>
            <div className="grid grid-cols-2 gap-4 border-t border-seam px-5 py-4 sm:grid-cols-4">
              <Fact label="Location">{job.remote ? <span className="text-cool">Remote</span> : job.location || "—"}</Fact>
              <Fact label="Salary">{job.salary ? <span className="figure">{job.salary}</span> : "—"}</Fact>
              <Fact label="Posted">
                <span className="figure">{ago(job.posted_at ?? job.first_seen)}</span>
              </Fact>
              <Fact label="Found">
                <span className="figure">{ago(job.first_seen)}</span>
              </Fact>
            </div>
            {job.matched.length > 0 && (
              <Fold title="Matches" count={job.matched.length} tone="text-good">
                <div className="flex flex-wrap gap-1.5">
                  {job.matched.map((k) => (
                    <span key={k} className="rounded-md bg-good-dim px-2 py-0.5 text-[13px] text-good">
                      {k}
                    </span>
                  ))}
                </div>
              </Fold>
            )}
            {job.missing.length > 0 && (
              <Fold title="Missing" count={job.missing.length} tone="text-rose">
                <div className="flex flex-wrap gap-1.5">
                  {job.missing.map((k) => (
                    <span key={k} className="rounded-md border border-rose/60 px-2 py-0.5 text-[13px] text-rose">
                      {k}
                    </span>
                  ))}
                </div>
              </Fold>
            )}
            {unreadable(s) && (
              <div className="border-t border-seam px-5 py-6">
                <p className="rounded-md border border-dashed border-warm/60 bg-warm-dim px-4 py-3 text-sm text-warm">
                  Couldn’t read the details of this posting. Open the original to see them.
                </p>
              </div>
            )}
            <Block title="Scope" text={s.scope} />
            <Block title="Requirements" text={s.requirements} />
            <Block title="Benefits" text={s.benefits} />
            <Block title={hasSections ? "About" : "Description"} text={s.about} muted />
          </>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-seam px-5 py-4">
        {job && (
          <>
            <a href={job.url} target="_blank" rel="noopener noreferrer" className={buttonPrimary}>
              Open original posting
            </a>
            <button type="button" onClick={toggleSaved} aria-pressed={saved} className={saved ? `${buttonSecondary} border-good text-good` : buttonSecondary}>
              <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" className="mr-2" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
                <path d="M1.5 1.5h9v11L6 9.5l-4.5 3z" />
              </svg>
              {saved ? "Saved" : "Save"}
            </button>
          </>
        )}
        <button type="button" onClick={() => dialog.current?.close()} className={buttonSecondary}>
          Close
        </button>
      </div>
    </dialog>
  );
}
