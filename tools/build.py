#!/usr/bin/env python3
"""Build Daily Readings from its source modules.

    python3 tools/build.py            -> writes index.html, sw.js, manifest.webmanifest, packages.json
    python3 tools/build.py --check    -> fails if the committed build files are out of date
    python3 tools/build.py --edition personal --out DIR
                                      -> the personal edition's index.html and sw.js, written to DIR only

Editions (version 39): "public" (the default, and what is published) leaves out every block of markup between
<!-- personal-only --> and <!-- /personal-only --> — the parish's bank details, which may be shown only once the
parish has agreed. "personal" keeps them, for a private copy.

The app is still published as ONE page (index.html: fast to load, simple to cache), but it is edited as
modules in src/:
    src/page-head.html      <head> metadata
    src/css/*.css           styles, joined in file-name order (the order is the cascade order)
    src/html/*.html         markup, joined in file-name order
    src/js/*.js             the app, joined in file-name order inside one private scope
    src/sw.template.js      the offline service worker
    src/manifest.json       the home-screen manifest
    data/sources.json       the content source registry (shown in Settings -> Sources & licences)
    data/prayers/           the prayer book: library.json and the texts (checked by tools/prayers/catalogue.py,
                            written out as prayers/catalogue.json and prayers/texts/<id>.<hash>.json)

Versioning is automatic: VERSION below is the human version; BUILD is a hash of everything the app
ships. The service worker's cache name carries both, so every change reaches installed phones.
"""
import hashlib, json, os, re, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "prayers"))
import catalogue as prayerbook                    # noqa: E402  (tools/prayers/catalogue.py)

VERSION = "39"                       # the human version number shown in Settings
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")

def read(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
        return f.read()

def joined(folder, ext):
    d = os.path.join(SRC, folder)
    names = sorted(n for n in os.listdir(d) if n.endswith(ext))
    return "".join(read("src", folder, n) for n in names), names

# ---------- offline packages: every bundled text the user can save for reading without a connection ----------
NT = [(40,28),(41,16),(42,24),(43,21),(44,28),(45,16),(46,16),(47,13),(48,6),(49,6),(50,4),(51,4),(52,5),(53,3),(54,6),
      (55,4),(56,3),(57,1),(58,13),(59,5),(60,5),(61,3),(62,5),(63,1),(64,1),(65,1),(66,22)]
PACKAGES = [
    {"id": "nt-kjv", "name": "New Testament — English", "sub": "King James Version", "unit": "books",
     "cache": "texts", "files": ["kjv/%d.json" % b for b, _ in NT]},
    {"id": "nt-rp",  "name": "New Testament — Greek", "sub": "Byzantine Textform (Robinson–Pierpont)", "unit": "chapters",
     "cache": "greek", "files": ["greek/%d/%d.json" % (b, c) for b, n in NT for c in range(1, n + 1)]},
    {"id": "nt-pt",  "name": "New Testament — Greek", "sub": "Patriarchal Text (1904/1912)", "unit": "books",
     "cache": "texts", "files": ["greek-pt/%d.json" % b for b, _ in NT]},
]

def build_packages(extra, generated):
    out = []
    for p in PACKAGES + extra:
        h = hashlib.sha256(); size = 0
        for f in p["files"]:
            b = generated[f] if f in generated else open(os.path.join(ROOT, f), "rb").read()
            h.update(f.encode() + b"\0" + b); size += len(b)
        q = dict(p); q["bytes"] = size; q["version"] = h.hexdigest()[:12]
        out.append(q)
    return out

PERSONAL_ONLY = re.compile(r"[ \t]*<!-- personal-only -->.*?<!-- /personal-only -->[ \t]*\n?", re.S)

# Content-Security-Policy (a meta tag, since GitHub Pages sets no headers). Only the page's own inline script may run
# (named by its SHA-256), and the page may connect only to itself and orthocal.info. tools/make_preview.py recomputes
# the script hashes for the review copy, whose script differs.
CSP_TEMPLATE = ("default-src 'self'; script-src %s; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                "font-src 'self'; connect-src 'self' https://orthocal.info; worker-src 'self'; manifest-src 'self'; "
                "media-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'")
SCRIPT_RX = re.compile(r"<script>(.*?)</script>", re.S)

def csp_for(page):
    import base64
    hashes = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(m.group(1).encode("utf-8")).digest()).decode()
              for m in SCRIPT_RX.finditer(page)]
    return CSP_TEMPLATE % " ".join(hashes)

def main(check=False, edition="public", out=None):
    if edition not in ("public", "personal"):
        sys.exit("build: --edition must be public or personal")
    head = read("src", "page-head.html")
    css, css_files = joined("css", ".css")
    html, html_files = joined("html", ".html")
    if edition == "public":
        html = PERSONAL_ONLY.sub("", html)
    else:
        html = html.replace("<!-- personal-only -->\n", "").replace("<!-- /personal-only -->\n", "")
    assert "personal-only" not in html or edition == "personal", "an unmatched personal-only marker"
    js, js_files = joined("js", ".js")
    sources = json.loads(read("data", "sources.json")) if os.path.exists(os.path.join(ROOT, "data", "sources.json")) else None

    # The prayer book: check every entry and text, then write the catalogue and the texts under prayers/
    try:
        cat_txt, prayer_files, prayer_pkg = prayerbook.build(ROOT, set(s["id"] for s in (sources or {}).get("sources", [])))
    except prayerbook.DataError as e:
        sys.exit("build: prayer book data — %s" % e)
    stale = []
    tdir = os.path.join(ROOT, "prayers", "texts")
    have = sorted("prayers/texts/" + n for n in os.listdir(tdir)) if os.path.isdir(tdir) else []
    for old in have:
        if old not in prayer_files:
            stale.append(old + " (no longer used)")
            if not check:
                os.remove(os.path.join(ROOT, old))
    for name, body in prayer_files.items():
        path = os.path.join(ROOT, name)
        if not os.path.exists(path) or open(path, "rb").read() != body:
            stale.append(name)
            if not check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "wb") as f:
                    f.write(body)

    # Every file the app shell needs offline (fonts, sayings, icons) is part of the build hash.
    shell_assets = ["manifest.webmanifest", "packages.json", "prayers/catalogue.json", "fathers.json", "icon-192.png", "icon-512.png",
                    "apple-touch-icon.png", "favicon-32.png"] + \
                   ["fonts/" + n for n in sorted(os.listdir(os.path.join(ROOT, "fonts"))) if n.endswith(".woff2")]
    if sources is not None:
        shell_assets.append("data/sources.json")

    page = (head + "<style>\n" + css + "</style>\n</head>\n<body>\n" + html + "<script>\n(function(){\n" + js +
            "})();\n</script>\n</body>\n</html>\n")

    packages = build_packages([prayer_pkg] if prayer_pkg["files"] else [], prayer_files)
    manifest = json.loads(read("src", "manifest.json"))
    manifest_txt = json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
    pk_txt = json.dumps({"format": "daily-readings-packages", "version": 1, "packages": packages}, ensure_ascii=False, indent=1) + "\n"

    h = hashlib.sha256()
    h.update(page.encode()); h.update(manifest_txt.encode()); h.update(pk_txt.encode()); h.update(cat_txt.encode())
    for a in shell_assets:
        if a in ("manifest.webmanifest", "packages.json", "prayers/catalogue.json"):      # generated here; already hashed above
            continue
        h.update(a.encode() + b"\0" + open(os.path.join(ROOT, a), "rb").read())
    sw_src = read("src", "sw.template.js")
    h.update(sw_src.encode())
    build = h.hexdigest()[:10]

    page = page.replace("@@VERSION@@", VERSION).replace("@@BUILD@@", build).replace("@@EDITION@@", edition)
    page = page.replace("@@CSP@@", csp_for(page))
    sw = (sw_src.replace("@@VERSION@@", VERSION).replace("@@BUILD@@", build)
                .replace("@@ASSETS@@", ",\n".join('  "./%s"' % a for a in shell_assets)))
    assert "@@" not in page and "@@" not in sw, "unreplaced placeholder"

    outputs = {"index.html": page, "sw.js": sw, "manifest.webmanifest": manifest_txt, "packages.json": pk_txt,
               "prayers/catalogue.json": cat_txt}
    if out:                                   # another edition, written beside the repository, never over it
        os.makedirs(out, exist_ok=True)
        for name in ("index.html", "sw.js"):
            with open(os.path.join(out, name), "w", encoding="utf-8") as f:
                f.write(outputs[name])
        print("build: %s edition of version %s, build %s — written to %s" % (edition, VERSION, build, out))
        return
    for name, text in outputs.items():
        path = os.path.join(ROOT, name)
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != text:
            stale.append(name)
            if not check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8") as f:
                    f.write(text)
    if check:
        if stale:
            sys.exit("build: out of date — run python3 tools/build.py (%s)" % ", ".join(stale))
        print("build: up to date (version %s, build %s)" % (VERSION, build))
    else:
        print("build: version %s, build %s — %d css, %d html, %d js modules; %s" %
              (VERSION, build, len(css_files), len(html_files), len(js_files), ", ".join(stale) or "no changes"))

if __name__ == "__main__":
    args = sys.argv[1:]
    def opt(flag, default=None):
        return args[args.index(flag) + 1] if flag in args and args.index(flag) + 1 < len(args) else default
    main(check="--check" in args, edition=opt("--edition", "public"), out=opt("--out"))
