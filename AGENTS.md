## Multi-Agent Workflow (Bukhari App)

- **Master Developer:** Antigravity — owns architecture, edits, git commits, and EAS builds.
- **Advisors / Assistants:** Claude Code & Grok Build — code review, debugging, RTL/UI audits, and SQLite/Python verification scripts. Do not overwrite files simultaneously without coordinating through git branches or diff review.

## Project Context & Architecture

- **Entry point:** `App.tsx` at project root (not Expo Router `src/app/`).
- **Database:** `assets/db/bukhari.db` (~43.12 MB / 45,211,648 bytes). Kept clean; `.easignore` excludes `backups/` and junk from EAS uploads.
- **Current Release Live on Closed Testing (Alpha):** Version `1.0.1` (Android `versionCode: 15`).
  - Bottom tab label shortened to `الكتب` for baseline alignment.
  - `rtlText` wrapped with Unicode `\u200F` for period anchoring on Android.
  - Hadiths #209 and #4903 split cleanly.
- **Support / Tester Email:** `almasridigital.support@gmail.com` (forwarded to `abed.almasri@gmail.com` under label `Bukhari App`).

## Immediate Backlog (for 1.0.2 / versionCode 16)

1. Increment `app.json` to `1.0.2` (`versionCode: 16`).
2. Flip search bar layout to RTL (`flexDirection: 'row-reverse'` / `textAlign: 'right'`) so the magnifying glass icon sits at the end (reported by Rida).
3. Inspect and fix Hadith #408 (part of matn mixed into sanad) and Hadith #4832 (missing text) in `assets/db/bukhari.db`.
4. Future cycle: audit remaining ~920 hadith splits.