# Known limitations (version 39)

Stated plainly, so that nobody relies on the app for more than it can give.

## Content

- **Readings and saints are inherited.** They come live from orthocal.info, whose Slavic data follows the OCA's
  calendar. ROCOR differences found so far are corrected and marked; others may remain. No ROCOR lectionary that may
  legally be bundled has been found.
- **2027 is not independently verified.** Great Lent, Holy Week and the Apostles' and Dormition Fasts of 2027 have been
  tested against the app's own rules only; no ROCOR calendar for 2027 was available. The Nativity Fast of 2026 was
  checked day by day against a ROCOR parish's table (39 of 40 days agree; the difference is an open question).
  The fast has since been compared with a printed ROCOR calendar, the 2027 St. Innocent Liturgical Calendar
  (14 January 2027 to 13 January 2028): the app agrees on 331 of 365 days and differs on 34, always in how strict the
  fast is, never in whether there is one. Those days are not yet corrected, and the readings and saints have not yet
  been compared (see `READINESS.md`, item 5).
- **Open questions** (15, listed in `CLERGY-QUESTIONS.md`) are unresolved; 14 days in 2026–2027 are marked on the day.
- **Strict fast** does not distinguish dry eating (xerophagy) from cooked food without oil.
- **Liturgical colours** follow the ROCOR handbook of the Diocese of Great Britain and Western Europe; the ANZ diocese
  has published no colour guide.
- **Lives of the Saints** follow the Greek Horologion; a saint's day can differ by a day or two from the Slavic
  calendar.
- **Sayings:** most English renderings come from modern translations whose editions and permissions are not yet
  identified; only 6 of 121 sayings are checked word for word against public-domain copies. 36 await a source and stay
  out of the rotation unless turned on.
- **Prayer book:** two texts are in the app (Psalm 50; the Jesus Prayer, whose ROCOR wording is to be confirmed). The
  complete Morning and Evening Prayers and most other prayers open on ROCOR diocesan or parish websites. Holy Trinity
  Publications gave permission on 11 December 2026 for the Morning Prayers and Prayers before Sleep of the Jordanville
  Prayer Book, but the text has not yet been copied from the printed book and checked, so they are not in the app
  yet. The other Jordanville texts still need permission.
- **Scripture:** English is the King James Version only (the NKJV is paused until its publisher grants permission).
  The Patriarchal Text is the public-domain transcription, which is unaccented and in lower case; no freely licensed
  accented (polytonic) transcription of the 1904/1912 edition was found, and accents will not be added by software.
  The Old Testament (Septuagint) is not included beyond Psalm 50.
- **Revised Julian (New) Calendar** is not offered: it needs its own verified tables.

## Technical

- **Tests are automated, in Chromium, with emulated screen sizes.** No physical device, Safari or Samsung Internet test
  has been run by the developer (`DEVICE-TESTING-CHECKLIST.md`).
- **Data lives on the device only.** Losing or resetting the phone loses notes, plans and lists unless a backup was
  saved. On iPhone, Safari may clear data for a site not opened for weeks; installing the app to the home screen
  avoids this.
- **orthocal.info is a single point of failure** for days not saved on the device. When it cannot be reached, the app
  shows saved days and says plainly what is missing; the fast and the season are still worked out.
- **Performance** was measured with an emulated slower processor (4× CPU slowdown), not on a low-end phone.
- **Accessibility** was checked by automated contrast and size tests, not with a screen-reader user.
