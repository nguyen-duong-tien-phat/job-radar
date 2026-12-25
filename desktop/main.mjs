// The desktop app: runs the Next server and the scheduler with Electron's own Node, and shows the board in a window.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import path from "node:path";
import { app, BrowserWindow, dialog, Menu, shell } from "electron";

const HOST = "127.0.0.1"; // the app has no login: this machine only
const RES = app.isPackaged ? process.resourcesPath : path.join(import.meta.dirname, "..", "dist", "stage");
const DATA = path.join(app.getPath("userData"), "data");
const openedAt = Date.now();
// macOS shows every process started from the app's own executable as one more app in the Dock; the helper is hidden there
const name = path.basename(process.execPath);
const NODE = process.platform === "darwin" ? path.join(path.dirname(process.execPath), "..", "Frameworks", `${name} Helper.app`, "Contents", "MacOS", `${name} Helper`) : process.execPath;
const children = [];
let win = null;
let origin = "";
let quitting = false;

/** An app opened from the Finder does not get the terminal's PATH, and the claude command lives there. */
function fullPath() {
  const dirs = [process.env.PATH ?? ""];
  if (process.platform !== "win32") {
    const r = spawnSync(process.env.SHELL || "/bin/zsh", ["-ilc", 'printf "\\n%s" "$PATH"'], { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "ignore"] });
    dirs.unshift(r.stdout?.split("\n").pop() ?? "");
    dirs.push("/opt/homebrew/bin", "/usr/local/bin");
  }
  dirs.push(path.join(homedir(), ".local", "bin"));
  return dirs.filter(Boolean).join(path.delimiter);
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const s = createServer().once("error", reject);
    s.listen(0, HOST, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

function run(file, env) {
  const child = spawn(NODE, [path.join(RES, file)], { env: { ...env, ELECTRON_RUN_AS_NODE: "1" }, stdio: ["ignore", "inherit", "pipe"], windowsHide: true });
  let last = "";
  child.stderr.on("data", (d) => (last = (last + d).slice(-1500)));
  child.on("exit", (code) => {
    if (quitting) return;
    dialog.showErrorBox("Job Radar stopped", `${file} ended (${code}).\n\n${last}`);
    app.quit();
  });
  children.push(child);
}

/** A run (lib/run.ts) is a process group of its own, so killing the server leaves it going: it ends with the app here. */
function stopRun() {
  const file = path.join(DATA, "run.pid");
  try {
    if (statSync(file).mtimeMs < openedAt) return; // from an earlier session: the pid may be another program's by now
    const pid = Number(readFileSync(file, "utf8"));
    if (!(pid > 1)) return;
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
    else process.kill(-pid, "SIGTERM");
    rmSync(file, { force: true });
  } catch {
    // no run going
  }
}

async function start() {
  const port = await freePort();
  origin = `http://${HOST}:${port}`;
  const env = {
    ...process.env,
    PATH: fullPath(),
    NODE_ENV: "production",
    HOSTNAME: HOST,
    PORT: String(port),
    JOB_RADAR_DATA: DATA,
    JOB_RADAR_SCRIPTS: path.join(RES, "scripts"),
  };
  run(path.join("server", "server.js"), env);
  for (let i = 0; ; i++) {
    if (quitting) return;
    if (await fetch(origin).then((r) => r.ok, () => false)) break;
    if (i > 150) throw new Error("The server did not start within 30 seconds.");
    await new Promise((r) => setTimeout(r, 200));
  }
  // after the server, which creates the database
  run(path.join("scripts", "scheduler.mjs"), env);
  open();
}

function open() {
  if (win) {
    if (win.isMinimized()) win.restore();
    return win.focus();
  }
  if (!origin) return;
  win = new BrowserWindow({ width: 1320, height: 860, minWidth: 380, minHeight: 560, backgroundColor: "#0f1215", title: "Job Radar" });
  win.on("closed", () => (win = null));
  // the board's own pages stay in the app (a CV opens as a PDF); every job link goes to the browser
  const outside = (url) => {
    if (new URL(url).origin === origin) return false;
    if (/^https?:/.test(url)) shell.openExternal(url);
    return true;
  };
  win.webContents.setWindowOpenHandler(({ url }) => ({ action: outside(url) ? "deny" : "allow" }));
  win.webContents.on("will-navigate", (e) => {
    if (outside(e.url)) e.preventDefault();
  });
  win.loadURL(origin);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", open);
  app.on("activate", open);
  // on a Mac the app stays in the Dock with its window closed, and scheduled runs go on
  app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
  app.on("before-quit", () => {
    quitting = true;
    for (const c of children) c.kill();
    stopRun();
  });
  app.whenReady().then(() => {
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);
    if (!existsSync(path.join(RES, "server", "server.js"))) throw new Error("Nothing built yet: run npm run desktop first.");
    return start();
  }).catch((e) => {
    dialog.showErrorBox("Job Radar could not start", String(e.message ?? e));
    app.quit();
  });
}
