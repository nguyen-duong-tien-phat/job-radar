"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

/** A board filter kept in the URL; changing it goes back to page 1. */
export function FilterSelect({
  name,
  label,
  prefix,
  value,
  base = "",
  options,
  groups = [],
}: {
  name: string;
  label: string;
  /** Shown before the value, as in "Sort Newest". */
  prefix?: string;
  value: string;
  /** The value that counts as not filtering, so it is not highlighted. */
  base?: string;
  options: [string, string][];
  /** Further options shown under group headings. */
  groups?: { label: string; options: [string, string][] }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  // The board reloads on the server; dim this control until it has.
  const [pending, startTransition] = useTransition();
  const on = Boolean(value && value !== base);
  return (
    <label
      className={`relative inline-flex h-[30px] items-center gap-1.5 rounded-md border pr-7 pl-2.5 text-[13px] transition-[opacity,border-color] focus-within:border-signal hover:border-seam-strong ${pending ? "opacity-50" : ""} ${on ? "border-signal text-signal" : "border-seam text-steel"}`}
    >
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <span aria-hidden="true" className={`font-medium ${on ? "" : "text-paper"}`}>
        {[...options, ...groups.flatMap((g) => g.options)].find(([v]) => v === value)?.[1]}
      </span>
      <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="absolute right-2.5">
        <path d="M1 1l4 4 4-4" />
      </svg>
      {/* The real control, invisible over the label so the native picker opens. */}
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
      className="absolute inset-0 cursor-pointer appearance-none opacity-0"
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
    </label>
  );
}
