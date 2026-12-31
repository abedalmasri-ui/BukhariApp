# Claude Code Critique: Awkward Sanad/Matn Splits, Split Tool & Reader Log (v1.1)

- **Author:** Claude Code (Consulting Partner: UX, Language & Technical Architecture)
- **Status:** Critique complete, read-only. No code or DB was touched.
- **Basis:** `brief.md` only. I did not query the DB for this round, so every rule below must be validated against the gold set (see 1.3) before anything is applied.

## Bottom line

1. Fix the data first, in staged batches, anchored on the **already-linked narrator chain** (`hadith_narrators`), not on `قَالَ` pattern matching. `split_confidence` is a record of how the splitter matched, not of whether the split is right.
2. The in-app tap-a-word tool with a local override and reversible log book is too much machinery for the problem. Ship a light **"report this split"** button (mailto, no local override) first. Add overrides only if reports show real demand.
3. Reader Log is worth building, as a tab inside الدفتر, with a capped trail plus a compact read-set for progress.
4. Classical rule for framing narratives: **the sanad ends at the last narrator in the chain; everything that narrator reports is matn, including companion framing.**

---

## 1. Triage of the ~970 suspected splits

### 1.1 Do not trust `split_confidence`
The brief already proves it: `#4983`, `#4705`, `#3542`, `#3748` are all `high`. The label measures "a pattern matched", and the pattern (the last `قَالَ` / `فَقَالَ` / `إِنَّ`) is the very bug. After the fix, relabel what you touch (for example `fixed_auto` vs `fixed_reviewed`) so the label becomes trustworthy again.

### 1.2 The strongest deterministic anchor: the linked chain
You already have 38,050 `hadith_narrators` rows over 7,154 hadiths. The correct boundary is almost always:

> end of the **last linked narrator's name in the chain** (path-aware for taḥwīl), plus the connector words that belong to him (`قَالَ`, `قَالَتْ`, `أَنَّ`, `أَنَّهُ`, `يَقُولُ`, `سَمِعْتُ` and the like, and `عَنِ النَّبِيِّ ﷺ` when it closes the chain).

The matn begins at the first word after that. This beats "first `قَالَ` after the isnād" because it cannot be fooled by a `قَالَ` inside a story. Cautions:

- Anchor on the **last path's** final narrator, not any mention. Use `path_index`/`position`, as the 1.0.3 taḥwīl fix does.
- Names recur inside matn (`قَالَ أَبُو هُرَيْرَةَ` mid-story, `قَالَ أَبُو عَبْدِ اللَّهِ` as Bukhārī's own gloss). Never re-open the sanad because a name appears later.
- The 123 hadiths without chain rows and the 224 `unsplit` need a different path (human or text-only rules).
- Duplicate narrator ids (see the earlier zero-hadith audit) can hide the real last narrator. Resolve by text span, not by id.

### 1.3 Calibrate on a gold set before touching anything
You have about 78 hand-fixed records (`fixed` 26, `fixed_p2` 39, `fixed_manual` 11, `manual` 2) plus `#512`. Run the proposed rule over those **without writing**; it must reproduce the human boundary on almost all of them. Add a few classic hard cases (long taḥwīl chains, muʿallaq, `#4981`) to the gold set. If the rule disagrees with a gold record, fix the rule, not the record.

### 1.4 Triage order (cheapest and most certain first)
1. **Heuristic C (294, sanad ends mid-clause on `كَانَ`/`أَنَّ`/`ثُمَّ`/`إِنَّ`).** These are objectively wrong, since a sanad cannot end there. Mostly mechanical; fix first.
2. **Heuristic B, tightened.** `صلى الله عليه وسلم` inside a sanad is legitimate only near its end (`عَنِ النَّبِيِّ ﷺ`, `سَمِعْتُ النَّبِيَّ ﷺ`). Flag it only if it appears **earlier than about the last 40 characters** of the sanad. That cuts false positives sharply.
3. **Heuristic A, but expect false positives.** Long sanads can be real: taḥwīl chains (317), merged paths, `وَاللَّفْظُ لِفُلَانٍ` notes, muʿallaq with sources. Treat length as a *priority sort*, not a verdict.
4. De-duplicate the union of A, B, C (they overlap heavily), then sort by `len(sanad_ar)` descending. The worst offenders are also the most visible.

### 1.5 Apply in tiers, never in one bulk write
- **Tier 1, auto-propose, auto-apply only when all hold:** proposed boundary comes from the linked-chain anchor; it moves text from sanad to matn (never the reverse); the new sanad ends on a narrator name plus a legal connector; `sanad + matn` equals the original `arabic_full` modulo whitespace; matn is non-empty. Output as a **diff report** (old vs new boundary, 6 words either side) before any write.
- **Tier 2, human review in batches of about 40 to 50**, sorted by severity, with the diff shown in Arabic. One person can do this in sittings; do not try 970 at once.
- **Tier 3, leave and log:** anything where the chain anchor and the text disagree. Do not guess.
- **Invariants after every batch:** no text loss, FTS rebuilt, `narrators` links untouched, sanad display for taḥwīl still correct, spot-check 20 random changed hadiths in the running app.

### 1.6 Release shape
A DB change forces a new EAS build anyway. Do not rush it into 1.0.3. Ship 1.0.3 as planned and put the staged split fix in **1.0.4**, with a changelog line like "تحسين الفصل بين الإسناد والمتن في ٣٠٠ حديث" (use the real number).

---

## 2. Split Tool UX & scholarly safeguards

### 2.1 Candid scope critique
The tool solves a data problem with a per-user feature. The real fix is the batch above. Once it lands, the remaining long tail is probably small, and each wrong split is a *shared* error that should be fixed for everyone, not hidden on one phone. A local override also creates support risk: a tester reports "hadith #5 looks wrong" and you cannot tell if it is the shipped text or their override.

**Recommendation:** v1 = a **report button only**. The user taps the first word of the matn, sees the highlighted boundary, and sends it via the existing `mailto:` flow. No local override, no log book, no revert. If you later want local overrides, add them after you see how many reports arrive.

### 2.2 If you build the override anyway, these are the guardrails
- **Hide it.** Put it in the hadith overflow menu (the `⋯`), never as a visible button on the card. Everyday readers should never feel responsible for fixing al-Bukhārī.
- **Frame it as the app's division, not the text.** The sanad/matn boundary is the app's own automatic segmentation; the words of the Ṣaḥīḥ are not touched. Say so in the entry sheet.
- **Never allow free text.** Tapping selects a token index only. Show a confirmation with the proposed sanad ending and matn beginning highlighted before saving.
- **Constraints:** matn must be non-empty; the sanad must keep at least one narrator name; reject a boundary inside a word.
- **Mark overridden hadiths visibly** (a small "فصل معدّل على جهازك" tag) so the user and any screenshot are honest about what is shown.
- **Store the override with a fingerprint** of the original split (token index plus a hash of `sanad_ar`). If an app update changes the DB split for that hadith, drop the stale override and tell the user, instead of applying an old index to new text.
- **Share/copy:** copy the displayed split but append nothing implying it is the app's verified boundary; or copy the full text unsplit. Decide and test.
- **Search and FTS** always use the DB, never the override. Narrator chips come from `hadith_narrators`, unaffected by the display boundary.
- **mailto limits:** some clients truncate long URIs. Send only: hadith number, token index, 5 to 6 words either side of the boundary, app version. Not the full text. No device identifiers. Make the send an explicit consent tap.

### 2.3 Arabic labels (avoid "تعديل الحديث", which sounds like editing the hadith)
| Where | Label |
|---|---|
| Menu entry | `اقتراح تصحيح الفصل` |
| Section name (if grouped) | `أدوات المراجعة` |
| Sheet explanation | `هذا الفصل بين الإسناد والمتن آلي. يمكنك اقتراح موضع بداية المتن، ولا يتغير نصّ الحديث.` |
| Instruction | `اضغط على أول كلمة من المتن` |
| Confirm | `اقتراح هذا الموضع` |
| Send | `إرسال للمراجعة` |
| If local override is built | `حفظ على جهازي` / `إعادة الفصل الأصلي` / `سجلّ التعديلات` |

Use "اقتراح" (suggest) and "مراجعة" (review) throughout. Avoid "تصحيح البخاري" and "تعديل".

---

## 3. Reader Log UX

**Placement:** a tab inside الدفتر (`ScholarNotebookModal`), named `السجل`. The notebook already means "my study material", so a trail fits there. A separate drawer adds a second entry point to maintain and teach.

**Two separate things, two cheap stores:**
- **Trail** (what you opened, in order, with time): a **capped ring buffer** of about 300 to 500 entries in one AsyncStorage key. Entry = `{type: hadith|narrator|chapter, id, ts}`. Write debounced, not on every render.
- **Progress** (what you have read): a compact **set of hadith ids**, stored as ranges or a bitset (7,277 bits is about 1 KB). This does not grow with usage, so progress is never lost when the trail rolls over.

**Rules that keep it honest:**
- **Count a hadith as "read" after a dwell** (for example 3 seconds visible) or on scroll to its end, not when it merely flashes past in a list. Otherwise progress is meaningless.
- Opening the same item twice in a row **updates the timestamp**, it does not add a row.
- Let the reader **mark read / unmark manually**; many read in print too.
- Distinguish **visited** (opened) from **read** in the UI.

**Display:** grouped by day (`اليوم` / `أمس` / date), each row `حديث #6 · ١٠:١٥ ص` or `راوٍ: شعبة بن الحجاج · ١٠:١٦ ص`, tap to jump. Use Arabic-Indic numerals and `ص`/`م` consistently with the rest of the app, and wrap strings with the existing `rtlText` helper. Optional later: show the Hijri date next to the Gregorian one, which suits this audience.

**Progress UI:** one line plus a bar, e.g. `قرأتَ ٣٤٠ من ٧٢٧٧ حديثًا`, with optional per-كتاب progress. Keep it modest; this is a study aid, not a gamified streak.

**Privacy and controls:** local only, and say so in one line. `مسح السجل` with a confirmation. Clearing the trail should not silently wipe progress; offer them as separate actions.

**Edge cases:** an id that no longer exists after a DB update (skip gracefully); a very long session (the cap handles it); AsyncStorage failure (fail silently, never block reading); jumping back must work for narrators with 0 linked hadiths (the new honest empty state).

---

## 4. Classical nuance: where the sanad ends and the matn begins

**Principle.** The matn is what the chain ends in: everything the last narrator reports. The sanad is the chain of names and the transmission formulas that connect them, up to and including the connector that attaches to the final narrator.

Consequences:

- **Companion framing is matn.** In `#512` (the account of ʿUmar ibn ʿAbd al-ʿAzīz and Jibrīl) and `#4981` (Umm Zarʿ, narrated by ʿĀʾisha), the story is part of what the narrator reports. The sanad ends at the last link (`عَنِ ابْنِ شِهَابٍ،` in `#512`; `عَنْ عَائِشَةَ رضي الله عنها قَالَتْ` in `#4981`), and the whole story is matn even where the Prophet ﷺ is not yet speaking. The brief's `#512` fix is correct under this rule.
- **Do not split the matn at the first marfūʿ line.** Cutting at the Prophet's ﷺ first words would strand the companion's framing in the sanad, which is the bug being fixed. If readers want to see where the Prophet's ﷺ words begin, that is a *display marker inside the matn* (a future nicety), not a second boundary.
- **`عَنِ النَّبِيِّ ﷺ` and `سَمِعْتُ النَّبِيَّ ﷺ`** that close the chain belong to the sanad. Treat `ﷺ` as a matn-start signal only when it appears far from the end of the sanad (see 1.4).
- **Taḥwīl (`ح`)**: both paths belong to the sanad up to where they converge; the matn begins after the shared final narrator.
- **Muʿallaq (219)**: the suspended chain (`وَقَالَ اللَّيْثُ`, `وَقَالَ ابْنُ عَبَّاسٍ`) is the sanad; the report that follows is matn.
- **Transmission remarks inside the chain** (`وَاللَّفْظُ لِفُلَانٍ`, `زَادَ فُلَانٌ`) stay in the sanad.
- **Bukhārī's own comments and mutābaʿāt after the report** (`قَالَ أَبُو عَبْدِ اللَّهِ`, `تَابَعَهُ فُلَانٌ`) stay in the matn tail. They should never trigger a second sanad. A later `ملاحظة` tag could mark them, but that is out of scope here.
- **Mawqūf and maqṭūʿ reports** (a Companion's or Tābiʿī's own statement) follow the same rule: the sanad ends at the last narrator, the saying is matn. Do not use "is it the Prophet's ﷺ speech?" as the test; use "is it the last narrator's report?".

If a scholar disagrees on a specific hadith, that is a case for Tier 2 review, not a reason to change the rule.

---

## Suggested order of work

1. Write the gold-set test and the linked-chain boundary proposer as a **read-only report** (no DB writes).
2. Fix Heuristic C and tightened B first, in reviewed batches, for 1.0.4.
3. Reader Log (trail plus read-set) as a الدفتر tab.
4. Light "report this split" button.
5. Local override and log book only if reports prove the need.
