# The prayer book's data (version 37)

The prayers are kept as data, not in the page's code. `tools/build.py` checks everything with
`tools/prayers/catalogue.py` and refuses to build if anything is missing or malformed.

```
data/prayers/library.json          edited by hand: sections, entries, seasonal notes
data/prayers/texts/<id>.json       edited by hand: the full text of each prayer in the app
        │  tools/build.py (checks, then writes)
        ▼
prayers/catalogue.json             part of the app itself (always offline)
prayers/texts/<id>.<hash>.json     one file per text, named by the first 10 characters of its SHA-256
packages.json → "prayers-en"       the offline package: every text file with its SHA-256
```

A text is never edited in `prayers/`: change the file in `data/prayers/texts/`, run the build, and the text gets a
new file name. A phone can therefore never mix an old copy with a corrected one; the app also checks every file
against its SHA-256 before saving or showing it.

## library.json

```json
{
 "format": "daily-readings-prayer-library", "schema": 1, "updated": "2026-11-28",
 "pastoral": "Personal prayer rules should be undertaken with the guidance and blessing of one's spiritual father.",
 "aid": "This prayer book is an aid to prayer at home. …",
 "why": { "permission": "…", "none": "…", "granted": "…" },   // standard notes an entry can name by key
                                                        // ("granted": permission received, text not yet added)
 "categories": [ { "id": "communion", "title": "Holy Communion", "sub": "…", "icon": "cross",
                   "groups": [ {"id": "before", "title": "Before Communion"}, … ], "notes": ["…"] } ],
 "entries": [ … ],
 "seasons": [ … ]
}
```

**Entry** — one prayer or service in the library:

| Field | Meaning |
|---|---|
| `id` | lower-case words and hyphens; never reused for a different prayer |
| `cat`, `also`, `group` | its section, any other sections it is listed in, and its group within a section |
| `title`, `sub` | as shown |
| `status` | `included` (full text in the app) · `external` (complete text on its publisher's website) · `unavailable` · `tool` |
| `text` | `included` only: the file in `data/prayers/texts/` |
| `links` | `external` only: `{label, url (https), by}` — the publisher's own page |
| `why` | for `external` and `unavailable`: a key of `why`, or a sentence |
| `notes` | sentences shown on the entry's page. **Every note about a rite or rubric quotes or cites its source.** |
| `outline` | `{by, items:[{x, part?, commem?}]}` — the section headings of the source, as published; `part` names a text in the app; `commem` (`living`/`departed`) shows the reader's own commemoration list there |
| `scripture` | Gospel passages to open in the app's Scripture reader: `{ref, b, c, v}` |
| `seasonal`, `today`, `shortcut`, `related`, `sources` | seasonal notes that concern it; `morning`/`evening` for Today; may be a Today shortcut; see also; ids in `data/sources.json` |

**Season** — a note from a ROCOR source, shown on Today and on the entries it concerns. The app never substitutes
one prayer for another by itself.

| Field | Meaning |
|---|---|
| `from`, `to` | days from Pascha (Julian Paschalion), inclusive |
| `weekdays` | optional: 0 (Sunday) to 6 |
| `quote`, `by` | the source's own words, and who wrote them |
| `short` | the line shown on Today |
| `entry`, `applies` | the prayer it points to; the entries it is shown on |

## texts/&lt;id&gt;.json

```json
{
 "format": "daily-readings-prayer", "schema": 1, "id": "psalm-50", "lang": "en", "version": "2026-11-28",
 "title": "Psalm 50", "subtitle": "…", "category": "daily",
 "tradition": "…", "numbering": "…",
 "edition": "…", "translator": "…",
 "source":  { "name": "…", "url": "https://…" },
 "licence": { "status": "public-domain | not-protected | permission | licensed", "statement": "…", "redistribution": "…", "attribution": "…" },
 "review":  { "status": "text-checked | wording-to-confirm | awaiting-proofreading | approved", "text": "what was compared with what", "clergy": "…" },
 "notes": ["…"], "related": ["…"],
 "sections": [ { "id": "ps50", "title": "Psalm 50", "kind": "psalm", "number": 50, "items": [ … ] } ]
}
```

Section `kind`: `prayer`, `psalm`, `canon`, `ode`, `akathist`, `kontakion`, `ikos`, `litany`, `rubric`, `hymns`,
`commemoration`.

Each item is one line or paragraph of the source, in order:

| `t` | Shown as |
|---|---|
| `text` | the words of prayer (serif). Optional `who`: the speaker as the source names him ("Priest", "Reader") |
| `verse` | a psalm verse (hanging indent); optional `n`: its verse number |
| `title` | a psalm's title (small italic) |
| `rubric` | an instruction from the source, not read aloud (italic, gold) |
| `heading` | a heading within a section (small capitals, gold) |
| `refrain` | a refrain (italic, burgundy) |
| `troparion`, `kontakion`, `ikos`, `irmos`, `theotokion`, `sessional` | a hymn, labelled with its kind and `tone` (1–8) |
| `commemoration` | `list: living | departed` — where the source has a place for names; the reader's own list is shown there |

The words are kept exactly as in the source: no markup, no doubled spaces. Rubrics, speakers and lay alternatives
come only from the source; the app adds only the labels for kinds of hymn and their tone.

**Ready for later stages** (not used yet): other languages (`lang`, and a parallel text as a second file with the
same section and item order); the Psalter and kathismata (sections of `kind: psalm`); troparia, kontakia and tones;
audio (a future `audio` field per section); other traditions and a Serbian profile (a `tradition` field on the
library, chosen in Settings).
