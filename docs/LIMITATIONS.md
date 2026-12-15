# Known limitations (version 39)

Stated plainly, so that nobody relies on the app for more than it can give.

## Content

- **Readings are inherited; so are the saints outside the printed calendar's year.** They come live from
  orthocal.info, whose Slavic data follows the OCA's calendar. ROCOR differences found so far are corrected and
  marked; others may remain. No ROCOR lectionary that may legally be bundled has been found.
- **The saints follow a printed ROCOR calendar for one year only, and only its main ones are shown.** From
  14 January 2027 to 13 January 2028 the line under the date and Saints of the Day give the St. Innocent Liturgical
  Calendar's name for the day and its main commemorations, in its own wording (`ROCOR-VERIFICATION.md`, rule S1).
  The calendar lists about a dozen commemorations a day; the press's blessing covers the main ones, so the app shows
  about two a day (693 in the year), chosen by the calendar's own marking: the feast period, the first saint listed,
  and those it gives a rank sign, bold type or their own readings. A saint the calendar lists without any mark is not
  shown, however well loved. The link under the list still opens a complete list for the day. The Lives of the Saints
  beneath it still come from the day's data and may speak of a saint the calendar's main list does not name.
- **The fast is checked against a printed ROCOR calendar for one year only.** From 14 January 2027 to 13 January
  2028 the app shows the fast printed for each day in the St. Innocent Liturgical Calendar 2027, with the press's
  blessing. Before that the app's own rules had agreed with it on 331 of the 365 days; the 34 that differed, always in
  how strict the fast is, now follow the calendar (`ROCOR-VERIFICATION.md`, rule F12). **Outside that year the fast is
  the app's own working-out of the Typikon and is not checked against a printed calendar:** that covers every day up
  to 13 January 2027, including the rest of the 2026 Nativity Fast, and every day from 14 January 2028 until the 2028
  edition's table is added. (One day before the calendar's year does follow a printed calendar: the Eve of the
  Nativity, 6 January 2027, shows wine and oil as the press's wall calendar gives it, read from a photograph of its
  January page.) The calendar shows that the app's own rules differ from it in a few
  patterns (the weekday Eves, Wednesdays and Fridays of the Paschal season, some saints' days), so the same kinds of
  difference are to be expected outside its year. The Nativity Fast of 2026 was checked day by day against a ROCOR
  parish's table (39 of 40 days agree; the difference is an open question).
- **The Epistle and Gospel differ from the St. Innocent Liturgical Calendar on some days of its year.** They were
  compared on 15 December 2026 (`ROCOR-VERIFICATION.md`, rule R1): the same on 208 of the calendar's 365 days; an
  extra reading on one side, usually a saint's, on 103; different on 54, and on 35 of those wholly different — among
  them every day from 21 January to 7 February 2027, when the calendar is a week ahead in the cycle of readings and
  reads the Sunday of the Canaanite Woman on 7 February. **Nothing has been changed:** the readings still come from
  orthocal.info. Whether the app should take its Epistle and Gospel references from the calendar, which the press's
  blessing allows, is for JK and Fr Dionysios to decide (`CLERGY-QUESTIONS.md`, question 16).
- **The tone of the week** agrees with the calendar on every day of its year, after one correction on 15 December
  2026: no tone is shown on Lazarus Saturday or from Pentecost Sunday to the Saturday after it (rule T1).
- **Where the calendar gives an allowance the app's rules do not**, the app shows the allowance without a reason,
  because the calendar's reason is not recorded.
- **Open questions** (15, listed in `CLERGY-QUESTIONS.md`) are unresolved outside the calendar's year; 12 days in
  2026–2028 are marked on the day, none of them between 14 January 2027 and 13 January 2028.
- **Strict fast:** the app tells dry eating (xerophagy), food without oil and a complete fast apart only on days taken
  from the St. Innocent Liturgical Calendar. On other days “strict fast” does not say which.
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
