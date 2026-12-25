<p align="center">
  <img src="docs/thumbnail.png" alt="Job Radar: IT jobs that fit your CV" width="100%">
</p>

<h1 align="center">Job Radar</h1>

<p align="center">
  <b>Upload your CV once. See the IT jobs that fit it, best match first.</b><br>
  A desktop app for developers looking for work in Vietnam or remote.
</p>

<p align="center">
  <a href="#get-the-app">Get the app</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#your-data">Your data</a> ·
  <a href="docs/development.md">For developers</a>
</p>

## One board instead of ten tabs

Press **Find jobs** and Job Radar reads company career pages and job boards for you, then puts everything in one list. Each job is scored from 0 to 100 against your CV. A job posted in several places shows up once, with the company's own link when there is one.

![The job board, sorted by best match](docs/board.png)

## Know why a job fits

Open a job to see the skills you match, the ones you are missing, the salary when it is listed, and the posting split into readable sections.

![A job with its matching and missing skills](docs/job.png)

## What you get

- **A profile read from your CV.** Skills, roles, locations and years of experience, all editable.
- **Vietnam and remote together.** TopDev, Vieclam24h, CareerLink, 123job, Remote OK, Arbeitnow, We Work Remotely, HN "Who is hiring", and companies' own career pages.
- **Only what is new.** New, viewed and saved jobs are marked, so you never read the same posting twice.
- **Searches on your schedule.** Pick the days and the time; Job Radar searches while it is open.
- **Claude web search, if you want it.** Claude looks for openings beyond the boards, using your own Claude plan.
- **Dark and light themes.**

## How it works

1. **Upload your CV** as a PDF and check the profile.
2. **Press Find jobs.** A search takes about two minutes.
3. **Go through the board.** Filter by location, source or score, and save the good ones.

## Your data

Your CV, jobs and settings are stored on your computer only. There is no account and no Job Radar server.

Claude web search is the one feature that sends anything about you: your profile (skills, roles, locations, years), your keywords and the titles of jobs already found, never the CV file. It uses your Claude plan's tokens, and you can turn it off in **Settings > Sources**.

## Get the app

| Your computer | Download |
| --- | --- |
| Mac with an Apple chip (M1 or later) | [Job-Radar-arm64.dmg](https://github.com/nguyen-duong-tien-phat/job-radar/releases/latest/download/Job-Radar-arm64.dmg) |
| Mac with an Intel chip | [Job-Radar-x64.dmg](https://github.com/nguyen-duong-tien-phat/job-radar/releases/latest/download/Job-Radar-x64.dmg) |
| Windows (not tried on a real computer yet) | [Job-Radar-Setup.exe](https://github.com/nguyen-duong-tien-phat/job-radar/releases/latest/download/Job-Radar-Setup.exe) |

**On a Mac:** open the file and drag Job Radar into Applications. The app is not signed with a paid Apple account, so macOS blocks the first open: allow it in **System Settings > Privacy & Security > Open Anyway**.

**On Windows:** the installer is not signed either, so SmartScreen may warn you: choose **More info > Run anyway**.

Claude web search also needs the `claude` command (Claude Code), installed and logged in. Everything else works without it.

To build the app yourself, see [For developers](docs/development.md).
