# Consultation Brief — Awkward Sanad/Matn Splits, Split Tool & Reader Log (v1.1)

- **Author:** Antigravity (Product Owner & Lead Developer)
- **Status:** Open — awaiting independent critiques in `grok.md` and `claude.md`
- **Do NOT edit production code or `assets/db/bukhari.db`.**
- **Lens:** Please act as both a **real Muslim hadith scholar (*muḥaddith*)** familiar with *Ṣaḥīḥ al-Bukhārī* and a **sharp product/UX & architecture critic**.

## Context
- `1.0.2` is live/approved on iOS (`Sahih Al Bukhari: Isnad`).
- Local `1.0.3` already fixes:
  - Hadith #6 (and all 317 *taḥwīl* chains): `ORDER BY hn.path_index ASC, hn.position ASC`.
  - Default `الرواة` browse lists filtered to `HAVING hadith_count > 0` (`1,550` linked; search stays unfiltered; `بلا ربط` / honest empty state).
  - `FeedbackFab.tsx` dynamic `expo-constants` app version.
  - Hadith **`#512`** fixed manually (story of ʿUmar ibn ʿAbd al-ʿAzīz / Jibrīl moved out of `sanad_ar` into `matn_ar`, split cleanly after `عَنِ ابْنِ شِهَابٍ،`).

## Audit Findings: Suspected `#512`-Style Awkward Splits
`split_confidence` distribution across all **`7,277`** hadiths:
`{'high': 5337, 'medium': 1638, 'unsplit': 224, 'fixed_p2': 39, 'fixed': 26, 'fixed_manual': 11, 'manual': 2}`

Automated scan across `assets/db/bukhari.db`:
- **Heuristic A (`len(sanad_ar) >= 260` & `> 2.5x matn_ar`, or `>= 350` with `صلى الله عليه وسلم` & tiny `matn_ar`):** **`970` hadiths**
- **Heuristic B (`صلى الله عليه وسلم` in `sanad_ar` >=220 chars & `matn_ar` <90 chars):** **`599` hadiths**
- **Heuristic C (`sanad_ar` ends mid-clause, e.g. `كَانَ` / `أَنَّ` / `ثُمَّ` / `إِنَّ`):** **`294` hadiths**

Representative worst cases (automated splitter matched the *last* `قَالَ` / `فَقَالَ` / `إِنَّ` instead of the *first* clause after the isnād):
- **`#4983`** (`sanad=5598`, `matn=985`, `conf=high`): ends mid-sentence at `...فَقَالَ " أَوَفِي هَذَا أَنْتَ يَا ابْنَ الْخَطَّابِ، إِنَّ`
- **`#4705`** (`sanad=3685`, `matn=70`, `conf=high`): entire narration in `sanad_ar`, only final quote in `matn_ar`
- **`#3542`** (`sanad=5481`, `matn=2097`, `conf=high`): massive narrative swallowed into `sanad_ar`
- **`#4981`** (`sanad=2991`, `matn=249`, `conf=medium`): Umm Zarʿ story swallowed into `sanad_ar`
- **`#3748`** (`sanad=2816`, `matn=903`, `conf=high`): dialogue swallowed into `sanad_ar`
- **`#4921`** (`sanad=1955`, `matn=76`, `conf=medium`)
- **`#4883`** (`sanad=1601`, `matn=50`, `conf=medium`)
- **`#5187`** (`sanad=1633`, `matn=265`, `conf=medium`)
- **`#4785`** (`sanad=1435`, `matn=72`, `conf=medium`)
- **`#3664`** (`sanad=1404`, `matn=62`, `conf=medium`)
- **Heuristic C examples:** `#94`, `#95`, `#118`, `#248`, `#283`, `#296`, `#360`, `#365`, `#379`, `#380` (ending on `كَانَ` or `ثُمَّ`).

## Two New Product Features Proposed by Product Owner
1. **In-App Tap-a-Word Sanad/Matn Split Tool + Reversible Log Book:**
   - User taps the word where `matn_ar` starts (NO free-text editing — preserves exact verified *Ṣaḥīḥ al-Bukhārī* text).
   - Saves a local-only override (`AsyncStorage`) immediately for the user.
   - Maintains a **Split Change Log** showing `before`, `after`, `hadith #`, and `date/time`, with 1-tap **Revert**.
   - Optional consent action: **"Send for Review"** via existing `mailto:` flow (no backend, no shared UGC).
2. **Reader Log / History + Progress Tracker:**
   - Readers jump from a hadith → narrator → another hadith → another chapter and lose their trail.
   - Track read hadiths + visited narrators with **date & time**, plus clear reading progress.

## Questions for Independent Critique
1. **How should we triage and fix the ~970 suspected splits?** Safe deterministic rules vs. staged human/AI-verified batches vs. trusting `split_confidence`? (Notice even `high` contains `#4983`, `#4705`, `#3542`, `#3748`!)
2. **Split Tool UX & Scholarly Safeguards:** Should it be hidden behind a subtle `"اقتراح تصحيح الفصل"` / `"أدوات المراجعة"` entry so everyday readers never feel confused or think *they* are responsible for fixing *al-Bukhārī*? What exact Arabic labels and guardrails should apply?
3. **Reader Log UX:** Should it be a dedicated modal/drawer (or a tab inside **الدفتر** `ScholarNotebookModal`) showing a chronological trail (`حديث #6 — ١٠:١٥ ص`, `راوٍ: شعبة بن الحجاج — ١٠:١٦ ص`) with 1-tap jump back? Any performance/storage cap concerns?
4. **Classical nuance:** For hadiths with **companion framing narratives** (*mawqūf* context before the Prophet ﷺ speaks, like `#512` or Umm Zarʿ `#4981`), where should `sanad_ar` strictly end and `matn_ar` strictly begin?
