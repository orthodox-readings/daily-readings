# Daily Readings — backup file format (version 1; prayer book fields added in app version 37, meal plans in 38)

Settings → Backup and restore → **Save a backup** writes one JSON file, named
`daily-readings-backup-YYYY-MM-DD.json`. It holds only the reader's own records and settings. It never holds
saved days of readings, offline texts, anything about the device, or anything from the calendar service.
The app does not send the file anywhere; the reader chooses where it goes.

The file contains private fasting notes, bookmarks and highlights, the names in the reader's commemoration lists
(from app version 37) and meal plans (from app version 38). Anyone who has the file can read them. When the lists hold names, the app says so
before the file is saved. No account, registration or online service is involved.

## Layout

```json
{
  "format": "daily-readings-backup",
  "version": 1,
  "created": "2026-11-28T09:15:00.000Z",
  "app": "35",
  "about": "Personal data from the Daily Readings app …",
  "data": {
    "settings": {
      "pref:lang": "par",
      "pref:greek": "1",
      "pref:theme": "auto",
      "pref:scale": "110",
      "pref:gkEd": "rp",
      "pref:txt": "kjv",
      "pref:reviewQuotes": "0",
      "pref:todayHide": ["notes"],
      "pref:todayOrder": ["prayers", "shortcuts", "hymns", "notes", "more"],
      "pref:autoOpen": "0",
      "pref:prayersFirst": "0",
      "pref:weekMeals": "1"
    },
    "reader": { "b": 43, "c": 3, "v": 16 },
    "bookmarks":  [ { "b": 43, "c": 3, "v": 16, "s": "For God so loved the world…", "t": 1764300000000 } ],
    "highlights": [ { "b": 45, "c": 8, "v": 28, "s": "And we know that all things…", "t": 1764300000000 } ],
    "fastlog":   { "2026-11-28": "k", "2026-11-30": "p" },
    "fastnotes": { "2026-11-28": "A private written note" },
    "savedSayings": ["q001", "q042"],
    "prayer": {
      "favourites": ["psalm-50"],
      "recent":     [ { "id": "psalm-50", "t": 1764300000000 } ],
      "positions":  { "psalm-50": { "k": "0.12", "t": 1764300000000 } },
      "reader":     { "size": 3, "lead": "relaxed", "margin": "normal", "theme": "app", "awake": false },
      "shortcuts":  ["small-compline"]
    },
    "commemorations": {
      "living":   [ { "name": "Xenia", "note": "godmother" } ],
      "departed": [ { "name": "Anna", "note": "" } ]
    },
    "meals": {
      "2026-12-18": { "b": "Oats", "l": "Bean soup", "d": "Stuffed peppers", "n": "Guests at six" }
    }
  }
}
```

| Field | Meaning | Rules checked on restore |
|---|---|---|
| `format` | Always `daily-readings-backup` | Any other value: the file is refused |
| `version` | Format version, a number | Higher than the app understands: refused, with a request to update the app |
| `created` | When the file was made (ISO 8601, UTC) | Shown to the reader; optional |
| `app` | App version that made the file | Shown to the reader; optional |
| `settings` | Reading and display choices, as stored | Each value must be one the app offers (language `en`/`par`/`grc`; theme `auto`/`light`/`dark`; size 90–160 in the app's steps; Greek edition `rp`/`pt`; `pref:todayHide` only the app's section names; `pref:todayOrder` only `prayers`, `shortcuts`, `hymns`, `notes`, `more`, each once; `pref:autoOpen`, `pref:prayersFirst`, `pref:weekMeals` `0` or `1`) |
| `reader` | Last place in the Scripture reader | Book 40–66, a chapter that exists in that book, verse 1–200 |
| `bookmarks`, `highlights` | Verses: book `b` (40 Matthew … 66 Revelation), chapter `c`, verse `v`, a short excerpt `s`, time `t` (ms) | Same checks as `reader`; duplicates dropped; excerpt cut to 200 characters |
| `fastlog` | Fasting notes by civil date: `k` kept, `p` kept in part | Date `YYYY-MM-DD`; value `k` or `p` |
| `fastnotes` | Written notes by civil date | Date `YYYY-MM-DD`; non-empty text, cut to 500 characters |
| `savedSayings` | Ids of saved sayings of the Fathers (`fathers.json`) | `q` followed by 3–4 digits; duplicates dropped |
| `prayer.favourites`, `prayer.shortcuts` | Prayer book entry ids (`prayers/catalogue.json`) | Lower-case words and hyphens, up to 60 characters; duplicates dropped. Ids the app does not know are kept but not shown |
| `prayer.recent` | Recently opened entries, newest first | `{id, t}`; up to 20 read |
| `prayer.positions` | The place in each prayer: `k` is section.item | `k` must be two whole numbers joined by a dot |
| `prayer.reader` | Prayer reader settings | `size` 0–5, `lead` compact/normal/relaxed, `margin` narrow/normal/wide, `theme` app/light/dark, `awake` true/false |
| `commemorations` | The private commemoration lists | Each name non-empty text, cut to 80 characters; note cut to 120; up to 500 names per list |
| `meals` | Meal plans by civil date: `b` breakfast, `l` lunch, `d` dinner, `n` notes (app version 38) | Date `YYYY-MM-DD`; each field text, `b`/`l`/`d` cut to 200 characters, `n` to 500; a plan with nothing in it is left out |

Anything that does not pass is left out, and the reader is told how many entries were left out before
anything is changed.

## Restoring

The reader chooses:

* **Merge with this device** (the default). The backup fills in what this device lacks. Where both hold an
  entry for the same verse or day, this device's entry is kept. Settings and the reading position on this
  device stay as they are (the reading position is taken from the backup only if this device has none).
  Prayer book: favourites are joined; the place in a prayer is taken from the backup only where this device has
  none; reader settings and shortcuts stay as they are; names in the backup's commemoration lists that this
  device's lists do not already hold (same name and note) are added at the end, in the backup's order. Meal
  plans: the backup's plan for a day is added only where this device has no plan for that day.
* **Replace what is on this device.** This device is made to match the backup exactly — records, reading
  position and settings. Anything here that is not in the backup is removed. The app asks for confirmation
  first, naming what is on the device now.

Before either kind of restore, the app keeps a copy of what was there (`backup:undo` in local storage), and
Settings offers **Undo the last restore** until the next restore.

## Storage keys covered

`pref:lang`, `pref:greek`, `pref:theme`, `pref:scale`, `pref:gkEd`, `pref:txt`, `pref:todayHide`,
`pref:reviewQuotes`, `reader:pos`, `user:bookmarks`, `user:highlights`, `user:fastlog`, `user:fastnotes`,
`user:favQuotes`; from app version 37: `user:prFav`, `user:prRecent`, `reader:prPos`, `pref:prReader`,
`pref:prShortcuts`, `user:commem`; from app version 38: `user:meals`, `pref:todayOrder`, `pref:autoOpen`,
`pref:prayersFirst`, `pref:weekMeals`.

Not covered (working copies, not personal data): `day:*` (saved days), `pkg:*` (offline-package records),
`nkjv:*`, `pref:installDismissed`, `backup:*`.

The review copy (/preview/) keeps all of these under the prefix `dr-preview:` (for example
`dr-preview:user:commem`), so its data and the live app's never mix; a backup made in the review copy has the
same layout and restores in either.

## Changing the format

Add fields freely within version 1 (older apps ignore what they do not know) — as app version 37 did with
`prayer` and `commemorations`, and app version 38 with `meals`. Raise `version` only when a field changes meaning; older apps then refuse the file
instead of misreading it.
