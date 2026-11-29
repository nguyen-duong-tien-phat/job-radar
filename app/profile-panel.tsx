import type { ReactNode } from "react";
import { LOCATIONS, ROLES } from "@/lib/cv";
import {
  type CvFile,
  PROFILE_FIELDS,
  type Profile,
  type ProfileField,
} from "@/lib/db";
import { CvHistory } from "./cv-history";
import { Fold } from "./fold";
import { ProfileDialog } from "./profile-dialog";
import { FIELD_NAMES } from "./profile-fields";

/** The profile beside the job board, read-only; editing and new CVs go through ProfileDialog. */
export function ProfilePanel({
  profile,
  cvs,
  saved,
  openEditor,
}: {
  profile: Profile;
  cvs: CvFile[];
  saved?: string;
  openEditor: boolean;
}) {
  const lit = new Set(
    String(saved ?? "")
      .split(",")
      .filter((f): f is ProfileField =>
        (PROFILE_FIELDS as readonly string[]).includes(f),
      ),
  );
  const names = (keys: string[], all: Record<string, string>) =>
    keys.map((k) => all[k] ?? k).join(", ") || "—";
  const {
    skills,
    roles,
    locations,
    years,
    minSalaryUsd,
    updatedAt: at,
  } = profile;
  // A field changed by the last save stays lit until the next load.
  const row = (field: ProfileField, caption: string, value: ReactNode) => (
    <>
      <dt className={lit.has(field) ? "text-signal" : "text-steel"}>
        {caption}
      </dt>
      <dd className={lit.has(field) ? "text-signal" : ""}>{value}</dd>
    </>
  );

  return (
    <aside className="relative flex flex-col gap-7" aria-label="Profile">
      <div className="relative">
        <Fold
          title="Profile"
          folded={
            <>
              <span className="figure">{skills.length}</span> skills · {names(roles, ROLES)}
              {years !== null && (
                <>
                  {" "}· <span className="figure">{years}</span> yrs
                </>
              )}
            </>
          }
        >
          {saved && (
            <p
              role="status"
              className="mb-3 rounded-md bg-signal-dim px-2.5 py-2 text-[13px] text-signal"
            >
              {lit.size
                ? `Saved: ${[...lit].map((f) => FIELD_NAMES[f]).join(", ")}`
                : "Nothing changed"}
            </p>
          )}
          <ul
            className={`mb-4 flex flex-wrap gap-1.5 ${lit.has("skills") ? "text-signal" : ""}`}
          >
            {skills.map((sk) => (
              <li
                key={sk}
                className="rounded-md bg-seam px-2 py-0.5 text-[13px] text-paper"
              >
                {sk}
              </li>
            ))}
            {!skills.length && <li className="text-sm text-steel">—</li>}
          </ul>
          <dl className="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-y-2.5 text-sm [&>dd]:min-w-0">
            {row("roles", "Roles", names(roles, ROLES))}
            {row("locations", "Locations", names(locations, LOCATIONS))}
            {row(
              "years",
              "Experience",
              <>
                <span className="figure">{years ?? "—"}</span> yrs
              </>,
            )}
            {row(
              "minSalaryUsd",
              "Min salary",
              <>
                <span className="figure">
                  {minSalaryUsd?.toLocaleString("en-US") ?? "—"}
                </span>{" "}
                USD/mo
              </>,
            )}
          </dl>
        </Fold>
        {/* The CV text stays on the server; the dialog only needs the editable fields. */}
        <div className="absolute top-[-6px] right-0 flex">
          <ProfileDialog
            profile={{
              skills,
              roles,
              locations,
              years,
              minSalaryUsd,
              updatedAt: at,
            }}
            openOnLoad={openEditor}
          />
        </div>
      </div>
      {cvs.length > 0 && (
        <div>
          <CvHistory cvs={cvs.map(({ id, fileName, uploadedAt }) => ({ id, fileName, uploadedAt }))} />
        </div>
      )}
    </aside>
  );
}
