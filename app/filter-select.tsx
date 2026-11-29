"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

/** A board filter kept in the URL; changing it goes back to page 1. */
export function FilterSelect({
  name,
  label,
  value,
  options,
  groups = [],
}: {
  name: string;
  label: string;
  value: string;
  options: [string, string][];
  /** Further options shown under group headings. */
  groups?: { label: string; options: [string, string][] }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  // The board reloads on the server; dim this control until it has.
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label={label}
      aria-busy={pending}
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params);
        if (e.target.value) next.set(name, e.target.value);
        else next.delete(name);
        next.delete("page");
        startTransition(() => router.replace(next.size ? `${path}?${next}` : path, { scroll: false }));
      }}
      className={`select h-8 rounded-md border bg-slate pr-8 pl-2.5 text-[13px] transition-opacity ${pending ? "opacity-50" : ""} hover:border-steel focus:border-signal focus:outline-none ${value ? "border-paper font-medium text-paper" : "border-seam-strong text-steel"}`}
    >
      {options.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
