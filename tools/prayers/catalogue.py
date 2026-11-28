"""The prayer book's content: checked here, then written out for the app by tools/build.py.

Source files (edited by hand, reviewed before every change):
    data/prayers/library.json        categories, entries (included, external, not yet available), seasonal notes
    data/prayers/texts/<id>.json     the full text of each prayer that is in the app, with its source and licence

What the app ships (written by tools/build.py; never edited by hand):
    prayers/catalogue.json           the library as the app reads it — part of the app itself, so always offline
    prayers/texts/<id>.<hash>.json   each text, named by a hash of its contents, so a corrected text can never be
                                     confused with an older copy kept on a phone

The format is described in docs/PRAYER-DATA-FORMAT.md. Nothing here invents or alters a prayer's words: the
build only checks the files and copies the texts out as they are.
"""
import hashlib, json, os, re

STATUSES = {"included", "external", "unavailable", "tool"}
ICONS = {"candle", "cross", "moon", "scroll", "note", "pen", "list", "heart", "book", "ext"}
KINDS = {"prayer", "psalm", "canon", "ode", "akathist", "kontakion", "ikos", "litany", "rubric", "hymns", "commemoration"}
ITEMS = {"text", "verse", "title", "rubric", "heading", "refrain", "troparion", "kontakion", "ikos", "irmos",
         "theotokion", "sessional", "commemoration"}
LICENCES = {"public-domain", "not-protected", "permission", "licensed"}
REVIEWS = {"text-checked", "wording-to-confirm", "awaiting-proofreading", "approved"}


class DataError(Exception):
    pass


def _need(cond, msg):
    if not cond:
        raise DataError(msg)


def _str(v):
    return isinstance(v, str) and v.strip() != ""


def check_text(doc, entry_id, path):
    w = "prayer text %s" % path
    _need(isinstance(doc, dict), w + ": not an object")
    _need(doc.get("format") == "daily-readings-prayer" and doc.get("schema") == 1, w + ": wrong format or schema")
    _need(doc.get("id") == entry_id, w + ": id %r does not match its library entry %r" % (doc.get("id"), entry_id))
    for k in ("lang", "version", "title", "edition", "tradition"):
        _need(_str(doc.get(k)), w + ": missing " + k)
    src = doc.get("source")
    _need(isinstance(src, dict) and _str(src.get("name")) and _str(src.get("url")) and src["url"].startswith("https://"),
          w + ": source needs a name and an https address")
    lic = doc.get("licence")
    _need(isinstance(lic, dict) and lic.get("status") in LICENCES and _str(lic.get("statement")) and _str(lic.get("attribution")),
          w + ": licence needs a status (%s), a statement and an attribution" % ", ".join(sorted(LICENCES)))
    rev = doc.get("review")
    _need(isinstance(rev, dict) and rev.get("status") in REVIEWS and _str(rev.get("text")) and _str(rev.get("clergy")),
          w + ": review needs a status (%s), what was checked, and the clergy review" % ", ".join(sorted(REVIEWS)))
    secs = doc.get("sections")
    _need(isinstance(secs, list) and secs, w + ": no sections")
    seen = set()
    words = 0
    for s in secs:
        _need(isinstance(s, dict) and _str(s.get("id")) and s["id"] not in seen, w + ": each section needs its own id")
        seen.add(s["id"])
        _need(_str(s.get("title")), w + ": section %s has no title" % s["id"])
        _need(s.get("kind") in KINDS, w + ": section %s has an unknown kind %r" % (s["id"], s.get("kind")))
        items = s.get("items")
        _need(isinstance(items, list) and items, w + ": section %s is empty" % s["id"])
        for i, it in enumerate(items):
            where = "%s: section %s item %d" % (w, s["id"], i + 1)
            _need(isinstance(it, dict) and it.get("t") in ITEMS, where + ": unknown item type %r" % (it.get("t") if isinstance(it, dict) else it))
            if it["t"] == "commemoration":
                _need(it.get("list") in ("living", "departed"), where + ": a commemoration item names the list (living or departed)")
            else:
                _need(_str(it.get("x")), where + ": no words")
                _need(it["x"] == it["x"].strip() and "  " not in it["x"], where + ": stray spaces")
                _need(not re.search(r"<[a-z/]", it["x"]), where + ": markup in the text")
                words += len(it["x"].split())
            if "n" in it:
                _need(isinstance(it["n"], int) and it["n"] > 0, where + ": verse number must be a positive whole number")
            if "tone" in it:
                _need(isinstance(it["tone"], int) and 1 <= it["tone"] <= 8, where + ": tone must be 1 to 8")
            if "who" in it:
                _need(_str(it["who"]), where + ": empty speaker")
    return words


def build(root, sources_ids):
    """Returns (catalogue_text, {shipped_path: text}, package) — or raises DataError."""
    lib = json.load(open(os.path.join(root, "data", "prayers", "library.json"), encoding="utf-8"))
    _need(lib.get("format") == "daily-readings-prayer-library" and lib.get("schema") == 1, "library.json: wrong format or schema")
    for k in ("pastoral", "aid"):
        _need(_str(lib.get(k)), "library.json: missing " + k)
    why = lib.get("why") or {}
    _need(_str(why.get("permission")) and _str(why.get("none")), "library.json: missing the standard notes (why.permission, why.none)")

    cats = lib.get("categories") or []
    cat_ids = [c.get("id") for c in cats]
    _need(len(cat_ids) == len(set(cat_ids)) and all(_str(c) for c in cat_ids), "library.json: category ids must be unique")
    groups = {}
    for c in cats:
        _need(_str(c.get("title")) and _str(c.get("sub")) and c.get("icon") in ICONS, "library.json: category %s needs a title, a line and a known icon" % c.get("id"))
        groups[c["id"]] = [g["id"] for g in c.get("groups", [])]

    entries = lib.get("entries") or []
    ids = [e.get("id") for e in entries]
    _need(len(ids) == len(set(ids)) and all(_str(i) and re.match(r"^[a-z0-9-]+$", i) for i in ids), "library.json: entry ids must be unique, lower-case words and hyphens")
    by_id = dict((e["id"], e) for e in entries)
    seasons = lib.get("seasons") or []
    season_ids = set(s.get("id") for s in seasons)

    shipped = {}
    out_entries = []
    for e in entries:
        w = "library entry " + e["id"]
        _need(_str(e.get("title")), w + ": no title")
        _need(e.get("cat") in cat_ids, w + ": unknown category")
        for c in e.get("also", []):
            _need(c in cat_ids and c != e["cat"], w + ": unknown extra category " + str(c))
        if "group" in e:
            _need(any(e["group"] in groups[c] for c in [e["cat"]] + e.get("also", [])), w + ": unknown group")
        st = e.get("status")
        _need(st in STATUSES, w + ": unknown status %r" % st)
        if st in ("external", "unavailable"):
            _need(_str(e.get("why")), w + ": says why it is not in the app")
        if st == "external":
            links = e.get("links") or []
            _need(links and all(_str(l.get("label")) and _str(l.get("by")) and str(l.get("url", "")).startswith("https://") for l in links),
                  w + ": an external entry needs at least one link (label, https address, publisher)")
        if st == "tool":
            _need(e.get("tool") in ("commem",), w + ": unknown tool")
        for s in e.get("seasonal", []):
            _need(s in season_ids, w + ": unknown season " + s)
        for r in e.get("related", []):
            _need(r in by_id and r != e["id"], w + ": unknown related entry " + r)
        for s in e.get("sources", []):
            _need(s in sources_ids, w + ": source %s is not in data/sources.json" % s)
        if e.get("today") is not None:
            _need(e["today"] in ("morning", "evening"), w + ": today must be morning or evening")
        for sc in e.get("scripture", []):
            _need(_str(sc.get("ref")) and isinstance(sc.get("b"), int) and 40 <= sc["b"] <= 66 and isinstance(sc.get("c"), int) and isinstance(sc.get("v"), int),
                  w + ": scripture links need a reference, book (40–66), chapter and verse")
        if "outline" in e:
            ol = e["outline"]
            _need(_str(ol.get("by")) and isinstance(ol.get("items"), list) and ol["items"], w + ": outline needs its source and items")
            for it in ol["items"]:
                _need(_str(it.get("x")), w + ": empty outline item")
                if "part" in it:
                    _need(it["part"] in by_id and by_id[it["part"]].get("status") == "included", w + ": outline part %s is not a text in the app" % it["part"])
                if "commem" in it:
                    _need(it["commem"] in ("living", "departed"), w + ": outline commemoration must be living or departed")

        q = dict(e)
        q.pop("text", None)
        if e.get("why") in why:
            q["why"] = why[e["why"]]
        if st == "included":
            _need(_str(e.get("text")), w + ": an included entry names its text file")
            p = os.path.join(root, "data", "prayers", e["text"])
            _need(os.path.exists(p), w + ": text file %s is missing" % e["text"])
            doc = json.load(open(p, encoding="utf-8"))
            words = check_text(doc, e["id"], e["text"])
            body = (json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
            sha = hashlib.sha256(body).hexdigest()
            name = "prayers/texts/%s.%s.json" % (e["id"], sha[:10])
            shipped[name] = body
            q.update({"file": name, "bytes": len(body), "sha256": sha, "lang": doc["lang"], "version": doc["version"],
                      "toc": [s["title"] for s in doc["sections"]], "words": words, "edition": doc["edition"],
                      "licence": doc["licence"]["status"], "review": doc["review"]["status"]})
        out_entries.append(q)

    for s in seasons:
        w = "season " + str(s.get("id"))
        _need(_str(s.get("id")) and _str(s.get("title")) and _str(s.get("short")) and _str(s.get("quote")) and _str(s.get("by")), w + ": incomplete")
        _need(isinstance(s.get("from"), int) and isinstance(s.get("to"), int) and s["from"] <= s["to"], w + ": from/to are days from Pascha")
        _need(all(isinstance(d, int) and 0 <= d <= 6 for d in s.get("weekdays", [])), w + ": weekdays are 0 (Sunday) to 6")
        _need(s.get("entry") in by_id, w + ": unknown entry")
        for a in s.get("applies", []):
            _need(a in by_id, w + ": applies to an unknown entry " + a)

    cat = {"format": "daily-readings-prayer-catalogue", "schema": 1, "updated": lib.get("updated", ""),
           "pastoral": lib["pastoral"], "aid": lib["aid"], "categories": cats, "entries": out_entries, "seasons": seasons}
    h = hashlib.sha256(json.dumps(cat, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:12]
    cat = dict([("format", cat["format"]), ("schema", 1), ("version", h)] + [(k, v) for k, v in cat.items() if k not in ("format", "schema")])
    cat_text = json.dumps(cat, ensure_ascii=False, indent=1) + "\n"

    files = sorted(shipped)
    package = {"id": "prayers-en", "name": "Prayer book — English", "sub": "The prayers in the app so far", "unit": "texts",
               "cache": "prayers", "files": files,
               "sha": dict((f, hashlib.sha256(shipped[f]).hexdigest()) for f in files)}
    return cat_text, shipped, package
