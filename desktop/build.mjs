// Builds the desktop app into dist/: npm run desktop (this Mac), npm run desktop -- --win (Windows installer).
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build as bundle } from "esbuild";
import { build as pack } from "electron-builder";

const root = path.join(import.meta.dirname, "..");
const stage = path.join(root, "dist", "stage");
const win = process.argv.includes("--win");
process.chdir(root);
rmSync(stage, { recursive: true, force: true });

execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env: { ...process.env, JOB_RADAR_DESKTOP: "1" } });
// only what the server runs on: tracing can pick up anything in the repo, and data/ holds the owner's CV
for (const part of [".next", "node_modules", "package.json", "server.js"])
  cpSync(path.join(".next/standalone", part), path.join(stage, "server", part), { recursive: true, verbatimSymlinks: true });
cpSync(".next/static", path.join(stage, "server", ".next", "static"), { recursive: true });
// next/image is not used, and sharp is built for one kind of machine only
for (const dep of ["sharp", "@img"]) rmSync(path.join(stage, "server", "node_modules", dep), { recursive: true, force: true });
if (existsSync("public")) cpSync("public", path.join(stage, "server", "public"), { recursive: true });
// Next writes the build folder into these two; the installers are public and it names the owner's account
for (const f of ["server.js", ".next/required-server-files.json"]) {
  const file = path.join(stage, "server", f);
  writeFileSync(file, readFileSync(file, "utf8").replaceAll(root, "/job-radar"));
}
// without these the pages or the API routes answer 500 in the packaged app only
for (const kind of ["page", "route"])
  if (!existsSync(path.join(stage, "server/node_modules/next/dist/compiled/next-server", `app-${kind}-turbo.runtime.prod.js`)))
    throw new Error(`Next's app-${kind} runtime is missing from the server.`);

await bundle({
  entryPoints: ["run", "crawl", "claude-search", "scheduler"].map((n) => `scripts/${n}.mts`),
  outdir: path.join(stage, "scripts"),
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
});

await pack({
  publish: "never",
  ...(win ? { win: ["nsis"], x64: true } : { mac: ["dmg"], arm64: true, x64: true }),
  config: {
    appId: "com.jobradar.app",
    productName: "Job Radar",
    directories: { output: "dist", buildResources: "desktop" },
    files: ["desktop/main.mjs", "package.json", "!node_modules/**/*"],
    extraResources: [
      { from: "dist/stage/server", to: "server", filter: ["**/*"] },
      { from: "dist/stage/server/node_modules", to: "server/node_modules", filter: ["**/*"] },
      { from: "dist/stage/scripts", to: "scripts" },
    ],
    // no paid Apple account: signed ad hoc, so macOS asks once before the first open
    mac: { category: "public.app-category.productivity", identity: "-", hardenedRuntime: false, artifactName: "Job-Radar-${arch}.${ext}" },
    win: { artifactName: "Job-Radar-Setup.${ext}" },
  },
});
