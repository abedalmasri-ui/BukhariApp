## Multi-Agent Governance (Bukhari App)

### Roles & Authority
- **Antigravity — Product Owner & Lead Developer:** Holds final say on architecture, UX decisions, git commits, and EAS builds. Only Antigravity edits production code or `assets/db/bukhari.db`, **unless** it explicitly delegates a specific code task to Claude Code or Grok Build.
- **Claude Code — Consulting Partner (UX, Language & Technical Architecture):** Advisory by default (read-only unless explicitly asked to execute code). Evaluates human experience, Arabic/English RTL ergonomics, classical hadith terminology, and code maintainability.
- **Grok Build — Consulting Partner (Product Critique, Culture & Edge Cases):** Advisory by default (read-only unless explicitly asked to execute code). Challenges unnecessary UI friction, evaluates target user mental models (everyday readers vs. students of knowledge), and flags edge cases or cultural nuances.

### Consultation Workflow (Before Major UX/Code Changes)
1. **Pause & Brief:** Antigravity writes a short brief for the feature/problem (user feedback, current code behavior, constraints) — either in chat or in `docs/consultation-current.md`.
2. **Independent Critique:** Claude Code and Grok Build review read-only and return concise, opinionated recommendations covering:
   - Human experience & mental model (how Arabic-speaking readers actually search/think about hadith)
   - Language, culture & RTL behavior
   - Minimal technical implementation & edge cases
3. **Decision & Execution:** Antigravity synthesizes the input, makes the final call, executes the approved changes (or explicitly delegates one scoped task), verifies, and presents the diff for release.

## Shared Folder Bus Workflow (`docs/consultation/`)
To avoid copy-pasting long prompts between desktop apps, all consultations run through `docs/consultation/`:
- `brief.md` — Written by **Antigravity** (problem statement, relevant files/lines, constraints, questions).
- `grok.md` — Written by **Grok Build** (read-only critique: UX, culture, edge cases). Must NOT edit code or DB.
- `claude.md` — Written by **Claude Code** (read-only critique: architecture, RTL, language, edge cases). Must NOT edit code or DB.
- `decision.md` — Written by **Antigravity** (synthesis of both critiques, final call, and exact minimal plan). Wait for explicit user approval before editing code, DB, or running builds.

## Project Context & Architecture

- **Entry point:** `App.tsx` at project root (not Expo Router `src/app/`).
- **Database:** `assets/db/bukhari.db` (~43.12 MB / 45,211,648 bytes). Kept clean; `.easignore` excludes `backups/` and junk from EAS uploads.
- **Current Release Live on Closed Testing (Alpha):** Version `1.0.1` (Android `versionCode: 15`).
  - Bottom tab label shortened to `الكتب` for baseline alignment.
  - `rtlText` wrapped with Unicode `\u200F` for period anchoring on Android.
  - Hadiths #209 and #4903 split cleanly.
- **Support / Tester Email:** `almasridigital.support@gmail.com` (forwarded to `abed.almasri@gmail.com` under label `Bukhari App`).

## Immediate Backlog (for 1.0.2 / versionCode 16)

1. Increment `app.json` to `1.0.2` (`versionCode: 16`). *(Done locally, uncommitted)*
2. Flip search bar layout to RTL (`flexDirection: 'row-reverse'` / `textAlign: 'right'`) so the magnifying glass icon sits at the end (reported by Rida). *(Fixed locally, uncommitted; awaiting consultation on unified Books-tab search UX)*
3. Inspect and fix Hadith #408 (part of matn mixed into sanad) and Hadith #4832 (missing text) in `assets/db/bukhari.db`. *(Fixed locally, uncommitted; FTS rebuilt & verified)*
4. Future cycle: audit remaining ~920 hadith splits.
