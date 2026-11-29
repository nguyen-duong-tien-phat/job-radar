"use client";

import { useEffect, useRef, useState } from "react";
import type { CvFile } from "@/lib/db";
import { closeOnBackdrop, sheet, updatedAt } from "@/lib/ui";
import { Fold } from "./fold";

const icon = "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-steel transition-colors hover:bg-seam hover:text-paper";

/**
 * The CV section of the rail, and its sheet: every uploaded CV in a list, the picked one beside it.
 * Pages are drawn to canvases at the pane's width (pdf.js via unpdf), so the CV reads the same in Safari and Chrome
 * instead of in each browser's small embedded viewer.
 */
export function CvHistory({ cvs }: { cvs: CvFile[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [picked, setPicked] = useState(cvs[0].id);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [latest] = cvs;
  const shown = cvs.find((c) => c.id === picked) ?? latest;

  const select = (id: number) => {
    if (id === shown.id) return;
    pages.current?.replaceChildren();
    setStatus("loading");
    setPicked(id);
  };
  const open = (id: number) => {
    select(id);
    setOpened(true);
    dialog.current?.showModal();
  };

  useEffect(() => {
    const box = pages.current;
    if (!opened || !box) return;
    let cancelled = false;
    (async () => {
      try {
        const { getDocumentProxy } = await import("unpdf");
        const bytes = new Uint8Array(await (await fetch(`/cv/${shown.id}`)).arrayBuffer());
        const pdf = await getDocumentProxy(bytes);
        if (cancelled) return;
        box.replaceChildren();
        const width = box.clientWidth;
        for (let n = 1; n <= pdf.numPages && !cancelled; n++) {
          const page = await pdf.getPage(n);
          const scale = (width / page.getViewport({ scale: 1 }).width) * window.devicePixelRatio;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = "block w-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)]";
          canvas.setAttribute("aria-label", `Page ${n}`);
          box.append(canvas);
          await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
          if (n === 1 && !cancelled) setStatus("ready"); // first page drawn: drop the placeholder
        }
        if (!cancelled) setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [opened, shown.id]);

  return (
    <>
      <Fold
        title="CV"
        folded={latest.fileName}
        meta={
          cvs.length > 1 && (
            <button type="button" onClick={() => open(shown.id)} aria-label="View all CVs" className="rounded-md px-1.5 py-0.5 transition-colors hover:bg-seam hover:text-paper">
              View all <span className="figure">{cvs.length}</span>
            </button>
          )
        }
      >
        <div className="flex items-center gap-2.5">
          <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true" className="shrink-0 text-steel">
            <path d="M2.5 1.5h7l4 4v11h-11z" />
            <path d="M9.5 1.5v4h4" />
          </svg>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm" title={latest.fileName}>
              {latest.fileName}
            </span>
            <span className="figure block text-xs text-steel">{updatedAt(latest.uploadedAt)}</span>
          </span>
          <button type="button" onClick={() => open(latest.id)} aria-label="View CV" title="View" className={icon}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z" />
              <circle cx="8" cy="8" r="2" />
            </svg>
          </button>
          <a href={`/cv/${latest.id}?download=1`} aria-label="Download CV" title="Download" className={icon}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 13.5h11" />
            </svg>
          </a>
        </div>
      </Fold>

      <dialog ref={dialog}
        onMouseDown={closeOnBackdrop} aria-labelledby="cv-history-title" className={`${sheet} w-[min(60rem,100vw)]`}>
        <div className="flex items-center gap-3 border-b border-seam px-5 py-4">
          <h2 id="cv-history-title" className="font-semibold">
            CV history
          </h2>
          <span className="min-w-0 flex-1 truncate text-sm text-steel">{shown.fileName}</span>
          <a href={`/cv/${shown.id}?download=1`} className="text-sm text-steel underline-offset-4 hover:text-paper hover:underline">
            Download
          </a>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className={icon}>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <ul aria-label="CVs" className="flex max-h-40 shrink-0 flex-col gap-0.5 overflow-y-auto border-b border-seam p-2.5 sm:max-h-none sm:w-72 sm:border-r sm:border-b-0">
            {cvs.map((cv) => (
              <li key={cv.id}>
                <button
                  type="button"
                  onClick={() => select(cv.id)}
                  aria-current={cv.id === shown.id ? "true" : undefined}
                  className={`block w-full rounded-md px-2.5 py-2 text-left transition-colors hover:bg-seam ${cv.id === shown.id ? "bg-seam" : ""}`}
                >
                  <span className="block truncate text-sm">{cv.fileName}</span>
                  <span className="figure flex gap-2 text-xs text-steel">
                    {updatedAt(cv.uploadedAt)}
                    {cv.id === latest.id && <span className="font-sans text-signal">In use</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-ink p-5">
            {status === "loading" && <div aria-label="Loading CV" className="skeleton loading-sweep mx-auto aspect-[1/1.414] w-full max-w-[40rem]" />}
            {status === "error" && (
              <p className="text-sm text-alert">
                Could not show this PDF.{" "}
                <a href={`/cv/${shown.id}?download=1`} className="underline underline-offset-4">
                  Download it
                </a>
              </p>
            )}
            <div ref={pages} className="mx-auto flex max-w-[40rem] flex-col gap-4" />
          </div>
        </div>
      </dialog>
    </>
  );
}
