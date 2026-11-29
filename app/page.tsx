import { getProfile, listCvs } from "@/lib/db";
import { JobBoard } from "./job-board";
import { Radar } from "./radar";
import { ProfilePanel } from "./profile-panel";
import { UploadForm } from "./upload-form";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageProps<"/">) {
  const profile = getProfile();
  if (profile) {
    const params = await searchParams;
    const { saved, edit } = params;
    // One value per key; the board checks each one itself.
    const query = Object.fromEntries(
      Object.entries(params).flatMap(([k, v]) =>
        typeof v === "string" && k !== "saved" && k !== "edit" ? [[k, v]] : [],
      ),
    );
    return (
      <JobBoard
        profile={profile}
        query={query}
        aside={
          <ProfilePanel
            profile={profile}
            cvs={listCvs()}
            saved={typeof saved === "string" ? saved : undefined}
            openEditor={edit === "1"}
          />
        }
      />
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-8 px-4 py-16">
      <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight">
        <Radar size={28} />
        Job Radar
      </h1>
      <UploadForm />
    </main>
  );
}
