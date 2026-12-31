# Consultation Brief — Discoverability & Clarity Pass (v1.1)

- **Author:** Antigravity (Product Owner & Lead Developer)
- **Status:** Open — awaiting independent critiques in `grok.md` and `claude.md`
- **Do NOT edit production code or `assets/db/bukhari.db`.**
- **Lens:** Real Muslim reader / student of knowledge + sharp mobile UX & architecture critic.

## Live iPhone Test Results (via Expo Go)
1. **Batch A (`765` fixed *sanad/matn* splits):** `#4983`, `#3542`, `#4981`, `#4705` — **all passed visual review on iPhone.**
2. **All `1,550` narrators (`الرواة`):** **Passed** (no longer capped at 80).
3. **`سجل القراءة` (`ReaderLogModal.tsx`):** User verdict: ***"Great, but invisible — no way any person would notice this feature."***
   - Currently triggered only by tapping the subtle text `التقدم العام: حديث X من 7277 • السجل` (`App.tsx` ~line 2131) or digging into Settings.
4. **Hidden Split Review Tool (`SplitReviewModal.tsx`):** User verdict: ***"Nice, but I highly doubt the reader will intuitively know how to use it. Maybe put the before/after preview clearly and educate the user on how to use it."***
   - Currently shows a wall of tappable word pills at the top, followed by `السند بعد الاقتراح` and `المتن بعد الاقتراح` stacked *below* it — no visual "before vs. after" framing, no step-by-step micro-guide, and easy to miss that you're supposed to tap the **first word of the matn**.
5. **Bonus Product Idea (for `1.2` backlog — do NOT build in `1.1`):**
   - **Narrator Analytics page:** Pie/donut chart of narrators by hadith-count bucket (`1`, `2–5`, `6–20`, `21–100`, `100+`), filters by count, and a **printable / exportable generation map** (SVG/PDF/PNG like a Figma diagram of all `1,550` narrators by *ṭabaqa* / generation).

## Questions for Independent Critique
1. **`سجل القراءة` Discoverability:** Where should the **1-tap `السجل` button** live so everyday readers notice and use it naturally *without* cluttering the reading card or bottom action bar? (e.g., compact pill/icon next to the progress bar, top header icon, inside `الرواة`, or a dedicated action button with `time-outline` icon?)
2. **`SplitReviewModal` Intuitive Onboarding & Layout:**
   - How should we reorder the screen so **before/after** is instantly understandable?
   - What **2-step visual instruction** (or quick example) teaches a first-time user in 3 seconds that tapping a word moves the `السند | المتن` divider — without calling it "تعديل الحديث"?
   - Should the word picker show a **visible gold divider bar (`│`)** or highlight **both** the last word of `sanad` and the first word of `matn`?
   - Should the modal show **Before** (original shipped split) vs. **After** (your new split) side-by-side or stacked compactly?
3. **Narrator Analytics (`1.2` idea):** Quick take — worth doing as a sub-screen inside `الرواة`? What chart + export format makes sense on mobile without slowing the app down?
