# Daily Readings — changelog

## Version 39, second maintenance update of 15 December 2026 — the saints follow the printed calendar for its year

JK asked on 15 December 2026 that the app take its saints, as well as its fast, from the St. Innocent Liturgical
Calendar. St. Innocent Press's blessing of 14 December covers “the names of the main saints”, with credit. At his
instruction the update goes to the review copy and to the live address, which is still his and Fr Dionysios's
testing version: not shared with anyone and not announced.

- **The saints, 14 January 2027 to 13 January 2028.** The line under the date and the list under Saints of the Day
  are now the calendar's own, in its wording: its name for the day (a feast, a Sunday, a named day) and its main
  commemorations. The calendar lists about a dozen commemorations a day; the app shows the ones the calendar itself
  marks — the feast period, the first saint listed, and every entry with a rank sign, bold type or its own readings:
  693 names in the year, one to five a day. On a plain weekday the line under the date is the feast period and the
  saint of the day, or the saints the calendar ranks with a polyeleos or a vigil. The credit to St. Innocent Press
  stands under the list. The rules and the nine hand decisions are in `docs/ROCOR-VERIFICATION.md`, rule S1.
- **With or without a connection.** The names are part of the app, so a day of the calendar's year shows its line and
  its saints even when the day's readings have never been fetched.
- **The parish supplement** is still added beside the calendar's list, labelled, where the list does not already name
  the commemoration. The ROCOR feasts the app used to add itself (the Kazan and Kursk Root Icons, the New Martyrs,
  St John of Shanghai on his Saturday) are all in the calendar's own list, so they appear once.
- **Outside the calendar's year nothing changes:** the saints come from the day's data, with the same corrections.
- **Checked against the calendar itself:** every heading and every name was read twice, by two different programs, and
  agreed letter for letter; 55 days were read by eye, among them every day with a hand decision. The calendar is not
  in this repository, and only the day's name and the names of its main commemorations are in the app.
- **The tone of the week** was compared with the tone printed for each of the 365 days. They agreed on all but eight:
  the calendar prints no tone on Lazarus Saturday or from Pentecost Sunday to the Saturday after it, where the app
  showed one. The app now shows none on those days, in every year (rule T1).
- **The Epistle and Gospel were compared with the calendar's, and differ on some days. Nothing was changed.** The
  same on 208 of the 365 days; an extra reading on one side on 103; different on 54, wholly so on 35 — among them
  every day from 21 January to 7 February 2027, Sundays included, when the calendar is a week ahead in the cycle
  (rule R1; `docs/CLERGY-QUESTIONS.md`, question 16). The press's blessing covers the Scripture references; whether
  the app should use them is for JK and Fr Dionysios to decide.
- **Things printed in the calendar that look like slips**, each handled from the calendar's own words and recorded
  under rule S1: Great Martyr Theodore the Recruit under 27 February (“first Saturday of Lent”, which is 20 March);
  “Afterfeast of the Ascension” at the head of Ascension Thursday's own paragraph; the note “transferred to the
  second Friday after Pentecost” beside the Fathers of Mount Athos on Saturday 3 and Sunday 4 July (shown as printed).
- **Tests:** a new section 19 (the table's checksum and counts; the days on screen; the supplement; days outside the
  table; no connection; Sydney and New York time; the narrowest screen) and a check of the tone on the eight days.
  The five tests of corrections to the source data's saints now use 2026 dates, where those corrections still apply.

## Version 39 goes to the live address — 15 December 2026

On 15 December 2026 JK asked that version 39 be put on the live address, so that he and Fr Dionysios can make their
final tests there before Vladyka's blessing is asked. **This is not a launch:** the address has not been shared with
anyone and nothing has been announced.

- **The live site** now carries version 39 in place of version 34. It is packaged with
  `tools/make_site.py --edition personal`, so the parish's support details stay as version 34 had them (Fr Dionysios
  has approved them), with the two new support links beside them. The review copy stays at `preview/`, without the
  bank details.
- **The Eve of the Nativity, Wednesday 6 January 2027: wine and oil.** The 2027 Liturgical Calendar does not reach this
  day. The same press's wall calendar gives it wine and oil, as its Liturgical Calendar gives both weekday Eves of its
  own year. JK decided on 15 December 2026 that where there is a question the app follows the St. Innocent calendars.
  The day is credited to the wall calendar and no longer marked “Practice varies”. Its page was read from a photograph
  (`docs/ROCOR-VERIFICATION.md`, source `stinnocent-wall-2027`). Eleven days of 2026–2028 remain marked.
- **Still open, as before** (`docs/READINESS.md`): the sayings' translations; the calendar's saints and readings; the
  checklist on real phones; Vladyka's blessing. None of these is settled by this update.
- **Version 34 can be restored** at any time: it is kept on the branch `backup-v34`, and the deployment is one commit
  on `gh-pages` that can be reverted (`docs/BUILD-AND-DEPLOY.md`).
- **Tests:** the packaged site is now checked for completeness (every file the service worker keeps and every offline
  package), consistency and content. The installing, updating-from-version-34 and rolling-back tests can be run against
  the packaged site itself (`DR_LIVE_DIR`), and were for this deployment.

## Version 39, maintenance update of 15 December 2026 — support links for the monastery and the press (for review; not live)

A small addition, asked for by JK on 15 December 2026: beside the parish, the app now gives a clear way to support the
two publishers whose work it follows. The version number stays 39; the build number changes. The live site stays on
version 34.

- **Prayer tab → Support** (a card with the heading “Support”):
  - *Support Holy Dormition, Corrimal* — the parish's bank details, as before: on the live site, and left out of the
    review copy.
  - *Donate to Holy Trinity Monastery, Jordanville* — opens the monastery's own donation page,
    `https://jordanville.org/donate/`.
  - *Support St. Innocent Press* — opens the press's shop, `https://www.stinnocentpress.com/collections/all`. The
    press's website has no donation page, so buying its calendars and books is the way to support it.
- **Settings → About** has the same rows.
- **Independence:** under the links the app says “The monastery and the press open on their own websites. Daily
  Readings is independent of both and receives nothing from either.” Each link opens in a new tab, without a
  referrer. Nothing about a gift or purchase passes through the app.
- **Where the addresses came from:** each was read from the publisher's own website on 15 December 2026 (the
  monastery's “Donate” menu item; the press's “Shop” menu item). Neither publisher was asked; see
  `docs/PERMISSIONS.md`.
- **Tests:** three checks added (the public edition, the personal edition, the review copy). Two older checks were
  made independent of when and where the tests run; what they assert is unchanged:
  - *“saved day opens with no connection”* planted a copy “saved an hour ago”. Run between midnight and 1 am, that is
    yesterday, and the app correctly said “saved on Monday …” where the check expected “saved today at …”. The copy is
    now planted earlier the same day at any hour.
  - *“year image”* (and the wisdom image) wait for the browser to turn a canvas into a PNG, which it does in its idle
    time. Headless Chromium on some machines grants idle time only while frames are being drawn, and otherwise
    finishes at its own deadline of about seven seconds, past the check's three. The check now asks for a frame at
    each look, as a page on a screen would have; its three-second limit is unchanged.
  Both failed on 15 December 2026 for these reasons, on this update and equally on the previous day's unchanged code.
- **Also on 15 December 2026:** the update below (the fast from the printed calendar) was put on the review copy.

## Version 39, second maintenance update of 14 December 2026 — the fast follows the printed calendar for its year (for review; not live)

A content correction, made on documented evidence; no new feature. Fr Dionysios asked that the app use the Jordanville
calendar. St. Innocent Press, whose Liturgical Calendar keeps that calendar's format and is published with the
blessing of Metropolitan Nicholas, gave its blessing on 14 December 2026 for the app to show each day's fast from it,
with credit. This follows the update below and replaces its “nothing is applied yet”. The version number stays 39;
the build number changes. The live site stays on version 34.

- **The fast, 14 January 2027 to 13 January 2028** (the 2027 edition's year: 1 January – 31 December 2027, Old
  Style): each day now shows the fast printed for it in the St. Innocent Liturgical Calendar 2027. Before the change
  the app's own rules agreed with the calendar on 331 of the 365 days. The other 34 now follow the calendar; on none of
  them did one show a fast and the other none. They are listed, with what changed, in `docs/ROCOR-VERIFICATION.md`
  (rule F12): the two weekday Eves (wine and oil, not a strict fast), nine Wednesdays and Fridays of the Paschal season
  (wine and oil, not fish), four days of the fifth and sixth weeks of Lent, and nineteen other days, most of them
  saints' days.
- **The kind of strict fast** is said on those days, as the calendar gives it: “Complete fast — no food” (Clean
  Monday, Tuesday and Thursday; Great Friday), “xerophagy (dry eating)” or “food without oil”. Outside the calendar's
  year “strict fast” still does not say which.
- **Credit to the calendar:** in the day's fasting note on Today, in the day shared as text or as an image, on shared
  and printed weeks and months, in Settings → Sources, and in the notes under the Calendar and in About.
- **“To be confirmed” and “Practice varies”** are not shown on the calendar's days: its fast settles them for that
  year. Twelve days of 2026–2028 outside its year keep their marks.
- **The OCA's allowance** (from orthocal.info) is no longer set beside the fast on the calendar's days.
- **Where the calendar gives an allowance the app's rules do not,** the allowance is shown without a reason, because
  the calendar's reason is not recorded. Such a day is still listed under a week's “Feasts and exceptions”.
- **The week view** adds a line for xerophagy or food without oil.
- **Nothing outside those dates is changed.** The app's own rules are untouched and still decide every day before
  14 January 2027 and after 13 January 2028. The Eve of the Nativity on 6 January 2027 is in the 2026 edition, which
  the app does not have: it stays a strict fast marked “Practice varies”.
- **The calendar itself is not in the app or in this repository.** The app holds one letter a day for the level of
  the fast and words it itself. The press asked that the file not be copied or posted.
- **Checked against the calendar:** all 365 fasting lines were read twice by machine, by two different methods, with
  the same result; 70 days were then read by eye from the page images, the 34 changed days among them. This is a
  check of the fast only. The calendar's readings and saints have not yet been compared with the app's.
- **Tests:** a new section (18) checks that the app shows the table on every one of the 365 days, changes nothing
  outside them (2020–2035), words the kinds of fast, carries the credit and keeps the calendar's file out. The tests
  of the app's own rules now ask those rules directly, with the same expectations. Seven checks whose expected values
  fell in the calendar's year were moved to dates outside it or given the calendar's values; none was loosened.
- **Documents:** `READINESS.md`, `LIMITATIONS.md`, `CLERGY-QUESTIONS.md`, `PERMISSIONS.md`, `MAINTENANCE.md` (a yearly
  step: add the next edition's table), `ABOUT.md`, `ROCOR-ALIGNMENT.md` and `README.txt` are brought up to date;
  `ROCOR-VERIFICATION.md` and `LICENSING.md` are regenerated.

## Version 39, maintenance update of 14 December 2026 — credits and permissions (for review; not live)

No change to how the app works, and no new features. The credits and records are brought into line with the replies
received in December 2026, each of which is recorded in `docs/PERMISSIONS.md`. The version number stays 39; the build
number changes, so installed copies update themselves. The live site stays on version 34.

- **orthocal.info:** its maintainer's written confirmation of 10 December 2026 is recorded. The wording that its terms
  were “not yet confirmed” is gone.
- **Lives of the Saints:** the credit on Today now reads “Lives of the Saints by John Brady, provided through
  orthocal.info.” The link to abbamoses.com is removed from Settings → Sources and the address is no longer named,
  because it now carries a different blog that does not name the author.
- **Prayer Book (Holy Trinity Publications):** the agreement of 11 December 2026 for the Morning Prayers and the
  Prayers before Sleep is listed in Settings → Sources, with the citation it requires. **The prayers themselves are
  not added yet:** they still open on the ROCOR diocese's website, and their pages now say that permission has been
  given and that the text will be added from the printed book.
- **St. Innocent Liturgical Calendar:** St. Innocent Press's blessing of 14 December 2026 is listed in Settings →
  Sources. **Nothing is applied yet:** no fast, reading or saint has been changed on the strength of it.
- **Parish bank details:** Fr Dionysios's approval is recorded. The public build still leaves them out until launch.
- **Documents:** new `docs/PERMISSIONS.md`. `READINESS.md`, `CLERGY-QUESTIONS.md`, `LIMITATIONS.md`,
  `PRAYER-SOURCES.md`, `PRAYER-DATA-FORMAT.md`, `MAINTENANCE.md`, `ABOUT.md` and `README.txt` are brought up to date.
  `READINESS.md` and `LIMITATIONS.md` now record the comparison of the app's fast with the 2027 St. Innocent
  Liturgical Calendar, made on 14 December 2026 (14 January 2027 to 13 January 2028: 331 of 365 days agree; 34 differ
  in how strict the fast is, and are not yet corrected).
- **Tests:** the check on the Lives credit expects the new wording. Two checks are added: the credits (and that no
  link to the old address remains), and the permissions (including the Prayer Book citation, letter for letter).

## Version 39 — final refinement, accuracy and release preparation (development version, for review; not live)

Built on version 38; nothing that worked has been removed, and every setting and record saved by earlier versions is
kept. No new features beyond what the brief asked for. The live site stays on version 34 until JK approves.

### Design: quieter, more space, less to read
- **Header:** the small cross and "Daily Readings" only (no subtitle); theme and Settings buttons.
- **Today**, in order: the civil and Old Style dates → the season and feast → **the fast in one line** (its code and
  plain words; "To be confirmed" or "Practice varies" where ROCOR practice is unsettled) with its reasons, the source
  calendar's line, the countdown, the colour and the week's fasting behind a small (i) → the Epistle → the Gospel →
  Saints (the first name; the full list and Lives on request) → Wisdom of the Fathers → **More for today** (other
  readings, prayers, hymns, notes, resources), closed until opened. Language and text size sit behind one "Aa" control.
  On every screen size tested — 360×780, 390×844, the Galaxy Fold cover (344×882) and inner (690×829) screens, a tablet
  (768×1024) and a desktop (1280×800) — both reading headings are on the first screen, on the longest fast line of the
  year, without smaller text.
- **Calendar:** title and view switch in one row; the month first; the key folded under a row of codes; the fasting
  periods ahead one line each; the week planner's summary as codes and counts; a day's meal plan as one line that
  opens in place.
- **Scripture reader:** book and chapter, the language switch, and one menu (text size, bookmarks and highlights,
  distraction-free reading); the page without a frame.
- **Prayer:** four groups (Daily prayers; Holy Communion; Canons and akathists; Needs, the living and the departed),
  then External resources; Favourites and saved sayings appear only when there is something in them; one line
  explains "In the app / Online / Awaiting permission" at the foot of each page.
- **Settings:** seven closed groups — Appearance; Reading preferences; Calendar and tradition; Customise Today; Offline
  content; Personal data and backups; About, privacy and sources.
- Fewer borders and cards in light mode, none in dark; burgundy for headings and actions; gold only for small labels.

### Meals
- **Repeating or copying a plan keeps the plans already there unless "Replace them" is chosen** (was: replace).

### ROCOR accuracy
- **Open questions are marked on the day** — 14 days in 2026–2027: the weekday Eves of the Nativity and Theophany
  ("Practice varies": ROCOR parish tables differ); St Matthew and St Andrew on a Monday (2027); the Kursk Root Icon;
  polyeleos saints early in the week of the Apostles' Fast; the Annunciation in Holy Week. The allowance is unchanged;
  the reason is in the details, and shared and printed copies say so.
- **St John of Shanghai and San Francisco** is shown on the Saturday nearest 19 June OS, as ROCOR keeps him (Synod of
  Bishops, 1994; confirmed by the Synod's and three dioceses' reports for 4 July 2026). On 2 July a note gives the day.
- **St Tikhon of Moscow:** the source data's "Repose" entry on 9 October Old Style is the OCA's New Style date of his
  glorification; it is no longer listed there and is shown on its true day, 26 September OS (9 October).
- **New Martyrs:** a fixed entry the source data puts on 7 February Old Style (a New Style date) is no longer listed;
  ROCOR's Sunday nearest 25 January is shown as before.
- "(June 19 OC)"-style tags are left off names on this Old Calendar app.
- A structured registry, `data/rocor/registry.json`: every rule and correction with its sources and a status
  (verified, supported, secondary, computed, inherited, corrected, open), the open questions and the days they touch,
  what has and has not been verified, and the datasets considered. `docs/ROCOR-VERIFICATION.md` is the report.
- Corrected an earlier claim: the St George (Carlton) pages read in version 39 do not say fish is allowed on Tuesdays
  and Thursdays in the Apostles' Fast; the claim made in version 36 is withdrawn.

### Sources and licences
- `data/sources.json` now gives every source a category, a review status and what may be redistributed where; new
  entries for the app's icons and images (own work), the CC BY-SA Prologue from Ochrid (candidate), OCFT (nothing
  released yet) and the ROCOR reports used as evidence. Settings lists only the sources the app uses or links to;
  `docs/LICENSING.md` is the full register.

### Wisdom of the Fathers
- Every saying states its licence and translation (where known). Six new sayings from public-domain translations (the
  Life of Antony; St Cyril of Jerusalem), each checked word for word against two copies. Condensed ("adapted") sayings
  are now shown **without quotation marks**, as "Adapted from …". Unconfirmed sayings stay out of the rotation.

### Privacy, security and reliability
- **No third parties:** the fallback through the public proxy allorigins.win is removed; the app now contacts only
  itself and orthocal.info.
- **Content-Security-Policy:** only the page's own script may run (named by its hash, computed by the build), and the
  page may connect only to itself and orthocal.info. The review copy gets its own policy.
- Remote calendar data is shown as text, never markup (tested with hostile data).
- A change the browser refuses to save (storage full or blocked) is reported instead of being lost silently.
- The offline notice no longer says the fast is missing when the app works it out itself.
- **Editions:** `tools/build.py` makes the public edition by default (no parish bank details) and a personal edition
  with `--edition personal --out DIR`.

### About
- The positioning statement, the tagline "Scripture. Fasting. Tradition.", independence from any official body, the
  known limitations, how to report an inaccuracy, and the privacy policy, in Settings → About.
- The installed app is named "Daily Readings".

### Tests and build
- 415 automated checks, all passing (Chromium, viewport emulation — not physical devices), including the new version 39 section:
  open questions, ROCOR saints, Sydney daylight saving and the new year, six screen sizes, contrast in light and dark,
  the reader, the manifest, hostile data, the Content-Security-Policy, third parties, a refused write.
- `npm test`, `npm run build`, `npm run check`; a GitHub Actions workflow that builds and tests (it does not deploy).


## Version 38 — the core experience and the fasting planner (development version, for review; not live)

Built on version 37. Everything in version 37 is kept, including the prayer book, which is not expanded in this
version. No fasting rule, reading or commemoration has been changed: the fast is still worked out by the one ROCOR
engine (`fastRule` in `src/js/20-engines.js`); version 38 changes how it is shown, and nothing else uses its own
calculation.

### Today
- **New order:** the civil and Old Style dates → the season and the feast → the fast → the Epistle → the Gospel →
  other readings (closed until tapped) → Saints of the Day → Wisdom of the Fathers → prayers, hymns and resources.
- **A compact date card** (about 410 px tall on a phone, was 538). With the reading tools in one row, the headings of
  the Epistle and the Gospel are on the first screen of a 390×844 phone (Gospel heading ends at 691, tab bar at 781)
  and of the Galaxy Fold cover screen, 344×882 (759; tab bar 819), on the longest fasting line of the year.
- **Morning and Evening Prayers, the prayer shortcuts, the troparia and "More for this day"** now come after the
  day's own content, under "Prayers and resources".
- **Customise Today**, grouped: the other readings, saints, Wisdom and the next-feast countdown can each be turned
  off; prayers and resources can also be turned off **and moved up or down**; "Prayers above the readings" puts the
  prayers back at the top for those who prefer it; "Open the Epistle and Gospel automatically" shows their text as
  soon as a day opens. Choices made in earlier versions are kept; nothing new is written until a choice is changed.
- Language, text size and Open all are kept, in one row above the readings.

### The fast in plain words
- Each day's fast is given as one of: **Strict fast — no meat, dairy, eggs, fish, wine or oil** · **Wine permitted,
  without oil** · **Wine and oil permitted** · **Caviar, wine and oil permitted** · **Fish, wine and oil permitted** ·
  **Cheesefare — no meat; dairy, eggs and fish permitted** · **No fast**, or **Fast-free** in the fast-free weeks.
- Beneath it, what is not permitted and **why the allowance applies**, from the engine's own reason: "for St
  Nicholas the Wonderworker", "for the Kazan Icon of the Mother of God (ROCOR: kept with a vigil)", "eased at the
  weekend", "eased on Tuesdays and Thursdays", "Great Saturday", "kept as a fast day".
- Each level has one colour and a short code (S, W, WO, C, F, D), the same on Today, in the month and week, in the
  day panel, in the legend, and in shared and printed copies, so nothing depends on colour alone.
- A discreet note on Today: "The Church’s general rule (Typikon, as kept in ROCOR). For your own rule, follow your
  spiritual father." Shared and printed copies carry the same distinction. No calorie targets, fasting hours,
  weight advice or scores.

### Calendar: the week planner and the month
- **Week:** Monday to Sunday, each day with its civil and Old Style dates, the fast in words, the code, a great
  feast, the reason for an allowance, your fasting note and your meal plan (which can be hidden). Above it, a
  summary: how many days of each kind, and the week's feasts and exceptions.
- **Month:** the colour and code of every day, a full legend, a cross for great feasts, today marked, a meal-plan
  mark; below it, **the fasting periods ahead** with their first and last days ("Nativity Fast — Sat 28 Nov 2026 –
  Wed 6 Jan 2027 · 40 days · Now · day 19 of 40"), including the single fast days.
- The day panel gives the fast in words with its reason, and the meal plan.
- From Today's fasting box, "This week ›" opens the week planner.

### Meal plans (in the Calendar; no new tab)
- Breakfast, lunch, dinner and a note for today or any day ahead; closed until opened. A past day keeps its plan to
  look at, copy or clear, but not to edit. The record of a fast already kept ("My fasting note") stays separate.
- **Copy to another day** or **Repeat on other days**: a small calendar shows each day's rule (colour and code), the
  chosen days are listed with their rule in words, and a day with a stricter rule than the plan's own day is
  pointed out. Where a chosen day already has a plan, the reader chooses to replace it or leave it.
- Clear (asks a second time). The week view shows the week's meals.
- The app **never says whether a meal keeps the fast**: it shows the day's general rule beside the plan and says
  that it does not check what is planned. No recipes, AI suggestions or nutrition tracking. Plans stay on the device.

### Share and print a week or a month
- As an image, as text, or printed (a plain black-and-white table with the codes and a key). Each copy names the
  calendar (ROCOR · Traditional Julian (Old) Calendar), gives civil and Old Style dates and each day's rule, and
  says it is the Church's general rule, not a personal one. **Meal plans are left out unless chosen** for that copy.

### Backup and restore
- Meal plans are in the backup (new `meals` field, format version 1 — files from versions 35–37 restore as before),
  with the three new Today settings. Merge keeps this device's plan for a day; Replace and Undo cover them. See
  docs/BACKUP-FORMAT.md.

### Fixes
- **The occasional failure of the download test in version 37** was a real, small fault in the app, not only a test
  timing issue: when a package was tapped, its row changed only after a repaint that first reads the offline store,
  so for a moment it still said "Not saved" and its button could be tapped again. The row now changes at the tap.
  The downloads themselves were never affected. A new test taps two packages and reads both rows in the same step.
  No timeout was changed. The muddled wording "Waiting for the download before it to finish" is corrected.

## Version 37 — the prayer book, Phase 2A (development version, for review; not live)

Built on version 36. Everything in version 36 is kept: the ROCOR calendar alignment, fasting, colours, design,
offline reading, settings and personal data. The calendar data still comes from orthocal.info, whose Slavic data
follows the OCA's calendar; the outstanding differences remain documented (docs/ROCOR-ALIGNMENT.md).

### The prayer book (Prayer tab)
- The Prayer tab is now a **prayer book**: Daily Prayers · Holy Communion · Compline · Canons · Akathists · Prayers
  for Various Needs · Prayers for the Living and the Departed · Favourites · Saved Wisdom of the Fathers · External
  Orthodox Resources. It also has search, the prayers for this time of day, "Continue" (the last prayer read, at
  its place), favourites and recently opened, and marks what is saved on the device.
- **Only texts whose source and right to copy are established are in the app.** In this version: **Psalm 50**
  (Brenton's Septuagint, 1851, public domain; checked against other digital copies) and **the Jesus Prayer** (one
  sentence; wording to confirm for ROCOR). Nothing has been written, paraphrased or translated by the app or by AI.
- The **complete Morning and Evening Prayers, the Order of Preparation for Holy Communion, the Canons for Holy
  Communion, the Prayers of Thanksgiving, akathists and the Prayer of St Ephrem** open on the website of the
  **ROCOR Diocese of Great Britain and Western Europe**, which says its text follows ROCOR practice as in the
  Jordanville Prayer Book; **Small Compline** and the **Paschal Hours** open from a ROCOR parish (St Nicholas,
  McKinney, Texas). Each page in the app says why the text is not yet included (its publisher's permission is
  needed), shows the source's section headings, and opens the parts that are in the app (Psalm 50; your names).
- **Holy Communion** keeps apart what comes before (the Order of Preparation), a fuller preparation that is not
  required (the three Canons and an akathist — in the diocese's words, "not an obligation set upon faithful in the
  parishes", for those "with their spiritual father’s approval") and what comes after (Thanksgiving).
- The pastoral note on every page: "Personal prayer rules should be undertaken with the guidance and blessing of
  one's spiritual father."

### The prayer reader
- A quiet full-screen reader: serif type; text size, line spacing, margins and a light or dark page of its own;
  headings, rubrics, refrains and hymn labels in burgundy and gold, rubrics in italic so they are never mistaken for
  the words of prayer; contents; previous and next section; the place remembered; favourites; a tap hides the
  controls; full screen where the browser allows; "keep the screen on" where the browser allows. Nothing scrolls by
  itself. "About this text" gives the edition, source, licence and what was checked.

### Commemoration lists
- Private lists of the living and the departed: add, edit (with an optional note), reorder, remove (after asking),
  and "Read the names" in large type. Shown in the Morning Prayers at "For the Living" and "For the Departed". The
  names stay on the phone: the app never sends them anywhere. They leave the phone only in a backup file, and the
  app says so before it is saved. The page explains that these lists are not the commemoration at the Liturgy.

### Today
- Morning and Evening Prayers open the prayer book. Seasonal notes from ROCOR sources: in **Bright Week**, the
  custom of reading the Paschal Hours in their place; on **weekdays of Great Lent**, the Prayer of St Ephrem. The app
  notes these; it never replaces one prayer with another by itself.
- Optional **shortcuts** on Today (Customise Today): Small Compline, the Order of Preparation, the Thanksgiving. No
  counts, streaks, scores or badges.

### Offline, backup and the review copy
- The prayer book's contents are part of the app and always open offline. Its texts are an offline package
  ("Prayer book — English") with size, progress, retry and versions; **each file must match its SHA-256 checksum**
  before it is saved or shown. Text files are named by their checksum, so a corrected text never mixes with an old
  copy. The version 35 download fixes are kept.
- Backups now also hold favourite prayers, places in prayers, reader settings, shortcuts and the commemoration
  lists (new fields in the same file format; backups from versions 35 and 36 restore as before). Merge, Replace and
  Undo cover them.
- **The review copy keeps its own saved data.** Every key it stores starts "dr-preview:"; it starts with a copy of
  the live app's settings and records, then the two never touch each other's data.

### Content architecture
- Prayers are data, not code: `data/prayers/library.json` and `data/prayers/texts/`, checked by the build
  (`tools/prayers/catalogue.py`) — a text without a source, licence, review note or with markup is refused. See
  docs/PRAYER-DATA-FORMAT.md and docs/PRAYER-SOURCES.md (the source and licensing registry, the completeness
  checklist and the steps to obtain permission). Nine prayer sources added to the registry in Settings.

### Tests
- The full version 36 suite, updated where the Prayer tab changed, plus a new section 15 for the prayer book.

## Version 36 — ROCOR alignment (development version, for review; not live)

Built on version 35. Everything in version 35 is kept. The changes follow the ROCOR liturgical alignment brief; every
choice and its source is in the ROCOR discrepancy report.

### Fasting — the ROCOR rule, worked out on the device
- A new fasting engine follows the **Typikon (chapters 32–33) as kept in ROCOR**, with seven levels: strict (no wine
  or oil), wine without oil, wine and oil, wine/oil/caviar, fish, meat excluded, no fast.
- **Today now shows the ROCOR rule** — also with no connection. orthocal.info's own line (its Slavic data follows the
  OCA's calendar) is shown beneath, labelled, only on days where it differs.
- Corrections to version 35's rule: the Apostles' and Nativity Fasts follow the Typikon (Monday, Wednesday, Friday
  without wine or oil; Tuesday and Thursday wine and oil; fish at weekends; no fish from 20 December, Old Style);
  Lazarus Saturday caviar; Great Thursday wine and oil; Great Saturday wine without oil; the Beheading and the
  Exaltation wine and oil; the Forty Martyrs and the Thursday of the Great Canon wine and oil; great and vigil feasts
  on a Wednesday or Friday fish; polyeleos saints on a Wednesday or Friday wine and oil; Theophany on a Wednesday or
  Friday fast-free.
- ROCOR practice where orthocal.info differs: fish on Wednesdays and Fridays of the Paschal season; the ranked days of
  the Nativity Fast (St Catherine, the Leavetaking of the Entry, St Barbara, St Sabbas, the Conception, St Spyridon,
  the Prophet Daniel); the Kazan Icon and the Kursk Root Icon (vigil, fish); the Leavetaking of Theophany (fish); the
  Wednesday and Friday of the fifth week of Lent stay strict (orthocal.info's allowance there is the OCA's); OCA-only
  allowances (St Raphael of Brooklyn, St Innocent, St Tikhon on 7 April, St Alexis Toth, St Jacob Netsvetov and
  others) are not used.
- Checked: all 730 days of 2026–2027 against orthocal.info (673 the same; the 57 differences are each the ROCOR
  rules above), the 62 orthocal.info pages read on 28 Nov 2026, the ROCOR parish Nativity Fast table (40 of 40
  days, one documented exception), and the Holy Trinity calendar shown by Jordanville.

### Liturgical colours — the ROCOR Liturgical Handbook
- Gold for ordinary days; red for the Nativity, Apostles' and Dormition Fasts, martyrs, the Cross, the Forerunner and
  the Archangels; black on Lenten weekdays, purple at Lenten weekends; white for Pascha to its leavetaking, the
  Nativity, Theophany, the Transfiguration and the Ascension; blue for the Theotokos; green for Lazarus Saturday,
  Palm Sunday, Pentecost and venerable saints. Every day now names its colour.

### Feasts, saints and readings
- ROCOR feasts the data lacks: the **Kazan Icon** (22 Oct OS) and the **Kursk Root Icon** (27 Nov OS), and the
  **Synaxis of the New Martyrs and Confessors** (the Sunday closest to 25 Jan OS; orthocal.info misses it in years
  of an early Pascha, such as 2026). A missing ROCOR feast heads the day when the data has only the weekday's name.
- The **Kazan Icon's** Epistle and Gospel (and **St John of Kronstadt's**, 19 Oct OS) from the ROCOR diocesan
  calendar, in the bundled King James text; on a weekday the feast's readings come first and the weekday's are
  listed under Other readings, labelled.
- The OCA's Sunday "Synaxis of the Holy Unmercenaries" is not used as the headline; its readings are listed under
  Other readings, labelled. A note on Today says what was adjusted and why.
- Memorials of the repose of revered people who are not saints (e.g. Archimandrite Lazarus Moore) are not listed
  among the saints; a line says so.
- Memorial Saturdays named in the season line: the 2nd, 3rd and 4th Saturdays of Lent, Demetrius Saturday,
  Radonitsa (with Meatfare and Trinity Saturdays as before).

### Names and settings
- Settings → **Tradition and calendar**: "Liturgical tradition: ROCOR" and "Church calendar: Traditional Julian
  (Old Calendar)", with a plain note on what comes from where.
- The link that version 35 called "Jordanville Calendar (ROCOR)" is the Holy Trinity calendar (a Moscow
  Patriarchate parish in Baltimore) that Jordanville's website displays; it is now named for what it is.
- New in the Prayer tab: the **ROCOR diocesan calendar** (Australia and New Zealand).
- About & sources: ROCOR named as the tradition, the pastoral note on fasting kept, and the registry extended
  (Jordanville's daily calendar, the ANZ diocesan calendar, the ROCOR Liturgical Handbook, the Typikon, the St George
  parish table, the Jordanville Prayer Book's permission terms).
- The day always follows the phone's own date (checked for Sydney before dawn and near midnight).

### Tests
- 261 automated checks, including a new section 14 for ROCOR alignment.

## Version 35 — Phase 1 (development version, for review; not live)

Built on version 34 (live). Nothing that version 34 offers was removed, except the New King James Version,
which is paused for licensing reasons (below).

### Today
- **Order as briefed:** the day and season first; then Morning Prayers, the Epistle and Gospel, the day's other
  readings, Saints of the Day (with the Lives inside), troparia and kontakia, Evening Prayers; then the Wisdom of
  the Fathers; then the extras the reader chooses.
- **Liturgical season in the day card**, worked out from the Paschalion and the Old Style date: for example
  "Nativity Fast — Day 1 of 40", "Great Lent — Day 17 of 40 · 3rd week of Great Lent", "Christmastide", "Bright
  Week", "Apostles' Fast — Day 24 of 34", "26th week after Pentecost". Information only — no scores or streaks.
- The Liturgy **Epistle and Gospel stand first**; Matins Gospel, Vespers and other readings are folded under
  "Other readings today".
- **Morning and Evening Prayers and the troparia of the day** open directly from Today.
- **Customise Today** (Today and Settings): switch off prayers, other readings, saints, hymns, Wisdom, the
  feast countdown, service notes or "More for this day". The date, season, fast, Epistle and Gospel always stay.
- With no connection and nothing saved, Today says so plainly and shows only what can be worked out exactly
  (dates, tone, season). The day's fast, readings and saints are no longer filled in from the general rule.
- An app left open (or resumed) after midnight moves on to the new day.

### Wisdom of the Fathers
- `fathers.json` format 2: every saying has an id, a status, and — where identified — its work and place.
  66 sourced, 13 adapted (marked "adapted"), 36 awaiting review.
- Sayings awaiting review (unlocated, anonymous, or by writers who are not saints of the Church) are left out of
  the daily rotation. Settings → "Sayings awaiting review" adds them back, marked "Source awaiting review".
- Save a saying with ♡; saved sayings are listed in the Prayer tab (copy, share, remove).

### Offline reading (Settings)
- New: save **the coming 30 days** (readings, saints, fasting), the **New Testament in English (KJV)**, the
  **Greek Byzantine Textform** or the **Greek Patriarchal Text** — each with its size, progress, Retry, Update and
  Remove. Once saved, the 30 days are kept topped up whenever the app is online.
- **Download fix:** version 34 ran four download chains and reported the result as soon as the first chain ran
  out of work, while others were still downloading, and never checked the files. Version 35 waits for every
  file, checks each one is complete and readable before storing it, checks the whole package afterwards, and
  only then marks it saved. A failed or cut-off file is reported ("Saved 25 of 27 books — Retry").
- Storage used is shown; after a successful save the app asks the browser to protect saved texts from clean-up.

### Reliability
- Service worker: cache name carries the version and a build hash (automatic, from `tools/build.py`); new
  versions install completely before replacing the old; only this app's own old caches are removed; package
  list and source registry are kept offline; a friendly page if the app is opened offline for the very first time.
- A damaged file in the offline store is noticed, removed, fetched again and stored only once it reads correctly.
- Saved copies are labelled: "You're offline. Showing the copy of Saturday 28 November 2026 saved today at
  9:14 am." An "Offline" mark appears in the header; when the connection returns the day reloads.
- Requests that hear nothing for 15 seconds are given up (no endless spinner).
- Housekeeping: saved days older than two weeks are cleared (version 34 never cleared any). Personal records are
  never touched.

### Backup and restore (Settings)
- Save a backup file (download, or share on phones that allow it); restore by **merging** or **replacing**
  (with confirmation); **Undo** the last restore. Every entry is checked; anything unrecognised is left out and
  counted. Format documented in `docs/BACKUP-FORMAT.md`. No analytics; nothing is sent anywhere.

### Calendar
- A private written note can be added to a fast day, beside Kept / In part.

### Licensing and sources
- **New King James Version paused.** It was fetched from an unofficial source and its publisher's permission is
  needed. Everyone now reads the King James Version; no request is made to the NKJV source; NKJV copies saved by
  version 34 are cleared from the device. The code stays behind a switch (`NKJV_ENABLED`) for use if permission
  is granted in writing.
- **Content source registry** (`data/sources.json`), shown in Settings → About & sources: title, author,
  edition, translator, publisher, address, licence, attribution, tradition, date checked, review status.
- ΛΟΓΟΣ (Logos): an optional link in Settings appears only once `LOGOS_URL` is set — no placeholder.

### Code
- The single page is now built from modules (`src/css`, `src/html`, `src/js`, `src/sw.template.js`,
  `src/manifest.json`) by `tools/build.py`; still one static page on GitHub Pages, no frameworks, no server.
- Tests: `node test.js` — 232 automated checks (version 34 had 171).

## Version 34 — live since 28 November 2026
Redesign: five tabs (Today, Calendar, Scripture, Prayer, Settings), new palette and typography, New Testament
reader in English and Greek, fasting calendar with month, week and year views, private fasting notes.

## Version 33
Previous live version (kept on the `backup-v33` branch).
