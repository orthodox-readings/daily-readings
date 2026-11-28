# ROCOR verification and discrepancy report (version 39)

_Generated from `data/rocor/registry.json` by `tools/registry_docs.py` — edit the data file, not this report._

What the app follows for the ROCOR calendar, where each rule and correction comes from, how sure it is, and what is still open. Status words: verified — checked against a ROCOR diocesan or Synod source; supported — a ROCOR parish source or the Typikon as published by a ROCOR parish, not yet confirmed by the diocese; secondary — evidence from a non-ROCOR calendar only; computed — worked out on the device by a fixed rule; inherited — taken unchanged from orthocal.info; corrected — orthocal.info's data changed or supplemented here; open — an unsettled question, marked on the day. A rule passing the app's tests shows only that the app does what this file says.

## What has and has not been verified

| What | Checked against | Result | Kind of check |
|---|---|---|---|
| Fasting, 62 orthocal.info dates of 2026–2027 | orthocal-live | 56 agree; 6 differ, each one a documented ROCOR rule (F2, F4, F5, F6) | comparison with the upstream data, not with a ROCOR calendar |
| Nativity Fast 2026, 40 days | mckinney-typikon | 39 agree; 1 differs (10 Dec 2026, Kursk Root Icon — Q3) | ROCOR parish table |
| Tones, 1–27 Nov 2026; Demetrius Saturday; Kazan Icon; St John of Kronstadt; the Sunday Unmercenaries | anz-calendar | agree | ROCOR diocese |
| New Martyrs Sunday 9 Feb 2025, 8 Feb 2026 | ead-newmartyrs | agree (7 Feb 2027 and 6 Feb 2028 computed) | ROCOR diocese |
| St John of Shanghai, Saturday 4 July 2026 | synod-wad-stjohn-2026, ead-stjohn-2026, gbwe-stjohn-2026, anz-stjohn-2026 | the rule agrees; 3 July 2027 computed | ROCOR Synod and dioceses |
| Paschal-season Wednesdays and Fridays; Eves; fast-free weeks | stgeorge-carlton | Paschal season and fast-free weeks agree; the weekday Eves differ (Q1) | ROCOR parish (ANZ) |
| 2027: Great Lent, Holy Week, the Apostles’ and Dormition Fasts, day by day | — | Not independently verified: no 2027 ROCOR calendar was available. Tested against the app’s own rules only. | open |

Testing the app's own rules (the automated tests) is not the same as checking them against a Church calendar: the table above says which is which. 2027 has been tested against the app's rules only.

## Rules and corrections

| Id | Area | Rule | Status | Evidence | Notes |
|---|---|---|---|---|---|
| F1 | fasting | Fasting is worked out on the device from the Typikon as kept in ROCOR (one engine for Today, Calendar, week, day panel, shared and printed copies). | **computed** | typikon, mckinney-typikon |  |
| F2 | fasting | Wednesdays and Fridays from Thomas Sunday to Pentecost: fish, wine and oil. | **supported** | stgeorge-carlton, holy-trinity-baltimore | app: fish; orthocal.info: wine and oil; Version 36 relied on the Holy Trinity calendar (secondary); version 39 adds St George’s, Carlton (ROCOR, Sydney). |
| F3 | fasting | A polyeleos saint on an ordinary Wednesday or Friday: wine and oil. | **secondary** | holy-trinity-baltimore | app: oil; orthocal.info: strict; 7 of 7 samples in the Holy Trinity calendar. To be confirmed for ROCOR (question Q6). |
| F4 | fasting | Leavetaking of Theophany / St Sava (14 January OS) on a Wednesday or Friday: fish. | **secondary** | holy-trinity-baltimore | app: fish; orthocal.info: strict |
| F5 | fasting | Nativity Fast, Typikon ch. 33 and its 14 November instruction: Tuesday and Thursday wine and oil, weekend fish; ranked saints raise the day; from 20 December OS no fish. | **supported** | mckinney-typikon, stgeorge-carlton | checked: 2026: 39 of 40 days agree with the McKinney 1998 table (the difference is the Kursk Root Icon, question Q3). |
| F6 | fasting | Kazan Icon (22 October OS): a vigil feast; fish on a Wednesday or Friday; its own readings. | **verified** | anz-calendar | checked: 4 Nov 2026 |
| F7 | fasting | Wednesday and Friday of the 5th week of Lent: strict (the Thursday of the Great Canon: wine and oil). | **supported** | typikon | orthocal.info: wine and oil (OCA allowances) |
| F8 | fasting | OCA-only allowances (27 Feb, 31 Mar, 7 Apr, 7 May, 26 Jul, 9 Aug, 24 Sep, 9 Oct OS) are not used. | **supported** | orthocal |  |
| F9 | fasting | Fast-free weeks: Christmastide (25 Dec–4 Jan OS), the week after the Publican and Pharisee, Bright Week, Trinity Week; Cheesefare week: no meat only. | **supported** | stgeorge-carlton, typikon |  |
| F10 | fasting | Lazarus Saturday: caviar, wine and oil. Great Saturday: wine, no oil. Palm Sunday and the Annunciation in Lent: fish. | **supported** | typikon |  |
| F11 | fasting | The day follows the phone’s own civil date (Australia/Sydney for the parish), at local midnight, through daylight saving and the new year; an app left open moves on by itself. | **computed** |  |  |
| C1 | commemoration | Synaxis of the New Martyrs and Confessors of the Russian Church: the Sunday nearest 25 January OS. | **verified** | ead-newmartyrs | orthocal.info: missed in early-Pascha years; also a fixed entry on 7 February OS (a New Style date), which is not listed (version 39) |
| C2 | commemoration | St John of Shanghai and San Francisco: the Saturday nearest his repose (19 June OS = 2 July). | **verified** | synod-wad-stjohn-2026, ead-stjohn-2026, gbwe-stjohn-2026, anz-stjohn-2026 | app: Listed on that Saturday; on 2 July a note gives the Saturday.; orthocal.info: 2 July only; since version 39 |
| C3 | commemoration | St Tikhon, Patriarch of Moscow: the source’s “Repose … (1925)” entry on 9 October OS is the OCA’s 9 October (New Style) glorification placed in an Old Style slot. | **corrected** | orthocal, oca-tikhon | app: Not listed on 9 October OS (22 Oct civil); shown on 26 September OS (9 Oct civil) as his glorification (1989). His repose, 25 March OS, is in the source data and unchanged.; open: Whether the ROCOR calendar keeps the glorification (question Q8).; since version 39 |
| C4 | commemoration | St John of Kronstadt: 19 October OS (glorification; his readings added) and 20 December OS (repose). | **verified** | anz-calendar, orthocal | checked: 1 Nov 2026 |
| C5 | commemoration | St Seraphim of Sarov: 2 January OS (repose) and 19 July OS (relics). | **inherited** | orthocal | checked: present in the source data on those Old Style days |
| C6 | commemoration | Kursk Root Icon: 27 November OS (a vigil feast in ROCOR). | **verified** | ead-kursk-2009 | orthocal.info: absent; 8 September OS (manifestation) and the Friday of the 9th week after Pascha (historic procession) are not added: no ROCOR calendar listing was found. |
| C7 | commemoration | Montreal Iveron Icon: 11 November OS (24 November NS), the day of its first myrrh-streaming in 1982. | **supported** | ead-iveron-2022 | orthocal.info: absent; Shown as a parish supplement until Fr Dionysios confirms. |
| C8 | commemoration | Kazan Icon, 22 October OS: a ROCOR feast the data lacks. | **verified** | anz-calendar |  |
| C9 | commemoration | The OCA’s Sunday “Synaxis of the Holy Unmercenaries” is not the day’s title; ROCOR keeps them on 1 November OS. | **verified** | anz-calendar | checked: 15 Nov 2026 |
| C10 | commemoration | Memorials of the repose of revered people who are not glorified saints are not listed among the saints. | **supported** | orthocal |  |
| C11 | commemoration | “(June 19 OC)”-style tags after names in the source data are left off on this Old Calendar app. | **corrected** |  | since version 39 |
| R1 | readings | The day’s Epistle and Gospel come from orthocal.info (OCA-based Slavic lectionary). | **inherited** | orthocal | Checked only where a ROCOR source gave readings (Kazan Icon, St John of Kronstadt). No ROCOR lectionary dataset that may legally be bundled has been found. |
| T1 | tones | Tone of the week from Thomas Sunday; none from Palm Sunday to Bright Saturday. | **verified** | anz-calendar | checked: 1, 7, 8, 15 Nov 2026; 27 Nov 2026 (tone 8) |
| M1 | memorial Saturdays | Demetrius Saturday (the Saturday before 26 October OS); the Saturdays of the Departed in Lent; Radonitsa (Tuesday of Thomas week); Meatfare and Trinity Saturdays. | **computed** | anz-calendar | checked: Demetrius Saturday 7 Nov 2026 matches the ANZ calendar |
| L1 | liturgical colours | Colours follow the ROCOR Liturgical Handbook (Diocese of Great Britain and Western Europe). | **supported** | rocor-handbook | The ANZ diocese has published no colour guide (question Q7). |

## Open questions (marked on the day in the app where they touch a date)

**Q1.** The Eve of the Nativity (24 Dec OS) and the Eve of Theophany (5 Jan OS) on a weekday: strict fast without oil, or food with oil?
  The app: Strict (no oil), marked “Practice varies”. Sources: mckinney-typikon (strict); stgeorge-carlton (food with vegetable oil allowed). Days in 2026–2027: 2026-01-06, 2027-01-06, 2027-01-18.

**Q2.** St Matthew (16 Nov OS) and St Andrew (30 Nov OS) on a Monday, Wednesday or Friday of the Nativity Fast: wine and oil (the Typikon’s 14 November instruction) or fish (orthocal.info)?
  The app: Wine and oil, marked “To be confirmed”. Days in 2026–2027: 2027-11-29, 2027-12-13.

**Q3.** The Kursk Root Icon (27 Nov OS) on a weekday: fish (a vigil feast, McKinney typikon note) or no allowance of its own (McKinney 1998 table)?
  The app: Fish, marked “To be confirmed”. Days in 2026–2027: 2026-12-10, 2027-12-10.

**Q4.** A saint with a polyeleos on a Monday, Tuesday or Thursday of the Apostles’ Fast: does ROCOR allow more than the weekday rule (fish on Tuesday and Thursday; wine and oil on Monday)?
  The app: The weekday rule, marked “To be confirmed”. Days in 2026–2027: 2026-06-23, 2026-06-29, 2026-07-02, 2026-07-09, 2027-06-28, 2027-06-29.

**Q5.** The Annunciation in Holy Week (as on Great Tuesday, 7 April 2026): does ROCOR allow fish (or wine and oil) that day?
  The app: The Holy Week rule, marked “To be confirmed”. Days in 2026–2027: 2026-04-07.

**Q6.** Polyeleos saints on an ordinary Wednesday or Friday (rule F3) and the Leavetaking of Theophany / St Sava (F4): the evidence is the Holy Trinity calendar (Baltimore, MP). Does the diocese keep them so?
  The app: Wine and oil / fish, as F3 and F4.

**Q7.** Liturgical colours: does the ANZ diocese follow the GB handbook, or have its own practice?

**Q8.** St Tikhon’s glorification (26 September OS / 9 October): is it in the ROCOR calendar of the diocese?

**Q9.** Should the app follow the Typikon (as now) or a simplified table for lay people? St George’s (Carlton) pages give the same weekday pattern as the Typikon for the Apostles’ Fast and say fish is allowed in the Nativity Fast “on weekends and certain weekdays”, without naming them. (Version 36 said St George’s table allows fish on Tuesdays and Thursdays; the pages read in version 39 do not show that, so the claim is withdrawn.)

**Q10.** The parish supplement (Montreal Iveron Icon; St Gabriel of Georgia; St Luke of Simferopol; St Paisios; St Porphyrios; St Seraphim Sobolev): keep, confirm or remove?

## Datasets considered as a replacement for, or supplement to, orthocal.info

| Dataset | Licence | Status | Note |
|---|---|---|---|
| orthocal.info API | code MIT; data terms not stated | in use | OCA-based Slavic calendar on the Julian calendar; corrections above. Ask the maintainer to confirm use by a free parish app. |
| Ponomar (github.com/typiconman/ponomar) | GNU GPL v3 (its FAQ: the source XML may be used “under the terms of the GNU General Public License”; its site’s service terms mention the GNU FDL) | candidate, not adopted | Russian Menologion and lectionary rules; alpha software by its own README. Bundling its data would bring GPL obligations, and its accuracy for ROCOR is untested. |
| Holy Trinity calendar (holytrinityorthodox.com) | “All rights reserved”; an embeddable calendar for parish websites exists (terms not read) | link only | Moscow Patriarchate parish, Baltimore; not a ROCOR publication. |
| Jordanville printed calendars (Holy Trinity Publications) | copyright | not available to the app | Permission would be needed; a request could be made through holytrinitypublications.com/permissions. |
| ROCOR ANZ diocesan calendar | not stated | reference only | The best local authority; ask the diocese whether a yearly calendar could be shared for the app. |

No legally usable ROCOR calendar dataset was found. orthocal.info stays the source of the day's readings and saints, corrected only where a rule above is documented.

## Sources

| Id | Source | Publisher | Kind | Read | Link |
|---|---|---|---|---|---|
| anz-calendar | ROCOR Diocese of Australia and New Zealand — diocesan calendar and reports | rocor.org.au | ROCOR diocese | 2026-11-28 |  |
| anz-stjohn-2026 | Liturgy of St John of Shanghai and San Francisco at the Diocesan Cathedral — photo report (posted 4 July 2026) | rocor.org.au | ROCOR diocese | 2026-11-28 | https://rocor.org.au/?p=19172 |
| synod-wad-stjohn-2026 | Western American Diocese report, 6 July 2026: the feast of St John at the San Francisco cathedral, 3–4 July 2026 | synod.com (ROCOR Synod of Bishops) | ROCOR Synod | 2026-11-28 | https://mail.synod.com/synod/eng2026/20260706_enstjohnsf.html |
| ead-stjohn-2026 | Eastern American Diocese report, Saturday 4 July 2026 | eadiocese.org | ROCOR diocese | 2026-11-28 | https://eadiocese.org/news_260715_1 |
| gbwe-stjohn-2026 | Diocese of Great Britain and Western Europe: Meudon to celebrate St John’s feast, Saturday 21 June / 4 July 2026 | orthodox-europe.org | ROCOR diocese | 2026-11-28 | https://orthodox-europe.org/content/meudon-to-celebrate-st-john-feast-2026/ |
| ead-newmartyrs | Eastern American Diocese reports of the Synaxis of the New Martyrs and Confessors, 9 Feb 2025 and 8 Feb 2026 | eadiocese.org | ROCOR diocese | 2026-11-28 (version 36) |  |
| ead-iveron-2022 | Mohawk, NY: patronal feast of the Iveron Mother of God Monastery — 24 November 2022, the 40th anniversary of the appearance of the myrrh-streaming Montreal Iveron Icon | eadiocese.org | ROCOR diocese | 2026-11-28 | https://eadiocese.org/news_221126_2 |
| ead-kursk-2009 | The Wonderworking Kursk Root Icon of the Mother of God (Bishop Alexander Mileant), archived EAD news, November 2009 | eadiocese.org | ROCOR diocese | 2026-11-28 | https://archive.eadiocese.org/News/2009/november/kurskicon.en.htm |
| rocor-handbook | Liturgical Handbook of the Russian Orthodox Church Abroad (liturgical colours) | Diocese of Great Britain and Western Europe | ROCOR diocese | version 36 |  |
| mckinney-typikon | St Nicholas Russian Orthodox Church, McKinney TX — Typikon notes and the day-by-day Nativity Fast table for 1998 (a year whose weekdays fall as 2026’s) | orthodox.net | ROCOR parish | version 36 |  |
| stgeorge-carlton | St George Russian Orthodox Church, Carlton NSW — Orthodox Fasts pages (feast-day rules, Apostles’ Fast, Nativity Fast, weekly fast, fast-free weeks) | stgeorgeparish.org.au | ROCOR parish (ANZ diocese) | 2026-11-28 | https://www.stgeorgeparish.org.au/information/calendar/1118/ |
| holy-trinity-baltimore | Holy Trinity calendar (holytrinityorthodox.com) — the calendar shown on jordanville.org | Holy Trinity Russian Orthodox Church, Baltimore MD (Moscow Patriarchate) | secondary (not ROCOR) | 2026-11-28 | https://www.holytrinityorthodox.com/htc/orthodox-calendar/about-calendar/ |
| orthocal | orthocal.info (orthocal-python, commit 63f5aa7 of 17 Nov 2026: fixtures calendarium.json and commemorations.json) | Brian Glass | data (OCA-based Slavic calendar) | 2026-11-28 |  |
| orthocal-live | orthocal.info day pages, 62 dates of 2026–2027, read on 28 Nov 2026 (version 36) | orthocal.info | data | 2026-11-28 |  |
| oca-tikhon | OCA, Lives of the Saints: “Glorification of Saint Tikhon, Patriarch of Moscow and All Russia, Enlightener of North America” — 9 October (New Style) | oca.org | secondary (OCA) | search result title, 2026-11-28 | https://www.oca.org/saints/lives/2024/10/09/102906-glorification-of-saint-tikhon-apostle-to-america |
| typikon | The Typikon, chs. 32–33 (fasting), as kept in ROCOR and set out by ROCOR parishes |  | rule | version 36 |  |

### Quotations and notes from the sources

- **synod-wad-stjohn-2026:** “By decision of the Synod of Bishops of the Russian Orthodox Church Outside of Russia in 1994, upon the uncovering of the relics of the great hierarch of the Russian diaspora, his memory is marked on the closest Saturday to this date.”
- **ead-stjohn-2026:** “In accordance with the practice of the Russian Church Abroad, the feast of the Holy Hierarch John of Shanghai & San Francisco ... is celebrated on the Saturday closest to the anniversary of his repose (July 2).”
- **ead-kursk-2009:** Commemorated 27 November / 10 December; first manifestation 8 September 1295; historic procession on the Friday of the 9th week after Pascha.
- **stgeorge-carlton:** Pages dated 2020–21. Feast-day rules (page 1126): “On Christmas Eve and Epiphany and on the feast of the Exaltation of the Holy Cross and the Beheading of the Head of John the Baptist, food with vegetable oil is allowed”; “from Easter to the Trinity on Wednesday and Friday fish allowed”. Apostles’ Fast (1120): fish on Saturdays and Sundays, great saints’ days and patronal feasts; Monday, Wednesday and Friday strict; “On the other weekday, abstinence from fish is prescribed.”
- **holy-trinity-baltimore:** Its ‘About’ page says it consolidates the calendars of St Herman’s Press, St John of Kronstadt Press and the Publishing Department of the Moscow Patriarchate; “All rights reserved”. Earlier versions of this app, and orthocal.info’s own audit, called it Jordanville’s or ROCOR’s calendar: it is displayed by Jordanville’s website but compiled by an MP parish.
