# Consultation Decision — Awkward Splits, Split Tool & Reader Log (v1.1)

- **Author:** Antigravity (Product Owner & Lead Developer)
- **Status:** Final decision — awaiting user go-ahead before editing code or DB batches
- **Sources:** `docs/consultation/brief.md`, `docs/consultation/claude.md`, `docs/consultation/grok.md`

## Final Decisions

1. **Classical Boundary Rule (Adopted Unanimously):**
   - `sanad_ar` ends at the **last named transmitter** (including *taḥwīl* paths and *muʿallaq* openings) plus his immediate connector (`قَالَ`, `قَالَتْ`, `أَنَّ`, etc.).
   - `matn_ar` begins with **everything that narrator reports** — including Companion framing, dialogue, occasion (*sabab*), and Umm Zarʿ (`#4981`). Bukhārī's own comments (`قَالَ أَبُو عَبْدِ اللَّهِ`) stay in `matn_ar` tail.
   - **`arabic_full` is NEVER modified** (only the split index moves).

2. **Triage & Fix of Suspected Splits (Staged, Never Bulk Auto-Rewrite):**
   - **Do NOT trust `split_confidence`** (even `high` contains `#4983`, `#4705`, `#3542`, `#3748`).
   - Run a **read-only gold-set-calibrated proposer** anchored on `hadith_narrators` (last path's final transmitter) to build prioritized **P0 → P1 → P2 → P3** diff queues:
     - **P0:** Broken quotations / mid-sentence cuts (incl. `#4983` and the **54** sanads ending on `إِنَّ`).
     - **P1:** Tiny leftover matn (`< 90` chars with long sanad + `ﷺ` far from the end, e.g. `#4705`, `#4883`, `#4785`).
     - **P2:** Swallowed narratives (`#4981` Umm Zarʿ, `#3542`, `#3748`, `#5187`).
     - **P3:** Mild mid-clause cuts (`كَانَ` / `أَنَّ`, e.g. `#94`, `#248`, `#379`).
   - **Show exact Before → After table** for each batch before writing anything to `assets/db/bukhari.db`. Mark human-verified fixes as `fixed_manual`.

3. **Split Tool + Reversible Log Book (Hidden Under `أدوات المراجعة`):**
   - **Not visible on the main reading card** (everyday readers never feel responsible for fixing *Ṣaḥīḥ al-Bukhārī*).
   - Lives inside **Settings / `أدوات المراجعة` → `اقتراح موضع الفصل`**.
   - **Strict guardrails (from both critiques):**
     - Tap-a-word boundary picker (**zero free-text editing**); snaps cleanly to token boundary.
     - Rejects empty `sanad_ar`, empty `matn_ar`, or cutting inside an open quotation.
     - Shows before/after preview before saving.
     - Stores **local-only override** in `AsyncStorage` with a **fingerprint** of original `sanad_ar` (auto-drops stale override if a future DB update fixes that hadith).
     - Shows a subtle honest tag on overridden hadiths: **`عرض محلي لاقتراح الفصل — النص الأصلي محفوظ`**.
     - Maintains **`سجل اقتراحات الفصل`** (`hadith #`, `before`, `after`, `date/time`) with **1-tap `تراجع`**.
     - Optional explicit-consent **`إرسال للمراجعة`** via `mailto:` (hadith #, token index, short before/after snippet, live app version — zero backend, zero UGC risk).
     - Search/FTS always use the canonical DB, never local overrides.

4. **Reader Log (`سجل القراءة`) — Dedicated Modal (Not Inside `الدفتر`):**
   - Keeps **`الدفتر`** purely for bookmarks & personal notes.
   - Opened with 1 tap from the **progress bar / `تقدّمك` row** and from **Settings**.
   - **Two separate lightweight stores:**
     - **Trail (`@bukhari_reader_log_v1`):** capped ring buffer of **last 200 entries** (`{ type: 'hadith' | 'narrator', id, label, ts }`, no full matn text). Coalesces consecutive duplicate opens.
     - **Progress:** existing `readIds` (`7,277` total, 3s dwell).
   - Grouped by day (`اليوم` / `أمس` / date) with Arabic time (`١٠:١٥ ص`), 1-tap jump back, privacy note (local only), and **separate** clear-trail confirmation (never silently wipes `readIds`).

## Phased Execution Plan
- **Batch A (Now, read-only DB report):** Generate exact **P0** (broken quotes / `إِنَّ` endings) + **P1** (worst `#4705`-style) **Before → After** table anchored on `hadith_narrators`. Apply only after user reviews & approves.
- **Batch B (`Reader Log`):** Build `ReaderLogModal.tsx` + wire into progress bar & Settings + `Reset Progress` integration.
- **Batch C (`Split Tool + Log Book`):** Build `SplitReviewModal.tsx` inside `أدوات المراجعة` with all guardrails above + `AsyncStorage` override map + `سجل اقتراحات الفصل` + `mailto:` consent flow.
- **Release `1.0.3` / `1.1`:** Decide whether to ship current `1.0.3` (`#6` *taḥwīl*, `1,550` narrators with `LIMIT` removed, `FeedbackFab` version, `#512`) immediately or include Batch A/B/C.
