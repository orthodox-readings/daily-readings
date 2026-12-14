# Maintaining Daily Readings (version 39)

The app is meant to need little upkeep: Pascha, the fasts, the tones and the seasons are worked out for every year,
and the day's readings and saints arrive from orthocal.info. What does need care is listed here. Every change goes
through the same steps: edit → `npm run build` → `npm test` → review → deploy (`BUILD-AND-DEPLOY.md`).

## Once a year: check the coming year against a ROCOR calendar

Before each civil year (or each Church year, 1/14 September):

1. Obtain the ANZ diocesan calendar (or the Jordanville calendar) for the year.
2. Compare, at least: Pascha and the movable feasts; the first and last days of each fast; every Wednesday and Friday
   of the Paschal season; the Eves of the Nativity and Theophany; Cheesefare week; the fast-free weeks; the memorial
   Saturdays; the New Martyrs' Sunday; St John of Shanghai's Saturday; the ROCOR feasts the source data lacks (Kazan
   Icon, Kursk Root Icon); and a sample of ordinary days' readings.
3. Record what was checked in `data/rocor/registry.json` (`verification`), with the source in `sources`, then run
   `python3 tools/registry_docs.py`.
4. Any difference: see the next section.

## Correcting a fasting rule

The only fasting engine is `fastRule()` in `src/js/20-engines.js`; everything else describes its result
(`fastInfo()`), so a correction there reaches Today, the Calendar, the week, the day panel, shared text and print.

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
