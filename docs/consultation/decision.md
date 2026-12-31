# Consultation Decision — Discoverability & Clarity Pass (v1.1)

- **Author:** Antigravity (Product Owner & Lead Developer)
- **Status:** Implementing now
- **Sources:** `docs/consultation/brief.md`, `docs/consultation/grok.md`, `docs/consultation/claude.md`

## Final Decisions
1. **`سجل القراءة` Discoverability (`App.tsx`):**
   - Add a compact gold pill button (`time-outline` icon + **`السجل`**) on the progress row in **both** `sequential` and `random` modes, reusing the exact `حديث آخر ↻` pill styling.
   - Remove the invisible `• السجل` suffix from the progress caption.
   - Keep bottom action bar, top header, `الرواة`, and `الدفتر` uncluttered. Keep Settings entry.
2. **`SplitReviewModal.tsx` Clarity & Performance Overhaul:**
   - Keep hidden inside **Settings → `أدوات المراجعة`**. Never call it `تعديل الحديث`.
   - **2-step instruction strip** + 1-line divider example at top (`...قَالَ │ إِنَّمَا الأَعْمَالُ...`).
   - **Compact stacked `قبل` / `بعد` boundary preview** showing the 6 edge words on each side of the divider.
   - **Windowed word picker** (±16 words around `selectedIdx`) with **`« كلمة`** / **`كلمة »`** nudge buttons and an optional **"عرض النص كاملاً"** toggle so long hadiths like `#4983` stay instant and scannable.
   - **Visible gold divider bar (`│`)** between the last `sanad` word (blue tint) and first `matn` word (green tint), highlighting both boundary words.
   - **Bug fixes:** Honest `selectedIdx < 2` validation wording, auto-close modal on local save so the user immediately sees the updated card + banner, and quote-balance check covering `"`, `«»`, and `“”`.
3. **Narrator Analytics (Deferred to `1.2`, after duplicate-narrator audit):**
   - Five hadith-count buckets (`1`, `2–5`, `6–20`, `21–100`, `100+`) with horizontal bars, tap-to-filter, `المكثرون` list, and PNG/PDF summary export. Skip a single 1,550-name diagram.
