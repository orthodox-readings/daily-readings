# Readiness assessment (version 39)

An honest view of what each kind of release would need. “Blocking” items must be settled first; the others should be.

_Updated 15 December 2026. **The live address now carries version 39**, put there on 15 December 2026 at JK's
instruction so that he and Fr Dionysios can make their final tests on it. The address has not been shared with anyone
and nothing has been announced. Vladyka's blessing is to be asked after those tests, before the app is given to the
parish. The verdicts below are about release to others, and they have not changed._

| Release | Verdict | Why |
|---|---|---|
| **Personal use** (JK and household) | **Ready, after JK's review** | Automated tests pass; data stays on the device; open questions are marked on the day; the review copy keeps its own data. |
| **Private beta** (a few parishioners, by link) | **Nearly ready** | Fr Dionysios has asked that the app use the Jordanville calendar. From 14 January 2027 to 13 January 2028 the fast and the saints now follow the St. Innocent Liturgical Calendar, which keeps that calendar's format. Before 14 January 2027 the app's own rules still apply (the Eve of the Nativity, 6 January 2027, follows the press's wall calendar). The Epistle and Gospel differ from the calendar on some days (item 5). Still needed: a round of physical-device testing, and a short note to testers on backups. |
| **Public website** | **Not ready** | Blocking: the sayings' translations (permission or public-domain replacements); a decision on the Epistle and Gospel, which differ from the printed ROCOR calendar on some days of 2027 (its fast and saints are done: item 5); physical-device testing; Vladyka's blessing, which Fr Dionysios has asked to be sought before launch. |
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
5. **2027 verification** — **the fast, the saints and the tone: done for the calendar's year. The Epistle and
   Gospel: compared, and they differ on some days; a decision is needed.**
   St. Innocent Press gave its blessing on 14 December 2026 for the app to follow the St. Innocent Liturgical Calendar
   (the fast, Scripture references and main saints). The 2027 calendar was bought as a PDF and read the same day. It
   runs by the Old Style year: 1 January to 31 December 2027 Old Style, which is 14 January 2027 to 13 January 2028.
   Before any change the app's own fast agreed with the calendar's fasting line on **331 of those 365 days** and
   differed on **34**, always in how strict the fast is; on no day did one show a fast and the other none.
   **From 14 January 2027 to 13 January 2028 the app now shows the calendar's fast on every day**, says whether a
   strict fast is xerophagy, food without oil or a complete fast, and credits the calendar. The table in the app was
   checked against the calendar itself: every day by two separate machine readings, and 70 days by eye (the 34 that
   differed among them). The 34 days are listed in `ROCOR-VERIFICATION.md`, rule F12. Still open:
   - **The saints** (15 December 2026). JK asked that the app take its saints from the calendar. From 14 January
     2027 to 13 January 2028 the line under the date and Saints of the Day are now the calendar's own: its name for
     the day and its main commemorations — 693 of the roughly 4,600 it lists, chosen by its own marking
     (`ROCOR-VERIFICATION.md`, rule S1, which also lists the nine hand decisions). Every heading and name was read
     twice, by two programs, and 55 days by eye.
   - **The tone** agrees on all 365 days after one correction: none on Lazarus Saturday or in the week of Pentecost
     (rule T1).
   - **The Epistle and Gospel** were compared and **differ on some days**: the same on 208 days; an extra reading on
     one side on 103; different on 54, wholly so on 35 — among them every day from 21 January to 7 February 2027,
     Sundays included (rule R1). Nothing has been changed. The press's blessing covers the Scripture references, so
     the app could take them from the calendar for its year; that is for JK and Fr Dionysios to decide
     (`CLERGY-QUESTIONS.md`, question 16).
   - **1–13 January 2027** are in the 2026 edition, which the app does not have, so the app's own rules apply there,
     with one exception. The January page of the press's wall calendar (sold by Holy Trinity Church Supplies as the
     Jordanville Wall Calendar) was read from the product photograph: it gives wine and oil on 6 January, the Eve of
     the Nativity, where the app's own rule gives a strict fast, and agrees with the app on the other twelve days.
     On 15 December 2026 JK decided that where there is a question the app follows the St. Innocent calendars, so
     **6 January 2027 now shows wine and oil**, credited to the wall calendar. The reading rests on a photograph, but
     it agrees with the Liturgical Calendar's own treatment of both weekday Eves in its year. (An earlier note here
     also listed 22 January 2027. That was a misreading of the photograph: the Liturgical Calendar gives wine and oil
     that day, as the app does.)
   - **After 13 January 2028** the app's own rules apply again until the 2028 edition's table is added
     (`MAINTENANCE.md`).
   - JK has also asked Fr Dionysios whether the parish's own printed calendar, obtained through the Kazan Convent,
     should be followed instead; no answer yet.
6. **Parish details** — **approved.** Fr Dionysios has approved the parish's bank details appearing in the app (as JK
   reported in December 2026). The live site carries them, as version 34 did. The review copy and the public edition
   kept in the repository leave them out.
7. **Physical devices** — **open.** JK has had the review copy on his own phone since early December 2026. The
   checklist in `DEVICE-TESTING-CHECKLIST.md` on Android (Chrome, Samsung Internet) and iPhone (Safari) has not been
   completed.
8. **Vladyka's blessing** — **to be asked after the final tests with Fr Dionysios, before the app is given to the
   parish**, as Fr Dionysios directed. Archbishop George knows of the app
   and gave his blessing for JK to write to Holy Trinity Monastery about it. That is not a blessing of the app, and
   the app does not claim one.

## Not blocking, but worth doing

- **The Jordanville Prayer Book's Morning Prayers and Prayers before Sleep.** Holy Trinity Publications granted
  permission on 11 December 2026 (royalty waived; its citation must follow both sections). The text has still to be
  copied from the printed book (pages 7–34 and 39–64) and checked word for word; until then both open on the ROCOR
  diocese's website as before.
- The CC BY-SA Prologue from Ochrid (ochrid.com) as a link or short text, with attribution.
- A custom domain, if store packaging as a TWA is ever wanted.
