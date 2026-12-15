DAILY READINGS  —  v39  (ROCOR, Old Calendar: Scripture. Fasting. Tradition. A home-screen web app)
=====================================================================================

VERSION 39 IN BRIEF
  A quieter design (Today: the day, the fast in one line, the Epistle and Gospel, then the rest on request),
  open ROCOR questions marked on the day, corrected ROCOR saints, a structured ROCOR registry, a licence register,
  no third-party requests, a Content-Security-Policy, and release documents in docs/ (start with
  docs/READINESS.md). The description below is from version 38; CHANGELOG.md lists every v39 change.
  Build: npm run build · Check: npm run check · Test: npm test · Site files: python3 tools/make_site.py OUT

WHAT THIS IS
Each day's Orthodox calendar as kept by the Russian Orthodox Church Outside of Russia (ROCOR),
on the OLD CALENDAR (Julian): the season and the fast, the Epistle and Gospel in full, the
saints and Lives of the Saints, a saying from the Fathers, and a prayer book. A New Testament
reader (English and Greek) and a fasting calendar with a week planner and private meal plans
sit alongside.
The fasting rule (Typikon, as kept in ROCOR), the liturgical colours (ROCOR Liturgical
Handbook), the season and the ROCOR feasts are worked out on the device. From 14 January 2027
to 13 January 2028 the fast shown is the one printed for each day in the St. Innocent
Liturgical Calendar, and the saints shown are that calendar's main commemorations, both
used with St. Innocent Press's blessing. The day's readings (and, outside those dates, its
saints) come live from orthocal.info, whose Slavic data follows the OCA's calendar; the
ROCOR differences confirmed so far are corrected in the app and marked on the day.

THE FIVE TABS
  Today      1–3. The day card: civil and Old Style dates, tone; the liturgical season
                ("Nativity Fast — Day 1 of 40") with its colour; the feast; the fast in
                plain words with its code and reason ("Fish, wine and oil permitted —
                Nativity Fast, for St Nicholas"), and a note that this is the general
                rule; next feast and Pascha.
             4–5. The Epistle and Gospel (English, Parallel or Greek; text size; open all).
             6–8. Other readings (closed), Saints of the Day with the Lives, Wisdom of
                the Fathers (a sourced saying; share and save ♡).
             9. Prayers and resources: Morning and Evening Prayers (the prayer book;
                seasonal notes), prayer shortcuts, troparia and kontakia, More for this day.
             "Customise Today": turn sections off, move prayers and resources, put the
             prayers above the readings, open the Epistle and Gospel automatically.
             ‹ › or swipe to change day.
  Calendar   Month, Week and Year views. Each day's general fasting rule in colour, a
             code (S, W, WO, C, F, D) and words; a cross marks the great feasts. The
             month lists the fasting periods ahead; the week is a planner with a summary
             of its feasts and exceptions. Tap a day once to see it, again to open it.
             Meal plans (breakfast, lunch, dinner, notes) for today and the days ahead:
             copy or repeat them, with each day's rule shown; never judged by the app.
             Share or print a week or a month (meal plans only if chosen). On a fast
             day, today or earlier, a private note (Kept / In part, and a written note).
  Scripture  The New Testament by book and chapter: English (KJV), Greek, or both.
             Tap a verse to copy, share, bookmark or highlight it.
  Prayer     The prayer book: search; the prayers for now; Continue; favourites; ten
             sections (Daily Prayers, Holy Communion, Compline, Canons, Akathists, Various
             Needs, the Living and the Departed — private commemoration lists — Favourites,
             Saved Wisdom of the Fathers, External Orthodox Resources: St Theophan, the
             Prologue, the Holy Trinity and ROCOR diocesan calendars, azbyka.ru). Texts in
             the app open in the prayer reader; complete texts not yet licensed open on the
             ROCOR diocese's or a ROCOR parish's website. A Support card: the parish's
             bank details (on the live site; left out of the review copy), Holy Trinity
             Monastery's own donation page, and St. Innocent Press's shop.
  Settings   Theme, reading size, Customise Today, language, Greek edition, sayings
             awaiting review, OFFLINE READING (the coming 30 days; the New Testament in
             English and in either Greek edition; the prayer book), BACKUP AND RESTORE, TRADITION AND
             CALENDAR (ROCOR; Traditional Julian), About & sources (with the full source
             and licence registry).

HOW THE APP IS MADE
  The app is published as one page (index.html) but edited as modules:
    src/page-head.html       <head> metadata
    src/css/*.css            styles (joined in file-name order)
    src/html/*.html          markup (joined in file-name order)
    src/js/*.js              the app (joined in file-name order, inside one private scope)
    src/sw.template.js       the offline service worker
    src/manifest.json        the home-screen manifest
    data/sources.json        the content source registry (Settings → About & sources)
    data/prayers/            the prayer book: library.json and texts/ (docs/PRAYER-DATA-FORMAT.md)
  Build:   python3 tools/build.py          writes index.html, sw.js, manifest.webmanifest, packages.json,
                                           prayers/catalogue.json and prayers/texts/<id>.<hash>.json
  Check:   python3 tools/build.py --check  (fails if the built files are out of date)
  Never edit index.html or sw.js by hand. The version number is VERSION in tools/build.py; the
  build adds a hash of everything shipped, so the offline copy on every phone updates itself.

OTHER FILES
  fathers.json            the 115 sayings of the Fathers (format 2: id, status, work, reference)
  packages.json           the offline packages and their sizes and versions (made by the build)
  greek/{book}/{ch}.json  Greek NT, Byzantine Textform (Robinson–Pierpont 2018), one file per chapter
  greek-pt/{book}.json    Greek NT, Patriarchal Text (Antoniades 1904/1912; Robinson & Ala-Konni
                          transcription, unaccented), one file per book
  kjv/{book}.json         English NT, King James Version (eBible.org text), one file per book
  fonts/                  Literata (SIL Open Font License) — Latin, Greek and polytonic Greek
  prayers/                the prayer book as the app reads it (made by the build — never edit)
  docs/BACKUP-FORMAT.md   the backup file format
  docs/PRAYER-SOURCES.md  the prayer sources and licences, completeness checklist, missing texts,
                          and the steps to obtain permission
  docs/PRAYER-DATA-FORMAT.md  how prayers are stored, and how to add one
  docs/ROCOR-ALIGNMENT.md what the calendar follows for ROCOR, and the open questions
  docs/REMINDERS.md       reminders: what is and is not possible, and the recommendation
  CHANGELOG.md            what changed in each version
  test.js                 automated checks (node test.js; needs Playwright)
  tools/                  build.py, make_preview.py, and the scripts that built the Greek and KJV files

SWITCHES IN src/js/00-core.js
  NKJV_ENABLED = false    The New King James Version stays off until its publisher grants permission
                          in writing. Do not switch it on for a public or store release without that.
  LOGOS_URL = ""          Set to the published address of the ΛΟΓΟΣ app to show a link in Settings.

PUBLISHING (GitHub Pages: github.com/orthodox-readings/daily-readings)
  GitHub Pages publishes the gh-pages branch. Since version 39 the site is packaged from this
  repository rather than being the repository itself: docs/BUILD-AND-DEPLOY.md has the steps
  (tools/make_site.py OUT --edition personal, copied to the root of gh-pages; preview/ kept).
  Version 39 went to the live address this way on 15 December 2026. The older steps, kept for
  the record of how versions up to 34 were published:
  1. python3 tools/build.py          (then python3 tools/build.py --check)
  2. node test.js                    (all must pass)
  3. Commit to main, push main, then push the same commit to gh-pages.
  4. Wait for Pages to rebuild (4–10 minutes). Check the ROOT address with a cache-buster,
     e.g. https://orthodox-readings.github.io/daily-readings/?fresh=1
  Installed phones get the new version the next time the app is opened online (the page is
  fetched network-first; the new service worker installs completely, then replaces the old
  copy). Preferences, bookmarks, notes and saved texts are never touched by an update.
  Rollback: push the previous commit (for example the backup-v34 branch) to main and gh-pages.
  ROCOR rules: src/js/20-engines.js (fasting and colours); src/js/40-day-links.js (ROCOR feasts and
  corrections to the day's data). Change them only with the ROCOR discrepancy report to hand.

REVIEW COPY (preview)
  python3 tools/build.py && python3 tools/make_preview.py ../preview-build
  Publish the output as a folder called "preview/" on main and gh-pages (leave everything else
  alone). It appears at https://orthodox-readings.github.io/daily-readings/preview/ with its own
  service worker and cache names, so it never replaces or clears the live app. From version 37 it
  also keeps its own saved data (every key starts "dr-preview:"): it starts with a copy of the live
  app's settings and records, and after that nothing done in the preview changes the live app.
  Remove the folder when done.

SOURCES AND LICENCES (full registry: data/sources.json, shown in Settings → About & sources)
  Readings & saints: orthocal.info (Slavic tradition, maintained against the OCA's calendar), KJV text.
  Its maintainer confirmed this app's use in writing on 10 December 2026.
  Fasting: the Typikon as kept in ROCOR (computed). Colours: ROCOR Liturgical Handbook (computed).
  Lives of the Saints: by John Brady, provided through orthocal.info (his former web address is no
  longer his, so it is not linked or named).
  KJV: public domain (eBible.org; Crown patent in the UK). Byzantine Textform: public domain.
  Patriarchal Text transcription: public domain. Literata: SIL Open Font License (fonts/OFL-Literata.txt).
  NKJV: © 1982 Thomas Nelson — PAUSED (no permission). Not shown, not fetched.
  Sayings of the Fathers: parish selection; each names its work; adapted wording is marked; sayings
  whose source is not confirmed are left out unless the reader turns them on.
  Prayer book: Psalm 50 from Brenton's Septuagint (1851, public domain); the Jesus Prayer (one
  sentence, as worded by the OCA). The complete ROCOR texts (Jordanville Prayer Book; ROCOR
  Diocese of Great Britain; St Nicholas, McKinney) are © their publishers: LINKED, not copied,
  until permission is granted. Details: docs/PRAYER-SOURCES.md.
  Holy Trinity Publications gave written permission on 11 December 2026 for the Morning Prayers
  and Prayers before Sleep of the Jordanville Prayer Book (royalty waived; its citation must follow
  both). They are still linked until the text has been copied from the printed book and checked.
  Calendar: St. Innocent Press gave its blessing on 14 December 2026 for the app to follow the
  St. Innocent Liturgical Calendar (the fast, Scripture references, main saints), with credit.
  In use from 14 January 2027 to 13 January 2028 for the fast (one letter a day) and for the
  names of the day's main commemorations; none of the calendar's pages, full lists or service
  instructions is in the app or in this folder. Its Epistle and Gospel references have been
  compared with the app's readings and differ on some days; they are not used yet.
  Every permission and blessing received, with its date and conditions: docs/PERMISSIONS.md.
