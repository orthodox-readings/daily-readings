#!/usr/bin/env python3
"""Write the two registers as readable reports, from their data files (run after editing either file):

    python3 tools/registry_docs.py            writes docs/ROCOR-VERIFICATION.md and docs/LICENSING.md
    python3 tools/registry_docs.py --check    fails if either report is out of date (the tests run this)

data/rocor/registry.json  ->  docs/ROCOR-VERIFICATION.md   (rules, evidence, open questions, what was verified)
data/sources.json         ->  docs/LICENSING.md            (every source, its licence and what may be redistributed)
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def cell(v):
    return str(v if v is not None else "").replace("|", "\\|").replace("\n", " ").strip()


def rocor_report(R):
    src = {s["id"]: s for s in R["sources"]}
    out = ["# ROCOR verification and discrepancy report (version %s)" % R["app"], "",
           "_Generated from `data/rocor/registry.json` by `tools/registry_docs.py` — edit the data file, not this report._", "",
           R["about"], "",
           "## What has and has not been verified", "",
           "| What | Checked against | Result | Kind of check |", "|---|---|---|---|"]
    for v in R["verification"]:
        out.append("| %s | %s | %s | %s |" % (cell(v["what"]), cell(v["against"]), cell(v["result"]), cell(v["kind"])))
    out += ["", "Testing the app's own rules (the automated tests) is not the same as checking them against a Church "
            "calendar: the table above says which is which. 2027 has been tested against the app's rules only.", "",
            "## Rules and corrections", "",
            "| Id | Area | Rule | Status | Evidence | Notes |", "|---|---|---|---|---|---|"]
    for r in R["rules"]:
        notes = "; ".join(x for x in [
            ("app: " + r["app"]) if r.get("app") else "",
            ("orthocal.info: " + r["orthocal"]) if r.get("orthocal") else "",
            ("checked: " + r["check"]) if r.get("check") else "",
            r.get("note", ""), ("open: " + r["open"]) if r.get("open") else "",
            ("since version " + r["since"]) if r.get("since") else ""] if x)
        ev = ", ".join(r.get("evidence", []))
        out.append("| %s | %s | %s | **%s** | %s | %s |" % (r["id"], cell(r["area"]), cell(r["rule"]), r["status"], cell(ev), cell(notes)))
    out += ["", "## Open questions (marked on the day in the app where they touch a date)", ""]
    for q in R["questions"]:
        out.append("**%s.** %s" % (q["id"], q["question"]))
        extra = []
        if q.get("app"): extra.append("The app: " + q["app"] + ".")
        if q.get("sources"): extra.append("Sources: " + "; ".join(q["sources"]) + ".")
        if q.get("days"): extra.append("Days in 2026–2027: " + ", ".join(q["days"]) + ".")
        if extra: out.append("  " + " ".join(extra))
        out.append("")
    out += ["## Datasets considered as a replacement for, or supplement to, orthocal.info", "",
            "| Dataset | Licence | Status | Note |", "|---|---|---|---|"]
    for d in R["datasets"]:
        out.append("| %s | %s | %s | %s |" % (cell(d["name"]), cell(d["licence"]), cell(d["status"]), cell(d["note"])))
    out += ["", "No legally usable ROCOR calendar dataset was found. orthocal.info stays the source of the day's readings "
            "and saints, corrected only where a rule above is documented.", "",
            "## Sources", "", "| Id | Source | Publisher | Kind | Read | Link |", "|---|---|---|---|---|---|"]
    for s in R["sources"]:
        out.append("| %s | %s | %s | %s | %s | %s |" % (s["id"], cell(s["title"]), cell(s.get("publisher", "")), cell(s.get("kind", "")),
                                                     cell(s.get("read", "")), cell(s.get("url", ""))))
    quoted = [s for s in R["sources"] if s.get("quote") or s.get("note")]
    if quoted:
        out += ["", "### Quotations and notes from the sources", ""]
        for s in quoted:
            if s.get("quote"): out.append("- **%s:** “%s”" % (s["id"], s["quote"]))
            if s.get("note"): out.append("- **%s:** %s" % (s["id"], s["note"]))
    return "\n".join(out) + "\n"


def licensing_report(S):
    out = ["# Content and licensing register", "",
           "_Generated from `data/sources.json` by `tools/registry_docs.py` — edit the data file, not this report. "
           "Settings → About lists the sources the app uses or links to; this register also keeps the candidates "
           "that are not used._", "",
           "Australia is the first territory considered; the United States, the United Kingdom and elsewhere are "
           "noted where they differ. Nothing here is legal advice; items marked “needs permission” or “needs "
           "confirmation” must be settled before any public release.", ""]
    cats = []
    for s in S["sources"]:
        if s.get("category") not in cats: cats.append(s.get("category"))
    for c in cats:
        out += ["## " + (c or "Other"), "",
                "| Source | Edition / translator | Publisher | Licence | Attribution | Review status | Redistribution | Checked |",
                "|---|---|---|---|---|---|---|---|"]
        for s in [x for x in S["sources"] if x.get("category") == c]:
            ed = " · ".join(x for x in [s.get("edition", ""), s.get("translator", "")] if x)
            title = s["title"] + (" ([link](%s))" % s["url"] if s.get("url") else "")
            out.append("| %s | %s | %s | %s | %s | %s | %s | %s |" % (cell(title), cell(ed), cell(s.get("publisher", s.get("author", ""))),
                       cell(s.get("licence", "")), cell(s.get("attribution", "")), cell(s.get("reviewStatus", "")),
                       cell(s.get("redistribution", "")), cell(s.get("checked", ""))))
        out.append("")
    out += ["## Notes on review", ""]
    for s in S["sources"]:
        if s.get("review"): out.append("- **%s** — %s" % (s["title"], s["review"]))
    return "\n".join(out) + "\n"


def main():
    check = "--check" in sys.argv
    R = json.load(open(os.path.join(ROOT, "data", "rocor", "registry.json"), encoding="utf-8"))
    S = json.load(open(os.path.join(ROOT, "data", "sources.json"), encoding="utf-8"))
    stale = []
    for name, text in (("docs/ROCOR-VERIFICATION.md", rocor_report(R)), ("docs/LICENSING.md", licensing_report(S))):
        path = os.path.join(ROOT, name)
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != text:
            stale.append(name)
            if not check:
                with open(path, "w", encoding="utf-8") as f: f.write(text)
    if check and stale:
        sys.exit("registry_docs: out of date — run python3 tools/registry_docs.py (%s)" % ", ".join(stale))
    print("registry_docs: %s" % ("up to date" if not stale else ("checked" if check else "wrote " + ", ".join(stale))))


if __name__ == "__main__":
    main()
