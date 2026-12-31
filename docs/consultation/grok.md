# Grok Build Critique: Discoverability & Clarity Pass (v1.1)

- **Author:** Grok Build (Consulting Partner: Product Critique, Culture & Edge Cases)
- **Status:** Critique complete. Read-only. No production code or `assets/db/bukhari.db` was edited.
- **Read for this critique:** `brief.md`, `App.tsx` (reading header, action bar, Settings, narrator overview), `ReaderLogModal.tsx`, `SplitReviewModal.tsx`, `AppGuideModal.tsx`.

## Bottom line

1. **`سجل القراءة` is invisible because the control does not look like a button.** The sequential progress line is tappable, but it reads as a status caption. Put a compact **`السجل`** pill on that same row. Do not add it to the bottom action bar, the crowded top header, or **الرواة**.
2. **`SplitReviewModal` fails because the word wall comes first and the screen never shows Before.** Reorder to: two-step instruction → Before → word picker with a gold divider → After. Keep the tool inside **أدوات المراجعة**. Do not teach ordinary readers that they should repair Bukhārī.
3. **Narrator Analytics can wait for 1.2**, and only as a small sub-screen inside **الرواة**. A donut of five hadith-count buckets is enough. A printable map of all 1,550 narrators is the wrong artifact for a phone.

---

## 1. `سجل القراءة` discoverability

The tester verdict is right. The feature itself is good: local, capped at 200, grouped by day, one-tap return. The entry points are the problem.

Today a reader can open it only by:

- tapping the sequential line `التقدم العام: حديث X من 7277 • السجل` (`App.tsx` ~2233)
- or opening Settings and finding `سجل القراءة (N)`

That line looks like metadata. `السجل` is a suffix after a long progress sentence, in the same muted 12px style as the rest of the caption. There is no pill, no icon, no chevron. People do not tap captions.

Two extra holes:

- **Random-hadith mode has no log entry on the reading screen.** The random header is not wired to `setShowReaderLog`. A reader who wanders through random hadiths and narrator cards loses the trail exactly when the log would help, and the only remaining door is Settings.
- **The app guide never mentions `سجل القراءة` as a feature.** The only guide hit is the Reset warning. A hidden feature with no guide line stays hidden.

### Where the 1-tap button should live

**Primary: a compact pill on the reading progress row.**

Keep the progress text as progress. Put a separate gold-outline pill on the opposite side of that row:

> `⏱ السجل`

or, if the count helps:

> `⏱ السجل · ١٢`

Use the existing `time-outline` icon already in `ReaderLogModal`. The pill must look tappable: border, padding, gold text. The progress caption can stay tappable as a secondary hit target, but the pill is the thing people will notice.

This row is the right place because the log is a **return path while reading**. The reader who jumped hadith → narrator → another hadith is still on this screen, looking at the top of the card.

**Also show the same pill in random mode.** One control, both reading modes.

**Keep the Settings row** as the backup door. Do not remove it.

### Where it should not live

- **Bottom action bar.** That bar already has five actions: حفظ، الدفتر، رواة الحديث، بحث، مشاركة. A sixth button will wrap or shrink the labels. The brief is right to protect this bar.
- **Top header.** The left cluster already holds theme, trophies, `؟`, and feedback; Settings sits on the right. A fifth 38px icon on a small iPhone header is clutter, and a clock icon there has no reading context.
- **Inside الرواة.** The log is a reading trail, not a narrator tool. Putting it there teaches the wrong mental model.
- **الدفتر.** Already settled: the notebook is bookmarks and personal notes.

### Copy and first-run hint

Label the pill **`السجل`**, not `التاريخ` and not `History`. In this app `سجل القراءة` already means the trail.

Add one line to the hadith-screen section of `AppGuideModal`:

> `السجل: يعرض الأحاديث والرواة الذين فتحتهم، للعودة إليها بنقرة واحدة.`

Optional, and only once: after the reader’s first narrator-to-hadith jump, a one-time toast `يمكنك العودة من السجل` is enough. Do not add a permanent coach mark on the reading card.

Home / intro already shows `آخر حديث`. That bar should keep resuming sequential reading. It does not need a second log button.

---

## 2. `SplitReviewModal` onboarding and layout

The current screen opens on a wall of tappable word pills. Below that, two cards say `السند بعد الاقتراح` and `المتن بعد الاقتراح`. There is no Before. The subtitle does say `اضغط الكلمة التي يبدأ عندها المتن`, but it sits in muted 12px type above the wall, so the tester never learned the job.

This tool should stay hidden under Settings → **أدوات المراجعة**. The discoverability problem here is **inside the modal**, not on the reading card. Do not put `اقتراح موضع الفصل` on the hadith screen.

### Reorder the screen

Top to bottom:

1. **Title + two-step instruction** (always visible, not a muted subtitle)
2. **Before** — the shipped split, compact
3. **Word picker** — with a visible divider
4. **After** — the proposed split, compact
5. **Save / Send / Revert**

The word picker should not be the first thing on the screen. On a long hadith the wall is hundreds of pills; the preview is currently below the fold, so the user taps blindly.

### Two-step instruction, 3 seconds

Use this exact Arabic, numbered, above everything else:

> **١.** اضغط أول كلمة من المتن.  
> **٢.** راجع «قبل» و«بعد»، ثم احفظ على جهازك فقط.

Second line, smaller:

> لن يتغير لفظ الحديث. هذا اقتراح لموضع الفصل بين السند والمتن.

Do **not** say `تعديل الحديث`, `تصحيح النص`, or `أصلح البخاري`. The letters stay frozen. The user is only moving a divider.

A worked micro-example helps more than a paragraph. Use the **current hadith’s shipped boundary**, not a fake sample:

> الآن: السند ينتهي بـ «…عَنِ ابْنِ شِهَابٍ» والمتن يبدأ بـ «أَنَّ عُمَرَ…»

Then: `اضغط كلمة أخرى لتجربة موضع جديد.`

Show this block on first open. After the first successful save, collapse it to the two numbered lines.

### Divider and highlights

Do **both**:

- a gold divider bar `│` between the last sanad token and the first matn token
- highlight **both** boundary words: last sanad word with a gold outline, first matn word filled gold

The divider is the mental model: “this is the cut.” Highlighting only the first matn word is not enough, because the eye needs to see what stayed in the isnād. Color-coding the whole sanad vs matn run can stay, but the two boundary words plus `│` are what make the tap obvious.

RTL note: the token wrap is already `row-reverse`. The divider must sit visually between those two words in Arabic order, not at the start of the wrap.

### Before vs After: stacked, not side-by-side

On a phone, side-by-side Arabic is too narrow. Stack compactly:

**قبل (الفصل المشحون)**  
`…آخر ست كلمات من السند` │ `أول ست كلمات من المتن…`

**بعد (اقتراحك)**  
`…آخر ست كلمات من السند` │ `أول ست كلمات من المتن…`

Show six-word tails/heads, not the full sanad and matn. `#4983` after the Batch A fix has a short sanad and a long matn; dumping the full after-text into two 4-line cards still hides the boundary. The boundary is the whole point.

If the proposed split equals the shipped split, say:

> لم يتغير الموضع بعد. اضغط كلمة أخرى لتجربة فصل جديد.

Disable **حفظ** until the boundary actually moves. Otherwise testers will save no-ops and fill the log.

### Keep the scholarly guardrails

- Local save only, with the existing banner `عرض محلي لاقتراح الفصل — النص الأصلي محفوظ`
- Revert to the shipped split
- Mailto for review, no backend
- Reject a cut inside an open quotation
- Never present this as editing the Ṣaḥīḥ

The 152 skipped Batch A rows are the real audience for this tool. Those testers need a clear Before/After, not a puzzle.

---

## 3. Narrator Analytics (1.2 idea)

**Worth a small sub-screen inside الرواة. Not worth a new tab, and not worth building in 1.1.**

Everyday readers come to **الرواة** to find a name or open a chain. A pie chart on the main narrator list would compete with search and the generation chips. Put one quiet entry on the existing stats card:

> `توزيع الرواة حسب عدد الأحاديث`

That opens a sub-screen. Back returns to the list.

### What to show

One donut, five buckets, using the same linked population as the list (`hadith_count > 0`, currently 1,550):

| Bucket | Why it matters |
|---|---|
| `1` | narrators Bukhārī cites once |
| `2–5` | occasional |
| `6–20` | regular |
| `21–100` | frequent |
| `100+` | the mukthirūn |

Tap a slice to filter the existing narrator list to that bucket. The chart is useful only if it becomes a door back into names.

Under the donut, four generation counts already exist as chips: الصحابة، التابعون، أتباع التابعين، القرن ٣. Repeat those four numbers. Do not invent a fifth taxonomy.

Compute the buckets with one SQL `GROUP BY` when the sub-screen opens. Cache the five integers in memory. Do not load 1,550 narrator rows into a chart library, and do not add a heavy chart dependency if five arcs or even five horizontal bars can be drawn with existing Views. Bars are actually clearer than a donut on a small RTL screen; if the Product Owner wants a donut, keep a numeric legend beside it so the slices are not the only labels.

### Export

**PNG of the summary card**, same path as the existing timeline export: donut or bars, the five counts, the four generation counts, and `رواة صحيح البخاري: 1,550`. That is shareable and printable.

Do **not** build a Figma-style map of all 1,550 narrators by ṭabaqa. On a phone it will be unreadable. As a PDF it becomes a poster nobody can use to find a narrator. Generation is already a filter on the list. A 1,550-node diagram also risks implying a precision the current `grade LIKE` buckets do not have.

Skip PDF for 1.2 unless a later print workflow actually needs it. PNG covers the mobile case.

### Performance and scholarly caution

- Open the analytics screen lazily. The main **الرواة** list must stay as fast as it is now.
- Use the same linked-count rule as the browse list, or the chart will disagree with the chips.
- Label the chart `رواة مرتبطون بالأسانيد`, not `كل رواة البخاري`. The 2,015 biography records are a different population.
- Do not rank narrators as “most important” by hadith count. Abū Hurayrah’s count is a corpus fact, not a jarḥ verdict.

---

## Suggested 1.1 scope

1. Add a visible `⏱ السجل` pill on the reading progress row, in both sequential and random modes. Keep the Settings entry. Add one guide line.
2. Reorder `SplitReviewModal`: two-step instruction, Before, picker with gold `│` and both boundary words highlighted, After. Stacked, compact, six-word boundary preview. Keep it inside **أدوات المراجعة**.
3. Leave Narrator Analytics on the 1.2 backlog, as a **الرواة** sub-screen with five count buckets and a PNG summary. No 1,550-node map.

The reading card should stay a reading card. Make the log look like a door. Make the split tool explain itself to the few people who open it. Leave the analytics poster for later.
