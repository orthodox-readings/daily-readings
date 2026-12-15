# Manual device testing checklist (version 39)

The automated tests run in Chromium with emulated screen sizes. They have **not** been run on physical phones. This
checklist is for JK (or a tester) on real devices: Android with Chrome, Android with Samsung Internet, an iPhone with
Safari, and, if possible, the Galaxy Fold (cover and inner screens). Tick each item, note the device, browser and
date, and report anything odd with a screenshot.

Open the review copy (`…/daily-readings/preview/`) so the live app's data is not touched.

## First opening

- [ ] The page opens without errors; the header shows the cross and “Daily Readings” only.
- [ ] Today shows the right civil date and the Old Style date for where you are (try just after midnight).
- [ ] Both the Epistle and the Gospel headings are visible without scrolling (Fold cover screen included).
- [ ] The fast line is easy to read; (i) opens its details; a “To be confirmed” / “Practice varies” label appears on
      a marked day (try 18 Jan 2028 or 29 Nov 2028 with the calendar).
- [ ] A day taken from the printed calendar (try 17 March 2027): the details say “xerophagy (dry eating)” and name the
      St. Innocent Liturgical Calendar, and there is no label. Clean Monday (15 March 2027) reads “Complete fast — no
      food”. In Calendar → Week the same days show “Xerophagy (dry eating)” and “Complete fast”.
- [ ] The saints on a day taken from the printed calendar (try 19 December 2027 and 18 July 2027): the line under the
      date names the Sunday and the calendar's ranked saints and wraps without being cut off; Saints of the Day lists
      the calendar's main commemorations and ends with the credit to St. Innocent Press. The same day opens with its
      saints when the phone has no connection.
- [ ] Text size: Settings → Appearance → A+ makes Scripture larger; nothing overlaps.
- [ ] Dark mode (phone setting, or the moon button) is comfortable; nothing is unreadable.

## Readings, saints, sayings

- [ ] An Epistle and a Gospel open and close; “Open all”; the Aa control changes language (English, Parallel, Greek)
      and size; Greek accents display correctly.
- [ ] Saints: the first name shows; the list and Lives open.
- [ ] The saying of the day shows its saint and source; save ♡ and share work.
- [ ] More for today opens and shows other readings, prayers, hymns and resources.

## Calendar and meals

- [ ] Month view: today is marked; codes are readable; the key opens; a day opens with one tap, then “Open this day”.
- [ ] Week view: the summary and the days read clearly; a day's meal plan line opens in place.
- [ ] Make a meal plan for a coming day; copy it to another day; repeat it on several days — a day that already has
      a plan keeps it unless you choose “Replace them”.
- [ ] Share a week (meal plans left out unless chosen); print a month (or print to PDF).

## Scripture, Prayer, Settings

- [ ] Scripture: choose a book and chapter; the ⋯ menu has text size, bookmarks and highlights, distraction-free
      reading; bookmark a verse; leave and return — the place is kept.
- [ ] Prayer: the four groups open; Psalm 50 opens in the reader; Back returns step by step.
- [ ] Prayer → Support: “Donate to Holy Trinity Monastery, Jordanville” opens the monastery's donation page and
      “Support St. Innocent Press” opens the press's shop, each in the browser; coming back returns to the app.
- [ ] Commemoration lists: add a name, close the app, reopen — it is still there.
- [ ] Settings: each of the seven groups opens; About shows the version and the privacy text.

## Offline and updates

- [ ] Install to the home screen (Android: Install / Add to Home screen; iPhone: Share → Add to Home Screen).
- [ ] Settings → Offline content: save the coming 30 days and the New Testament. Turn on aeroplane mode: Today,
      Scripture and the prayer book still open; a day not saved says plainly that its readings are not on the device.
- [ ] After an update is published, the app shows the new version after reopening; notes, plans, lists and saved texts
      are still there.

## Backup

- [ ] Save a backup file; restore it on the same phone (Merge), then on another phone if available (Replace, then
      Undo).

## Accessibility (if possible)

- [ ] TalkBack (Android) or VoiceOver (iPhone) reads the date, the fast, the reading headings and the tab names.
- [ ] With the phone's largest text setting, nothing important is cut off.

Record results in the issue tracker or send them to the developer; mark untested items as such.
