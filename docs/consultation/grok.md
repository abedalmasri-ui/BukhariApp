# Grok Build Critique: Awkward Sanad/Matn Splits, Split Tool & Reader Log (v1.1)

- **Author:** Grok Build (Consulting Partner: Product Critique, Culture & Edge Cases)
- **Status:** Critique complete. Read-only. No production code or `assets/db/bukhari.db` was edited.
- **Read for this critique:** `brief.md`, hadith display / share / search / notebook / progress paths in `App.tsx`, `ShareHadithModal.tsx`, `ScholarNotebookModal.tsx`, and a fresh read-only pass over the cited hadiths in `assets/db/bukhari.db`.

## Bottom line

1. Do **not** trust `split_confidence`. `high` still contains `#4983`, `#4705`, `#3542`, and `#3748`. Heuristics are detectors, not writers.
2. Triage by **reader harm**, not by the 970-row bucket. First fix cuts that break a sentence or a prophetic quotation. Then fix narrative hadiths whose story sits in the sanad box.
3. Do **not** ship an in-app split tool to ordinary readers. If a tool exists at all, hide it as a tester review aid. Everyday users must never feel responsible for repairing *Ṣaḥīḥ al-Bukhārī*.
4. Keep the Reader Log out of **الدفتر**. The notebook is bookmarks and personal notes. A trail belongs in its own **سجل القراءة**.
5. Scholarly rule: **sanad ends at the last transmitter. Matn begins with the report**, including Companion framing, dialogue, and occasion. The Prophet’s ﷺ words are not the only matn.

---

## What the reader actually sees

Arabic reading shows `sanad_ar` **expanded by default** (`showSanad` starts `true`). The matn pane then prints `matn_ar`. So a bad split is not a hidden metadata issue. It is the first screen.

On `#4705` the sanad box holds a 3,685-character story, and the “hadith” is a 70-character closing quote. On `#4983` the sanad ends mid-speech: `...إِنَّ` and the matn starts `أُولَئِكَ قَوْمٌ...`. That is a broken quotation of the Prophet ﷺ, not an awkward paragraph break.

Share makes this worse. “Matn only” shares `matn_ar`. A user sharing `#4705` or `#4981` would send the last line and drop the story. Search still finds the full text through `arabic_full`, but the reading card and the share card both trust the split.

`arabic_full` is intact on the cited rows. The verified Bukhari wording is not lost. The **presentation boundary** is wrong. Any repair must move the boundary and leave the letters untouched.

Local DB counts already differ slightly from the brief (`medium` 1,637, `fixed_manual` 12) because `#512` is already marked fixed. Treat the brief’s distribution as the audit snapshot, then re-count after each batch.

My independent scan with the brief’s rules landed close: Heuristic A **966**, B **599**, last-token C **267**. Of A, **659** are labeled `high`. The exact 970 is less important than this: the confidence label does not protect the worst rows.

---

## 1. How to triage and fix the ~970 suspected splits

**Do not auto-rewrite 970 hadiths from length ratios.** A long sanad is sometimes a long *taḥwīl* chain. A short matn is sometimes a short genuine matn. Heuristic A also caught 16 `unsplit` rows and a few already-fixed rows. Blind application will “repair” sound hadiths and miss quiet ones.

**Do not trust `split_confidence`.** The original splitter appears to have matched a late `قَالَ` / `فَقَالَ` / `إِنَّ` instead of the first clause after the isnād. That is why `high` can still cut inside `إِنَّ أُولَئِكَ قَوْمٌ`.

**Use staged, human-verified batches. Deterministic rules only build the queue.**

### Priority order

| Priority | Detector | Why it comes first | Example |
|---|---|---|---|
| **P0** | Sanad ends inside a quotation or mid-sentence (`إِنَّ`, open quote, dangling `فَقَالَ`) | The reader sees a broken prophetic sentence | `#4983`; **54** hadiths currently end `sanad_ar` on `إِنَّ` |
| **P1** | Heuristic B: long sanad with ﷺ and `matn_ar` < 90 | The hadith card looks empty; share-matn is a stub | `#4705`, `#4883`, `#4785` |
| **P2** | Narrative swallowed, but leftover matn is still long | Story is in the isnād box; matn starts mid-scene | `#3542`, `#3748`, `#4981`, `#5187` |
| **P3** | Heuristic C mild cases: sanad ends on `كَانَ` / `أَنَّ` | Sentence is split, but both halves remain readable | `#94`, `#248`, `#379` |
| **P4** | Remaining Heuristic A / `unsplit` / `medium` | Needs eye, not a rule | leftover queue |

P0 is small enough to finish by hand. I would not start v1.1 with a 970-row AI rewrite.

### Safe repair method

For each queued `id_in_book`:

1. Read `arabic_full` as the source of truth.
2. Find the end of the isnād: last transmitter, then the report.
3. Write new `sanad_ar` / `matn_ar` as two slices of that same string. No paraphrase, no tashkīl “cleanup”, no dropped punctuation.
4. Check that `sanad_ar + matn_ar` still reconstructs `arabic_full` (allowing only the existing join space).
5. Mark `split_confidence = 'fixed_manual'` only after a human pass.
6. Re-run P0/P1 detectors. A batch is done when those detectors no longer hit the repaired IDs.

AI may **propose** a boundary. A person who can read the isnād must accept it. Companion names, *taḥwīl* (`ح`), muʿallaq openings (`قَالَ يحيى بن سليمان`), and Bukhārī’s own comments (`قَالَ أَبُو عَبْدِ اللَّهِ`) are exactly where a model will guess.

### What not to do

- Do not bulk-split on the first `قَالَ`. In Bukhārī, `قَالَ` is everywhere inside the chain: `حَدَّثَنَا عَبْدُ اللَّهِ بْنُ مَسْلَمَةَ، قَالَ قَرَأْتُ عَلَى مَالِكٍ`.
- Do not bulk-split on the last `قَالَ`. That is the bug that produced `#4983`.
- Do not treat `صلى الله عليه وسلم` inside `sanad_ar` as automatic proof of a bad split. The phrase appears in **5,097** sanads, often as `عَنِ النَّبِيِّ صلى الله عليه وسلم أَنَّهُ...` while the matn is still intact.
- Do not “fix” `#6`-style rows just because a heuristic fired. `#6` currently ends the sanad at `كَانَ رَسُولُ اللَّهِ صلى الله عليه وسلم` and starts the matn at `أَجْوَدَ النَّاسِ`. That is readable. It is not in the same class as `#4983`.

Ship the P0 + P1 repairs in the database. Leave the long tail to later verified batches. A wrong automatic split of a sound hadith is worse than a remaining awkward one.

---

## 2. Split Tool UX & scholarly safeguards

**Hide it. Yes.** Everyday readers open this app to read Bukhārī, not to edit its skeleton. A visible “fix the split” control teaches the wrong lesson: that the printed boundary is theirs to settle, and that the app’s text is unstable.

If the Product Owner still wants a tester tool in v1.1:

- Put it behind **أدوات المراجعة**, not on the main reading card.
- Use **اقتراح موضع الفصل**, not **تصحيح البخاري** and not **تعديل النص**.
- The user taps a word. There is no free-text editing. That constraint is right: the letters of the Ṣaḥīḥ stay frozen.

### Exact Arabic labels

| Place | Label |
|---|---|
| Hidden entry | `أدوات المراجعة` |
| Action | `اقتراح موضع الفصل` |
| Instruction | `اضغط الكلمة التي يبدأ عندها المتن. لن يتغير لفظ الحديث.` |
| Preview headings | `السند بعد الاقتراح` / `المتن بعد الاقتراح` |
| Save | `حفظ على هذا الجهاز` |
| Log title | `سجل اقتراحات الفصل` |
| Revert | `تراجع` |
| Send | `إرسال للمراجعة` |
| Banner on a locally overridden hadith | `عرض محلي لاقتراح الفصل — النص الأصلي محفوظ` |

Do **not** use `تصحيح`, `إصلاح النص`, or `أنت تفصل السند`. Those phrases make a tester feel like a muḥaqqiq of Bukhārī, and they make a curious reader feel the app is unsafe.

### Guardrails

1. **Local only.** AsyncStorage override. The bundled DB remains the canonical split for everyone else.
2. **Always show a before/after preview** of both panes before save.
3. **Reject empty matn, empty sanad, and a matn that starts inside the first two transmitters.**
4. **Reject a boundary that leaves `sanad_ar` ending inside an open quotation.**
5. **One active override per hadith.** The log keeps history; the reading card uses the latest accepted local proposal.
6. **1-tap revert** restores the shipped split, not a guessed “original.”
7. **Send for Review** uses the existing `mailto:` path and includes hadith number, before, after, app version, and timestamp. No backend, no public UGC, no silent upload.
8. **Do not feed tester taps back into `assets/db/bukhari.db` automatically.** A mailto is a lead, not a patch.
9. **Keep the tool off by default** in store builds, or at least off the main card. Closed-testing reviewers can be told where it lives.

The deeper product point: a split tool does not replace the P0/P1 database repair. If `#4983` ships broken, a hidden tester tool will not save the ordinary reader who opened the hadith this morning.

Tap targets also need care. Bukhārī text is fully vowelled, with commas, quotation marks, and `صلى الله عليه وسلم`. “Tap a word” must snap to a stable token boundary, including the following comma if that comma is the isnād close. Otherwise two testers will propose two different cuts of the same sound text.

---

## 3. Reader Log UX

**Do not put this inside الدفتر.** The notebook already means: saved hadiths, personal notes, tags, export. The in-app guide says the same. Mixing an automatic trail into that modal will make people think the app is writing notes for them, and it will bury bookmarks under a long history.

**Use a dedicated سجل القراءة**, opened from the existing progress line (`آخر حديث` / `تقدّمك`) or from Settings. One tap, chronological, newest first.

The app already stores `lastHadithId` and `readIds`, and it marks a hadith read after a 3-second dwell on the reading tab. What it does **not** store is the trail: hadith → narrator → another hadith → another book. That is the actual complaint. A progress count does not get the reader back to Shuʿbah after they wandered off.

### What to log

Log **intent**, not every render:

- opened hadith `#N` from sequential reading, search, a book, or a narrator card
- opened narrator biography
- jumped from a narrator’s hadith list back into a hadith

Do **not** append a new row every time the same hadith re-renders, and do **not** log sequential swipes as dozens of near-duplicate events. Coalesce: if the reader stays in sequential reading, keep one “reading session” row plus the latest hadith number.

Sample row, Arabic first:

> حديث #6 — ١٠:١٥ ص  
> راوٍ: شعبة بن الحجاج — ١٠:١٦ ص

Each row is 1-tap jump back: restore the tab, the hadith or narrator, and the previous reading source.

### Caps and storage

AsyncStorage is enough if the log is capped.

- Keep the last **200** events, or the last **14** days, whichever comes first.
- Store ids, type, and timestamp. Do not store full matn text in the log.
- Reset Progress already says it clears `سجل القراءة`. If this new trail ships, Reset must clear it too, and the confirmation copy must stay honest.
- 200 short rows are cheap. An uncapped log of every narrator tap over months is how a reading app becomes sluggish on older phones.

Progress can stay as it is: `readIds.length / 7277`. The log is for **returning**, not for a second scoring system. Do not add streaks or badges to the trail.

---

## 4. Classical nuance: where sanad ends and matn begins

**Sanad** is the chain: who transmitted from whom, with the transmission verbs (`حدثنا`, `أخبرنا`, `سمعت`, `عن`, `أنبأنا`), including *taḥwīl* and a muʿallaq opening when Bukhārī begins with `قَالَ فلان`.

**Matn** is the report. That includes:

- the Companion’s words
- the Companion’s framing narrative, even when the Prophet ﷺ has not yet spoken
- dialogue, occasion (*sabab*), and scene-setting
- the marfūʿ speech itself
- closing remarks that belong to the same khabar

The common mistake is to treat matn as “only what the Prophet ﷺ said.” That rule would destroy narrative hadiths. In those reports the story **is** the matn.

### `#512` — the local fix is the right scholarly cut

Current local text:

- Sanad: `حَدَّثَنَا عَبْدُ اللَّهِ بْنُ مَسْلَمَةَ، قَالَ قَرَأْتُ عَلَى مَالِكٍ عَنِ ابْنِ شِهَابٍ،`
- Matn starts: `أَنَّ عُمَرَ بْنَ عَبْدِ الْعَزِيزِ، أَخَّرَ الصَّلَاةَ يَوْمًا...`

ʿUmar ibn ʿAbd al-ʿAzīz delaying the prayer is not isnād. It is the occasion. Ibn Shihāb is the last named transmitter in this Mālik path. The report begins with `أن`. Keep this as the model for `#512`-style rows.

### `#4981` Umm Zarʿ — the whole story is matn

Sanad should end at `عَنْ عَائِشَةَ، قَالَتْ`.  
Matn begins with `جَلَسَ إِحْدَى عَشْرَةَ امْرَأَةً...` and includes the eleven women’s speech, Umm Zarʿ, Abū Zarʿ, ʿĀʾishah’s narration, **and** the Prophet’s closing words `كُنْتُ لَكِ كَأَبِي زَرْعٍ لِأُمِّ زَرْعٍ`.

The current split leaves only that closing line, plus Bukhārī’s later comments, in `matn_ar`. That is backwards. `قَالَ أَبُو عَبْدِ اللَّهِ` is the compiler’s note, not the isnād, and it must not become the visible “hadith” while ʿĀʾishah’s story sits in the sanad box.

### Other cited rows, same rule

- **`#4983` / `#4705`:** Ibn ʿAbbās’s long conversation with ʿUmar, and the visit to the Prophet ﷺ, are matn. The isnād ends at Ibn ʿAbbās. Cutting at the last `إِنَّ` or the last `فَقَالَ` is not a classical split. It is a string accident.
- **`#3542`:** ʿAmr ibn Maymūn’s account of ʿUmar before the stabbing, the shūrā, and the waṣiyya is matn. The isnād ends at ʿAmr ibn Maymūn.
- **`#3748`:** Anas’s narrative of the Prophet ﷺ going to Madinah and addressing the Jews is matn.
- **`#118`:** Abū Hurayrah’s defense of his abundance of hadith is matn, starting at `قَالَ إِنَّ النَّاسَ يَقُولُونَ...`.
- **`#94` / `#379`:** `أَنَّ النَّبِيَّ صلى الله عليه وسلم كَانَ` belongs to the matn. Leaving `كَانَ` at the end of the sanad splits a single predicate.

### Practical boundary rules for the repair batches

1. Walk the chain until the last transmitter of **this** report.
2. If the next words are the Companion or Tābiʿī speaking, describing, or narrating a scene, those words open the matn.
3. Keep *mawqūf* framing inside the matn even when no marfūʿ sentence follows immediately.
4. Keep Bukhārī’s own comments after the report, not inside the sanad.
5. In *taḥwīl*, finish **all** paths, then start the matn once.
6. In a muʿallaq, the shortened chain is still sanad; the report is still matn.
7. Never cut inside a quotation, a verse, or a prophetic sentence.
8. Never change a letter of `arabic_full`.

If a row is genuinely ambiguous, leave the current split and flag it. An unfixed awkward break is safer than a confident wrong cut in *Ṣaḥīḥ al-Bukhārī*.

---

## Suggested v1.1 scope

1. Hand-fix **P0** (mid-quote / mid-sentence cuts, starting with the 54 sanads that end on `إِنَّ`) and **P1** (tiny leftover matn). Verify each against `arabic_full`.
2. Queue P2 narrative swallows, including `#4981`, `#3542`, `#3748`, as the next verified batch. Do not auto-write the 970.
3. Do not ship a reader-facing split editor. If testers need one, hide it under `أدوات المراجعة` with the labels and guardrails above.
4. Add **سجل القراءة** as its own capped trail. Leave **الدفتر** for bookmarks and notes.
5. Adopt the classical boundary: sanad ends at the last transmitter; matn begins with the report, framing included.

The product promise is that a reader can open a hadith and see the isnād as isnād and the report as report. `#4983` currently breaks a sentence of the Prophet ﷺ across that line. Fix that class first. Everything else in this brief is secondary to not presenting a cut quotation as the text of Bukhārī.
