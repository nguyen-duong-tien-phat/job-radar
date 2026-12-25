# Development

How Job Radar is built and how to run it from source. For what the app does, see the [README](../README.md).

## How it fits together

```mermaid
flowchart LR
  CV[CV PDF] --> P[Profile]
  ATS[Public ATS boards] --> DB[(SQLite)]
  B[IT job boards] --> DB
  C[Claude Code, optional] --> J[JSON file] --> V[Validate] --> DB
  C -. new companies .-> ATS
  P --> S[Score + reason]
  DB --> S --> UI[Ranked feed]
```

## Rules for sources

Only public APIs, RSS feeds and pages that `robots.txt` allows. At most one request per second per host. No bypassing logins, CAPTCHAs or Cloudflare challenges. The review of each source (robots, terms, what is blocked) is in [sources.md](sources.md).

## Stack

- Next.js (TypeScript) for the app and the crawler scripts
- Electron for the desktop app, around the same server
- SQLite through Node's built-in `node:sqlite`
- Claude Code in headless mode on an existing Claude Pro plan, every other day; crawl daily with `launchd`
- Runs locally. No paid APIs, no hosting cost

## Run it from source

```bash
npm install
npm run dev            # http://localhost:3000, upload your CV there
npm run crawl          # fetch jobs from every source (~2 min)
npm run search         # Claude Code web search; skips until the interval set in Settings has passed (--force to run now)
```

"Find jobs" (top right) runs the crawl and the web search now, in the background. The settings dialog next to it sets the theme (dark or light), how many jobs the board shows, the run mode (manual by default; automatic installs a daily launchd agent at the set time), how often the web search runs, its model (any Claude model) and its limits. Every uploaded CV is kept with its name and upload time and can be viewed in a modal or downloaded again. The board sorts by newest found (default), best match or posting date; jobs found by the latest run are tagged New. The web search is told which jobs are already known so it does not spend searches finding them again.

`npm run search` needs the `claude` CLI logged in to a Claude plan. By default it runs Claude Sonnet, asks for at most 8 web searches and 15 page fetches, stops searching once it has 5 jobs it rates 9/10 or better, and is killed at 1.5× those limits; all of these are in Settings. Each run prints the searches, fetches and tokens it used. Claude gets only web search and page fetch; its answer is validated before anything is stored.

### Desktop app

```bash
npm run desktop            # Mac: dist/Job-Radar-arm64.dmg (Apple chip) and dist/Job-Radar-x64.dmg (Intel)
npm run desktop -- --win   # Windows: dist/Job-Radar-Setup.exe
```

An Electron window around the same server, which listens on this machine only. The build is in `desktop/build.mjs`, the app itself in `desktop/main.mjs`. The CV, jobs and settings go to the app's own folder (`~/Library/Application Support/Job Radar/data` on a Mac), never into an installer. The Windows installer is built on a Mac and has not been tried on Windows yet.

### With Docker

```bash
docker compose up -d --build        # http://localhost:3000; your data stays in ./data
docker compose exec job-radar claude auth login   # once, for Claude web search (then press Check in Settings)
```

Everything runs on your machine and is bound to localhost only: the app has no login, so do not expose the port. Automatic mode works inside the container (a small scheduler reads the same settings), so it only runs while the container does.

## Roadmap

- [x] CV upload and profile review
- [x] ATS sources (Greenhouse, Lever, Ashby, SmartRecruiters)
- [x] Vietnamese and remote board sources
- [x] Dedupe and scoring with reasons
- [x] Job feed and profile UI
- [x] Claude Code web search and import (every other day)
- [x] Daily schedule
- [x] Desktop app for the Mac
- [x] First release
- [ ] Desktop app tried on Windows
- [ ] Application tracker
- [ ] Skill gap view, hide companies, company watchlist
