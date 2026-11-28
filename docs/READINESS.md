# Readiness assessment (version 39)

An honest view of what each kind of release would need. “Blocking” items must be settled first; the others should be.

| Release | Verdict | Why |
|---|---|---|
| **Personal use** (JK and household) | **Ready, after JK's review** | Automated tests pass; data stays on the device; open questions are marked on the day; the review copy keeps its own data. |
| **Private beta** (a few parishioners, by link) | **Nearly ready** | Needs Fr Dionysios's blessing and answers to the fasting questions most likely to mislead (Q1, Q7), a round of physical-device testing, and a short note to testers on backups. |
| **Public website** | **Not ready** | Blocking: confirmation of orthocal.info's terms for this use and of the Lives' permission (Abbamoses) directly; the sayings' translations (permission or public-domain replacements); clergy review of the open questions and of the "independent" wording; 2027 checked against a ROCOR calendar. |
| **Google Play** | **Not ready** | Everything for the public website, plus: packaging (TWA needs a domain that can serve Digital Asset Links, or Capacitor), a developer account (a fee — not to be bought without approval), the Data safety form (no data collected), content rating, store screenshots, physical-device testing on Android. |
| **Apple App Store** | **Not ready** | Everything for the public website, plus: a Capacitor build on a Mac with Xcode, the Apple Developer Program (a yearly fee — not without approval), the privacy label, testing on iPhones, and the risk that Apple's review treats a web wrapper as too thin. |

## Blocking items, in one list

1. **orthocal.info** — written confirmation that a free parish app may rely on the service (and how it would like to
   be credited).
2. **Lives of the Saints (Abbamoses)** — confirm directly with John Brady that their display through orthocal.info in
   this app is welcome.
3. **Sayings** — identify the translation behind each of the 66 sourced sayings that are not yet verified; obtain
   permission or replace them with public-domain renderings checked against two copies.
4. **Clergy review** — the 15 questions in `CLERGY-QUESTIONS.md`, at least the fasting ones (Q1–Q7).
5. **2027 verification** — the ANZ (or Jordanville) calendar for 2027, compared day by day for the fasts and feasts.
6. **Parish details** — authorisation before the parish's bank details appear in any public edition (they are left
   out of the public build).
7. **Physical devices** — the checklist in `DEVICE-TESTING-CHECKLIST.md` on Android (Chrome, Samsung Internet) and
   iPhone (Safari).

## Not blocking, but worth doing

- A permission request to Holy Trinity Publications for the Jordanville Prayer Book's Morning and Evening Prayers.
- A yearly calendar from the ANZ diocese, to replace inherited readings with checked ones.
- The CC BY-SA Prologue from Ochrid (ochrid.com) as a link or short text, with attribution.
- A custom domain, if store packaging as a TWA is ever wanted.
