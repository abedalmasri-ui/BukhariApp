# Claude Code Critique: Discoverability & Clarity Pass (v1.1)

- **Author:** Claude Code (Consulting Partner: UX, Language & Technical Architecture)
- **Status:** Critique complete, read-only. No code or DB was touched.
- **Read for this critique:** `brief.md`, `App.tsx` progress block (~2206 to 2255), `SplitReviewModal.tsx` (91 to 290).

## Bottom line

1. **Reader Log:** make it a visible gold pill in the progress row, in the same style as the existing `حديث آخر ↻` pill, with a clock icon **and** the word `السجل`. Add a one-time hint. Do not touch the bottom bar.
2. **Split Review:** the real problem is not the layout, it is that the picker asks the user to find one word among up to a thousand pills. Replace the wall of pills with a **short window around the current boundary plus nudge buttons**, put a **before/after preview on top**, and add a 2-step strip.
3. **Analytics:** worth doing in 1.2, but only after the duplicate-narrator audit, and as a bar chart plus a PDF, not a Figma-style map of 1,550 names.

---

## 1. `سجل القراءة` discoverability

### Why it is invisible
In `App.tsx` the entry is a suffix inside a label: `التقدم العام: حديث ${hadithId} من ${maxHadithId} • السجل`. Three problems:
- It is a **word in a sentence**, not a button. Nothing says "tap me".
- The label also describes **position** ("hadith X of 7277"), which is not the same thing as **history**. Putting them together blurs both.
- The tap target is the whole row, which readers treat as a read-only progress bar.

### Recommendation
- **Make it a pill, in the progress row.** The app already has a proven pattern a few lines above: the gold-outlined `حديث آخر ↻` pill (`borderRadius: 12`, gold border, `goldBg`). Reuse that exact style for `السجل` with a `time-outline` icon. Consistent pills teach the user "gold pill means button".
- **Icon plus word, never icon alone.** A bare clock is ambiguous (alarm? reminder?). `🕘 السجل` or `time-outline` plus the text `السجل` is self-explanatory.
- **Remove `• السجل` from the label** and leave `التقدم العام: حديث X من 7277` plus the percentage. One element, one job.
- **Placement in RTL:** the label sits on the right, the percentage on the left. Put the pill on the **left (end) side next to the percentage**, or between them if space allows, with a hit area of at least 44 by 28 points. Keep it on the same row so the card and the bottom action bar stay untouched.
- **Do not use the bottom action bar.** It is already crowded and it is for actions on the hadith in front of the reader. The log is about the reader's journey.
- **Second entry points, cheap and useful:** a `السجل` row in الدفتر (where "my study material" already lives) and the Settings entry you already have. Three doors to one room is fine; the pill is the primary one.
- **One-time hint, not a tutorial.** After the reader has opened about 5 hadiths (or on the second launch), show a small tooltip above the pill: `رجعتَ من راوٍ أو باب؟ سجلّك محفوظ هنا`. Dismiss on tap, store a flag, never show it again. This answers "no way anyone would notice" without permanent clutter.
- **Optional polish:** a tiny dot on the pill the first time the log has more than one entry, cleared on open.

### What I would not do
- A header icon alone: invisible for the same reason.
- Putting it only inside `الرواة`: the problem is losing the trail across hadith, narrator and chapter, so the entry must be reachable from the reading screen.

---

## 2. `SplitReviewModal` onboarding and layout

### What the code does today
- Tokens come from `arabicFull.split(/\s+/)`. For a long hadith (`#4983` is around 6,500 characters) that is **hundreds of pills** the user must scroll through to find the right word, and the default start is a guess from the shipped sanad length.
- The preview (`السند بعد الاقتراح`, `المتن بعد الاقتراح`) is below the pills, so a user taps a pill far up and the result appears far down, off screen. The cause and effect are separated.
- The instruction is one grey subtitle line.

### 2.1 Reorder the screen (top to bottom)
1. **Title and one-line promise:** `اقتراح موضع الفصل · حديث #٦`, subtitle `لا يتغير لفظ الحديث، إنما موضع الفاصل`.
2. **Two-step strip** (see 2.2).
3. **Live preview card, pinned at the top** (see 2.3). It must stay visible while the user taps.
4. **Word picker, windowed** (see 2.4).
5. **Sticky footer:** `حفظ على جهازي` (primary), `إرسال للمراجعة` (secondary), `إعادة الفصل الأصلي` (text link).

### 2.2 The 3-second teaching strip
Two numbered steps with a tiny static example, no video:

> **١ ابحث عن أول كلمة في المتن** (أول كلام الراوي بعد السند)
> **٢ اضغط عليها، فينتقل الفاصل │ إليها**

Under it, a one-line mini-example that shows the divider doing its job:

> `حَدَّثَنَا … عَنْ أَبِي هُرَيْرَةَ │ قَالَ النَّبِيُّ ﷺ …`
> السند ← │ → المتن

Show the strip expanded on the first visit (flag stored), collapsed to a single `كيف أستخدم هذه الشاشة؟` line afterward. Avoid "تعديل" and "تصحيح البخاري"; use `الفاصل`, `موضع الفصل`, `بداية المتن`.

### 2.3 Before and after: stacked and compact, not side by side
Side by side is wrong on a phone in RTL: two narrow columns of long Arabic lines will wrap badly. Use **two stacked rows**, and show **only the edge words**, not the full sanad and matn:

- **قبل (الفصل الحالي):** `…آخر ٦ كلمات من السند │ أول ٦ كلمات من المتن…` in a muted style.
- **بعد (اقتراحك):** the same two edges for the new boundary, in full contrast, with the sanad tinted blue and the matn tinted green (you already have `sanadBg` and `matnBg`).
- A small change badge between them: `انتقل الفاصل ٣ كلمات إلى الأمام` or `…إلى الخلف`, or `لم تغيّر الموضع` (and disable Save while unchanged).

The edge-only view is already half built: `tailWords(…, 6)` and `headWords(…, 6)` exist for the log entries. Reuse them for the live preview so the full-length text is not re-rendered on every tap.

### 2.4 Divider treatment: do both
Use a **visible gold divider and highlight the two neighbouring words**:
- A gold `│` token rendered **between** the last sanad pill and the first matn pill.
- The first matn pill gets a gold outline and a small label above it, `بداية المتن`.
- The last sanad pill gets a faint blue tint and `آخر السند`.
- Everything before the boundary is blue-tinted, everything after is green-tinted, so the whole line reads as two zones with one seam.

### 2.5 Make the picker usable on long hadiths (the biggest fix)
- **Show a window**, about 12 words either side of the boundary, not the whole text. Add `‹ كلمات أقدم` / `كلمات أحدث ›` to slide the window.
- **Nudge buttons** under the preview: `◀ كلمة` and `كلمة ▶` to move the divider one word. Tapping a pill still works, nudging is for fine adjustment and for people whose finger misses a small pill.
- **Candidate chips (optional, high value):** quick jumps to likely boundaries, i.e. the word after each `قَالَ` / `قَالَتْ` / `أَنَّ` near the current boundary. A reader who does not know where a matn starts can still find a sensible point in one tap.
- **Auto-scroll** to the current boundary on open so the first thing visible is the seam.

### 2.6 Smaller issues I noticed in the file
- The validation message says `يجب أن يبقى اسم راوٍ واحد على الأقل في السند`, but the check is `selectedIdx < 2` (two words). The message and the rule disagree. Say what the rule is (`يجب أن يبقى في السند كلمتان على الأقل`) or check for a narrator name.
- After `حفظ على جهازي` the user only gets an alert. Close the modal (or jump to the changed hadith) so they see the result of their action, with a small `فصل معدّل على جهازك` tag on the card.
- The quote-balance check counts `"` characters only; Arabic text may also use `«»` or `“”`. Treat it as a hint, not a block, or extend the check.
- The mailto body includes OS version and an exact timestamp. Harmless, but say so in one line near the button (`يُرسل رقم الحديث والموضع المقترح فقط`) so the consent is informed.

---

## 3. Narrator Analytics (1.2): quick take

**Worth doing, but sequence it.** It is a nice orientation page for students of knowledge, and it fits as a sub-screen opened from a small `إحصاءات` pill in the `الرواة` header (the same pill pattern as above).

**Sequence matters:** the duplicate-narrator audit (the `#34` vs `#4221` Jābir problem) would **skew the buckets**, since a narrator split across two ids lands in a lower bucket than he belongs. Publishing charts before the dedupe either exposes the bug or bakes in wrong numbers. Do the dedupe first.

**Be careful with the numbers.**
- Counts here are hadiths *in this app's chains*, and Bukhārī repeats hadiths, so the number is "ورد في أسانيد البخاري (بالتكرار)", not "unique hadiths". Label it honestly.
- Count-only buckets (`1`, `2-5`, `6-20`, `21-100`, `100+`) are fine for orientation, but scholars think in *ṭabaqāt* and in *al-mukthirūn* (most prolific narrators). Add a short **`المكثرون`** list (top 10 or 20) and a **ṭabaqa breakdown** (Companions, Tābiʿūn, Atbāʿ al-Tābiʿīn, Bukhārī's shaykhs). These will interest scholars more than a pie of count buckets.

**Chart choice for mobile.**
- **Horizontal bar chart** over a donut for the five buckets: labels are readable in RTL, bars are easy to tap (tap a bar to filter the list), and the numbers print on the bar. A donut can be the small hero at the top if you want it.
- Use one SQL query with `CASE` buckets, cached in memory; no heavy chart library. Plain `View` bars, or `react-native-svg` if it is already a dependency, are enough and cannot slow the app.

**Export, realistic version.**
- A single printable **diagram of all 1,550 names** is not legible on a phone and is a poor print too. Do not promise it.
- Offer a **PDF report** generated from HTML (`expo-print`, shared with `expo-sharing`): the chart, the buckets, the `المكثرون` list, and a table of narrators grouped by ṭabaqa. That prints well and is easy to share.
- A **PNG of the chart** (view capture) is a cheap second option for sharing on social media.
- A genuine ṭabaqa "map" is better as a **poster-style SVG with bands and counts** (not 1,550 names), generated offline and shipped as an asset or exported from the app, if you want the Figma look.

---

## Suggested scope for 1.1

1. `السجل` pill, label cleanup, one-time hint. Small and safe.
2. Split Review: live preview on top, windowed picker, nudge buttons, 2-step strip, unchanged-state handling, message fix. This is the larger piece; build it behind the same hidden entry point.
3. Leave Analytics for 1.2, after the duplicate-narrator audit.
