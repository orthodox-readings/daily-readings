# Maintaining Daily Readings (version 39)

The app is meant to need little upkeep: Pascha, the fasts, the tones and the seasons are worked out for every year,
and the day's readings and saints arrive from orthocal.info. What does need care is listed here. Every change goes
through the same steps: edit → `npm run build` → `npm test` → review → deploy (`BUILD-AND-DEPLOY.md`).

## Once a year: check the coming year against a ROCOR calendar

Before each civil year (or each Church year, 1/14 September):

1. Obtain the ANZ diocesan calendar (or the Jordanville calendar, or the St. Innocent Liturgical Calendar, which
   follows its format) for the year. For the fast, see the next section.
2. Compare, at least: Pascha and the movable feasts; the first and last days of each fast; every Wednesday and Friday
   of the Paschal season; the Eves of the Nativity and Theophany; Cheesefare week; the fast-free weeks; the memorial
   Saturdays; the New Martyrs' Sunday; St John of Shanghai's Saturday; the ROCOR feasts the source data lacks (Kazan
   Icon, Kursk Root Icon); and a sample of ordinary days' readings.
3. Record what was checked in `data/rocor/registry.json` (`verification`), with the source in `sources`, then run
   `python3 tools/registry_docs.py`.
4. Any difference: see the next section.

## Once a year: the fast and the saints from the printed calendar

The app's own fasting rules are not the last word. Where the St. Innocent Liturgical Calendar's fast for a day is
recorded, that is what the app shows (`src/js/21-fast-calendar.js`; rule F12 in `data/rocor/registry.json`), and
where its main commemorations are recorded, they are the day's saints (`src/js/22-saints-calendar.js`; rule S1). The
2027 edition is recorded: 14 January 2027 to 13 January 2028. **After 13 January 2028 the app falls back to its own
rules and to the saints of the day's data until the next edition is added**, so do this each year, about December:

1. Buy the next year's St. Innocent Liturgical Calendar (stinnocentpress.com; the PDF edition can be read by
   machine). Keep the file privately. **It must never be added to this repository, shared or posted**, and neither
   may any transcription of its pages or service instructions: the press's blessing covers each day's fast, the
   Scripture references and the names of the main saints, in the app's own layout, with credit (`PERMISSIONS.md`).
2. Read the fasting line of every day (each day's heading is followed by one: “No fast”, “Fast: Wine and oil
   allowed”, and so on). Read it twice by different means, and read by eye every day on which the app's own rules
   differ, and the days of the first week of Lent and of Holy Week.
3. Add a table to `CAL_FAST` in `src/js/21-fast-calendar.js`: the first civil date and one letter a day
   (N no fast · F fish · O wine and oil · K caviar · W wine without oil · M Cheesefare · X xerophagy · U food
   without oil · C complete fast). Keep the earlier tables, so that past days do not change.
4. Record it in `data/rocor/registry.json` (a source, a rule like F12 with the days that differ from the app's own
   rules, the `verification` entry, the `days` of the open questions) and in `data/sources.json`; run
   `python3 tools/registry_docs.py`.
5. Extend section 18 of `test.js` for the new table (its checksum, its counts, the days that differ) and section 17's
   list of marked days. Then build and test as usual.
6. The saints. Read each day's heading and its paragraph of commemorations **with their type styles** (the rank signs,
   bold and italic type and the bracketed readings are how the calendar marks its main commemorations). Choose by the
   rules of S1 — the feast period, the first saint listed, every marked entry; the heading as the line under the date
   — and write down every hand decision with its reason, as S1 does. Add a table to `CAL_SAINTS` in
   `src/js/22-saints-calendar.js`, keeping the earlier ones. Check every heading and name against a second reading
   made by a different program, and read by eye every day with a hand decision and a good sample of the rest. Only
   the day's name and the names of the main commemorations may go into the app: never the full list, the readings in
   brackets, or any service instruction. Extend section 19 of `test.js` (the checksum, the counts, the sample days).
7. Compare the tone printed in each heading with the app's (rule T1), and the Epistle and Gospel references with the
   day's data (rule R1), and record both results.

## Correcting a fasting rule

The app's own rules are `fastRuleOwn()` in `src/js/20-engines.js`. `fastRule()` is what every screen asks: it gives
the printed calendar's fast where one is recorded and `fastRuleOwn()` everywhere else. Everything else describes its
result (`fastInfo()`), so a correction reaches Today, the Calendar, the week, the day panel, shared text and print.

1. Find a written ROCOR source (diocesan calendar, Synod or diocesan report, ROCOR parish typikon) and add it to
   `data/rocor/registry.json`. Do not change a rule without one, and do not resolve two sources that disagree by
   choosing one: record a question instead (below).
2. Change the rule (the tables `CLAIM`, `POLY`, `LENT_CLAIM`, `NAT_RANK` hold the saints' allowances by Old Style
   date) and add a rule entry to the registry with its status.
3. Add or adjust a test in `test.js` section 14 or 17 that names the date and the source.

## Recording an open question

When sources disagree, or none can be found: add the question to `questions` in `data/rocor/registry.json` with the
days it touches, and, if it touches particular days, a matching case in `fastOpenQuestion()` (`OPEN_Q` holds the
wording shown to the reader). The day then shows “To be confirmed” or “Practice varies”. The test in section 17
checks that the registry and the app list the same days.

## A commemoration the source data lacks, or gets wrong

- Missing: add it to `SUPPLEMENT` in `src/js/40-day-links.js` (Old Style month and day, the name, a keyword that the
  source data would contain if it gained it, and `src: "rocor"` or `"parish"`).
- On the wrong day: add it to `MISDATED` (the Old Style day where it wrongly appears, a pattern for the entry, and the
  true day if it has one).
- A movable rule (like St John of Shanghai's Saturday): a small function beside `stJohnSaturday()`.
- Always add the evidence to the registry and a test.

## The sayings (Wisdom of the Fathers)

Sayings are in `fathers.json`. Each needs: the exact words, the saint, the work and the place in it, the translation
and its licence, and a status:

- `sourced` — the work and place are identified. If you copy a saying from a public-domain translation, give
  `translation`, `licence: "Public domain"` and `verified` with the two copies you compared it against word for word
  and the date. Keep the translation's own spelling and punctuation; mark omissions with “…”.
- `adapted` — the work is identified but the words are condensed. Shown without quotation marks, as “Adapted from …”.
- `review` — the source is not found. Left out of the daily rotation unless the reader turns such sayings on.

Never take a saying from a quotation website alone, and never attribute an anonymous saying to a saint. The rotation
is by the day of the year, so adding sayings changes which one appears on a given day.

## Prayers

The prayer book's catalogue and texts are in `data/prayers/` (see `PRAYER-DATA-FORMAT.md` and `PRAYER-SOURCES.md`).
A text is added only with its source, licence and a word-for-word check; the build refuses a text without a licence
or with markup. Copyrighted texts (for example the Jordanville Prayer Book) are linked, not copied, until permission
is given in writing.

Every permission and blessing received is recorded in `PERMISSIONS.md`, with its date and conditions. Keep to each
one's conditions: for example, Holy Trinity Publications requires its citation after both sections of its Prayer
Book, and St. Innocent Press's blessing does not cover reproducing its calendar's pages or service instructions.
A permitted text is still added only from the printed book or the publisher's own file, never from memory, and is
compared with it word for word.

## Sources and licences

Every source the app uses or links to is in `data/sources.json` (category, licence, attribution, review status, what
may be redistributed where, date checked). After a change, run `python3 tools/registry_docs.py` to refresh
`docs/LICENSING.md`.

## Releasing

Raise `VERSION` in `tools/build.py`, add a changelog entry, build, test, and follow `BUILD-AND-DEPLOY.md`.
