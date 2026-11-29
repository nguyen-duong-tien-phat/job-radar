"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { buttonPrimary, buttonSecondary } from "@/lib/ui";
import { startRunAction } from "./actions";

/** Starts a crawl + web search in the background; refreshes the board until it finishes. */
export function RunButton({ running, minutes = null, label = "Find jobs", secondary = false }: { running: boolean; minutes?: number | null; label?: string; secondary?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [running, router]);

  return (
    <form action={startRunAction}>
      <button type="submit" disabled={running} className={`${secondary ? buttonSecondary : buttonPrimary} h-9 px-4`}>
        {running && (
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="mr-2 animate-spin">
            <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
            <path d="M7 1.5a5.5 5.5 0 0 1 5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        )}
        {running ? `Searching… ${minutes ? `${minutes}m` : ""}`.trim() : label}
      </button>
    </form>
  );
}
