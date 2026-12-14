# The prayer book — sources, licences and completeness (version 37)

This is the maintainer's record of where every prayer in the app comes from, what may be used, and what is still
missing. The short form of each source is in `data/sources.json` (shown in Settings → About & sources). Read
28 November 2026 unless marked otherwise.

**The rule followed:** a prayer goes into the app only when (1) its source, edition and wording are known and the
text in the app has been compared with that source, (2) it may lawfully be copied and shared in Australia, and
(3) it belongs to the tradition the app follows (ROCOR, or the Russian tradition it comes from). Nothing is
written, paraphrased or "reconstructed" by the app or by AI. Where a text cannot yet be included, the app says so,
links to a ROCOR source online where one exists, and shows only the headings of what that source contains.

## 1. What is in the app, and from where

| Text | In the app | Source | Licence | Checked |
|---|---|---|---|---|
| Psalm 50 | Complete (title and 19 verses) | Brenton, *The Septuagint Version of the Old Testament* (1851), as in the eBible.org edition (eng-Brenton, source files dated 4 Nov 2026) | Public domain | Word for word against a second digital copy (Ponomar project); the two places where copies differ checked in three more (Bible Hub, StudyLight, Blue Letter Bible). Not against a printed copy |
| The Jesus Prayer | One sentence | Orthodox Church in America, *The Orthodox Faith*, vol. IV, "The Jesus Prayer" | A one-sentence traditional prayer: not protected | Quoted exactly. ROCOR wording not yet confirmed |

Each text's file records its edition, source, licence, attribution and review status; the reader shows them
under "About this text". Psalm 50 differs in wording from the Jordanville Prayer Book, which has its own
translation of the Psalms.

**The two readings where digital copies of Brenton differ** (the app follows eBible.org):

| Place | eBible.org (followed) | Other copies |
|---|---|---|
| Title | "when he had gone **in to** Bersabee" | Ponomar and Bible Hub: "gone to Bersabee"; Blue Letter Bible: "gone in to" |
| Verse 13 (Septuagint numbering; v. 11 in the King James Version) | "thy **Holy** Spirit" | Ponomar, Bible Hub, StudyLight: "thy holy Spirit"; Blue Letter Bible: "Holy" (from its page summary, not confirmed word for word) |

A look at a printed copy of the 1851 edition would settle both.

## 2. The sources examined

| Source | Tradition | What it holds | May it be copied into the app? | Status |
|---|---|---|---|---|
| **Holy Trinity Publications, *Prayer Book* (the Jordanville Prayer Book)** — compiled by Holy Trinity Monastery; hardback 2003 (ISBN 9780884651758), first edition 1979 | ROCOR | Morning and evening prayers "and much more besides" | **Two sections, yes, by written permission** (see Status). Otherwise no, not without permission: "Copyright © 2025 Holy Trinity Monastery. All Rights Reserved." Quoting more than 400 words from one work needs permission through the publisher's web form; "the royalty fee to be charged, if any" is worked out from circulation and price | **Permission granted on 11 December 2026** for the Morning Prayers (pages 7–34) and the Prayers before Sleep (pages 39–64): non-exclusive, for this free app, royalty waived, with the publisher's citation after both sections. **The text is not yet in the app** (§5, step 4). Nothing else in the book is covered |
| **ROCOR Diocese of Great Britain and Western Europe — "Personal Prayers"** (orthodox-europe.org) | ROCOR; its morning and evening prayers "conform in the version provided here to the practice of the Russian Orthodox Church Outside of Russia", "as laid out in the Jordanville Prayer Book" | Complete Morning and Evening Prayers; the Order of Preparation for Holy Communion; the Canons for Holy Communion; the Prayers after Holy Communion; the Prayer of St Ephrem (translation from the 1990 All-Night Vigil Sluzhebnik); akathists to the Sweetest Lord Jesus, the Theotokos, "Joy of All Who Sorrow" and the Kursk Root Icon; prayers for a mother during pregnancy | **No, not without permission.** "Copyright (c) 2010-2026, Diocese of Great Britain and Western Europe (ROCOR)". No reuse permission stated anywhere, including its policy documents page | **Linked** from the app — **request permission** (§5) |
| **St Nicholas Orthodox Church, McKinney, Texas** (orthodox.net, Priest Seraphim Holland) | ROCOR (its Small Compline prays for the First Hierarch of the Russian Church Abroad) | Small Compline (PDF, set out for church use, with the evening prayers I–X inside it); the Paschal Hours (PDF) | No. "Copyright www.orthodox.net 1996-2023 All rights reserved." | **Linked**; one sentence quoted (the Bright Week custom) with its source |
| **Brenton's English Septuagint** (1851), eBible.org edition | Holy Scripture (the Septuagint) | The whole Old Testament, Septuagint numbering | Yes: public domain | **In use** (Psalm 50) |
| **G. V. Shann, *Euchology: A Manual of Prayers of the Holy Orthodox Church*** (Kidderminster 1891; AMS reprint 1969), on CCEL | Russian: translated from the Russian Church's books (its list of sources includes the St Petersburg Molitvoslov of 1879 and Horologion of 1867); dedicated to the chaplain of the Imperial Russian Embassy in London | Little and Great Compline; "The Office for the Holy Communion"; a "Penitential Service to our Lord Jesus Christ"; Diptychs or Remembrancer; the Hours, Typica and Liturgies. **No morning or evening prayer rule** | The 1891 book is public domain in the United States. In Australia it depends on the translator's death date (not found). CCEL's electronic text covers only Chapters X–XV (the Hours, Typica and Liturgies) and may be copied "for non-commercial purposes as long as it is not modified"; Compline and the Communion office exist only as page images | **Not used — the best public-domain candidate** for Compline and Holy Communion in the Russian tradition. Would need transcribing from the page images and proofreading, and Fr Dionysios's view on its 1891 English |
| **I. F. Hapgood, *Service Book of the Holy Orthodox-Catholic Apostolic (Greco-Russian) Church*** (1906; revised 1922) | Russian (the English service book of the Russian Church in America) | The services of the Church | Public domain (the translator died in 1928) | Not used: no copy could be read from this workspace (the libraries that hold scans could not be reached). Not known yet whether it holds the daily prayer rule |
| **Ponomar** (github.com/typiconman/ponomar) | Several | English Hours (copied from orthodox.net and saintjonah.org); Church Slavonic Hours, Paschal Hours and Typica (naming orthlib.ru as their source); Brenton's Psalter | The program is GPL v3; the rights in the texts it copied from other websites are not settled by that | Not used. Its copy of Brenton was used only to check the eBible.org text |
| **Project Gutenberg eBook 34981, *Orthodox Daily Prayers*** (St Tikhon's Seminary Press, 1982) | OCA | Daily prayers | Free in the United States only (published there without a copyright notice); **under copyright in Australia** | Not used |
| **orthodoxprayers.net** source (github.com/mdws-org/orthodoxprayers) | Mixed | Prayers; a Psalter © St Seraphim Cathedral | No licence: all rights reserved | Not used |
| **Kliros** (github.com/semperos/kliros) | Several | Chant scores and a few texts, partly from Holy Cross Hermitage | No licence | Not used |
| **OrthodoxWiki**, "Jesus Prayer" | — | Gives "have mercy on me, the sinner." | — | Noted as the other common wording |

**Could not be reached from this workspace** (and therefore not used): archive.org, HathiTrust, Wikisource,
Project Gutenberg, azbyka.ru, ebible.org downloads, Open Library. Their pages were not fetched by any other route.

**Church Slavonic and Greek.** No complete, freely licensed Church Slavonic or Greek text of the prayer rule was
found that can be checked here. Ponomar's Church Slavonic texts cover the Hours, the Paschal Hours and the Typica
(not the prayer rule), and the terms of their source are not stated. No language other than English is offered
yet, and no translation of any kind has been made.

## 3. Completeness checklist — Phase 2A

"Complete" below means the full text is in the app and has been compared with its source. That the app shows a
text is never counted as proof that it is complete.

| Phase 2A item | In the app | Where the complete text is | Status |
|---|---|---|---|
| Morning Prayers (complete rule) | Psalm 50; your commemoration lists at "For the Living" / "For the Departed"; the 18 section headings | ROCOR GB diocese, online | **Not complete in the app** — permission granted for the Jordanville Prayer Book's text (Holy Trinity Publications, 11 December 2026); to be added from the printed book |
| Prayers Before Sleep (complete rule) | The 13 section headings | ROCOR GB diocese, online | **Not complete in the app** — permission granted for the Jordanville Prayer Book's text (Holy Trinity Publications, 11 December 2026); to be added from the printed book |
| Trisagion Prayers | — | ROCOR GB diocese (they begin the Morning and Evening Prayers) | Needs permission |
| The Lord's Prayer | The Gospel passages (Matthew 6:9–13, Luke 11:2–4) in the app's Scripture reader | ROCOR GB diocese | The prayer as said in church needs permission |
| The Creed | — | ROCOR GB diocese (after Psalm 50 in the Morning Prayers) | Needs permission |
| The Jesus Prayer | Yes (one sentence) | — | In the app; ROCOR wording to confirm |
| Psalm 50 | Yes (Brenton) | — | **Complete** (Brenton's translation) |
| Prayers before and after meals | — | No ROCOR English text found that the app may use or link to | Not available |
| Prayer before reading the Scriptures | — | As above | Not available |
| Prayers at the beginning and end of any work | — | As above | Not available |
| Small Compline (complete) | The 11 section headings; the canon rubric quoted | St Nicholas, McKinney (ROCOR), PDF online | **Not complete in the app** — needs permission (or a transcription of Shann 1891, if approved) |
| Optional canon in Small Compline | Not inserted | The parish text's rubric: "At this point, a canon is read, being for the Theotokos, from the Oktoechos, or from the Menaion." | Not implemented: the source names no other canon (question for Fr Dionysios) |
| Order of Preparation for Holy Communion (Canon of Preparation, psalms, troparia, prayers 1–10, prayers at Communion) | The 8 section headings; Psalm 50 | ROCOR GB diocese, online | **Not complete in the app** — needs permission |
| The Canons for Holy Communion (to Christ, to the Theotokos, to the Guardian Angel) | The section headings; marked "not required", in the diocese's words | ROCOR GB diocese, online | Needs permission |
| Prayers of Thanksgiving after Communion | The 5 section headings | ROCOR GB diocese, online | **Not complete in the app** — needs permission |
| Today: Morning and Evening Prayers open the prayer book | Yes | — | Done |
| Offline download of the prayer book, with checks | Yes (the texts in the app so far: 2) | — | Done |
| Backup of favourites, places, settings, commemoration lists | Yes (backup version 2) | — | Done |

## 4. Missing or unavailable texts

Not yet in the app, and no ROCOR English text found that the app may include or link to:
Prayers before meals · Prayers after meals · Prayer before reading the Holy Scriptures · Prayer at the beginning of
any work · Prayer at the completion of any work · Great Compline · The Great Canon of St Andrew of Crete · Canon of
Repentance (see the questions) · Akathists to St Nicholas, St John of Shanghai and San Francisco, and St Seraphim of
Sarov · Prayers in illness, for the sick, in anxiety and sorrow, in temptation, of repentance, for husband, wife and
family, for children, for parents, before a journey, of thanksgiving, for those who wrong us, for the departed.

Online only for now, with permission to include (the text has still to be added from the printed Jordanville Prayer
Book): Morning Prayers · Prayers Before Sleep. The Trisagion Prayers, the Lord's Prayer and the Creed are said within
the Morning Prayers and will be readable there.

Online only (needs permission to include): the Trisagion Prayers, the Lord's Prayer and the Creed as separate
entries · the Order of Preparation for Holy Communion · the Canons for Holy Communion · Akathists to the Sweetest
Lord Jesus, the Theotokos, "Joy of All Who Sorrow" and the Kursk Root Icon · Prayers of Thanksgiving · Small
Compline · the Paschal Hours · the Prayer of St Ephrem · prayers for a mother during pregnancy.

## 5. Getting permission — the steps

1. **Holy Trinity Publications (Jordanville).** The permissions form at
   https://holytrinitypublications.com/permissions/ asks for: contact name and email, title to be cited, its date,
   author, planned date of publication, publisher, language, medium, and "the exact citation of the text you wish to
   include". Ask for the Morning Prayers, Prayers before Sleep, Small Compline (if they publish it), the
   Order of Preparation for Holy Communion and the Prayers of Thanksgiving, for a free app with no
   advertising, for the parish and its people. Ask whether they can supply the text digitally. Their reply will say
   any royalty and the citation to print.
   **Done for two sections.** The form was sent on 9 December 2026 for the Morning Prayers and the Prayers before
   Sleep only. Permission came on 11 December 2026: non-exclusive, royalty waived, with this citation to follow both
   sections: *Prayer Book*, Fourth Edition - Revised (Jordanville, New York: Holy Trinity Publications, 2005)
   ISBN 9780884651758. No digital text was supplied. Small Compline, the Order of Preparation for Holy Communion and
   the Prayers of Thanksgiving were not asked for and are not covered. The record is in `docs/PERMISSIONS.md`.
2. **ROCOR Diocese of Great Britain and Western Europe.** The Chancellery's contact form
   (https://orthodox-europe.org/english/diocese/chancellery/) or post to 483 Green Lanes, London N13 4BS, United
   Kingdom. The page says email "is not a routine method of diocesan communication", so a reply may come by post.
   Ask for permission to include the texts of its "Personal Prayers" pages, with attribution, in a free app.
3. A word from **Fr Dionysios** (or a letter on parish letterhead) would help both requests.
4. When permission arrives: keep the written permission with the source files, add the texts to
   `data/prayers/texts/` exactly as supplied (format in `docs/PRAYER-DATA-FORMAT.md`), record the permission in each
   text's `licence`, compare each text with the printed book, and only then change the entry's status to `included`.
   For the two sections now permitted, this step is still to do: the text must be copied from the printed book
   (pages 7–34 and 39–64) and checked word for word. It is not to be written from memory. Until then both entries
   stay `external` and say that permission has been given (`why: "granted"`).

Draft wording for both requests is in the version 37 report.
