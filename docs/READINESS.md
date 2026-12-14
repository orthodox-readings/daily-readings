# Readiness assessment (version 39)

An honest view of what each kind of release would need. “Blocking” items must be settled first; the others should be.

_Updated 14 December 2026, after the permissions and blessings recorded in `PERMISSIONS.md`. Nothing here is live:
the public site stays on version 34 until JK approves the update and Vladyka's blessing has been asked._

| Release | Verdict | Why |
|---|---|---|
| **Personal use** (JK and household) | **Ready, after JK's review** | Automated tests pass; data stays on the device; open questions are marked on the day; the review copy keeps its own data. |
| **Private beta** (a few parishioners, by link) | **Nearly ready** | Fr Dionysios has asked that the app use the Jordanville calendar. The fasting questions most likely to mislead (the Eves of the Nativity and Theophany) wait on the printed calendar. Still needed: a round of physical-device testing, and a short note to testers on backups. |
| **Public website** | **Not ready** | Blocking: the sayings' translations (permission or public-domain replacements); 2027 matched day by day to the printed ROCOR calendar, which also settles the open fasting questions; physical-device testing; Vladyka's blessing, which Fr Dionysios has asked to be sought before launch. |
| **Google Play** | **Not ready** | Everything for the public website, plus: packaging (TWA needs a domain that can serve Digital Asset Links, or Capacitor), a developer account (a fee — not to be bought without approval), the Data safety form (no data collected), content rating, store screenshots, physical-device testing on Android. |
| **Apple App Store** | **Not ready** | Everything for the public website, plus: a Capacitor build on a Mac with Xcode, the Apple Developer Program (a yearly fee — not without approval), the privacy label, testing on iPhones, and the risk that Apple's review treats a web wrapper as too thin. |

## Blocking items, in one list

1. **orthocal.info** — **settled.** Its maintainer confirmed in writing on 10 December 2026 that this app's use of the
   service is welcome. The app keeps crediting orthocal.info with a link.
2. **Lives of the Saints** — **settled as far as it can be.** They are by John Brady and reach the app through
   orthocal.info, which has his permission. He has not been asked directly: the web address he used (abbamoses.com)
   now carries a different blog that does not name him. orthocal.info's maintainer wrote on 10 December 2026 that he
   believes the author is content for others to use them. JK treats this as settled. The credit now reads “Lives of
   the Saints by John Brady, provided through orthocal.info”, and the old address is no longer linked or named.
3. **Sayings** — **open.** Identify the translation behind each of the 66 sourced sayings that are not yet verified;
   obtain permission or replace them with public-domain renderings checked against two copies. Only 6 of the 121
   sayings are verified as public domain, and the review copy shows only those. A plan to rebuild the collection from
   old public-domain translations has been put to JK and waits for his go-ahead.
4. **Clergy review** — **partly settled.** Fr Dionysios asked, about 1 December 2026, that the app use the Jordanville
   calendar, and that Vladyka's blessing be asked when it is ready to launch. The fasting questions in
   `CLERGY-QUESTIONS.md` (1–7) are therefore to be settled from the printed calendar, not one by one. Questions 13
   (the Morning and Evening Prayers) and 14 (the bank details) are answered. Questions 8–10, 12 and 15 remain for him.
5. **2027 verification** — **fasting compared; corrections not yet made.** St. Innocent Press gave its blessing on
   14 December 2026 for the app to follow the St. Innocent Liturgical Calendar (the fast, Scripture references and main
   saints). The 2027 calendar was bought as a PDF and read the same day. It runs by the Old Style year: 1 January to
   31 December 2027 Old Style, which is 14 January 2027 to 13 January 2028. The app's own fast agrees with the
   calendar's fasting line on **331 of those 365 days** and differs on **34**. On no day does one show a fast and the
   other none: every difference is in how strict the fast is. For 1–13 January 2027, which that edition does not cover,
   the January page of the press's wall calendar (sold by Holy Trinity Church Supplies as the Jordanville Wall
   Calendar) was read from the product photograph: one difference, 6 January, the Eve of the Nativity. **None of these
   days is corrected yet**, and the readings and saints have not yet been compared. (An earlier note here also listed
   22 January 2027. That was a misreading of the photograph: the Liturgical Calendar gives wine and oil that day, as
   the app does.) JK has also asked Fr Dionysios whether the parish's own printed calendar, obtained through the Kazan
   Convent, should be followed instead; no answer yet.
6. **Parish details** — **approved.** Fr Dionysios has approved the parish's bank details appearing in the app (as JK
   reported in December 2026). They stay out of the public build until launch.
7. **Physical devices** — **open.** JK has had the review copy on his own phone since early December 2026. The
   checklist in `DEVICE-TESTING-CHECKLIST.md` on Android (Chrome, Samsung Internet) and iPhone (Safari) has not been
   completed.
8. **Vladyka's blessing** — **to be asked at launch**, as Fr Dionysios directed. Archbishop George knows of the app
   and gave his blessing for JK to write to Holy Trinity Monastery about it. That is not a blessing of the app, and
   the app does not claim one.

## Not blocking, but worth doing

- **The Jordanville Prayer Book's Morning Prayers and Prayers before Sleep.** Holy Trinity Publications granted
  permission on 11 December 2026 (royalty waived; its citation must follow both sections). The text has still to be
  copied from the printed book (pages 7–34 and 39–64) and checked word for word; until then both open on the ROCOR
  diocese's website as before.
- The CC BY-SA Prologue from Ochrid (ochrid.com) as a link or short text, with attribution.
- A custom domain, if store packaging as a TWA is ever wanted.
