#!/usr/bin/env python3
"""Copy exactly the files the published app needs into a folder, ready for GitHub Pages:

    python3 tools/build.py                 (first, so index.html and sw.js are current)
    python3 tools/make_site.py OUT_DIR [--edition personal]

Without the option the page is the public edition (no parish bank details). With "--edition personal" the page and its
service worker are built with the parish's support details: this is what the live site carries, as version 34 did,
the parish having agreed (docs/PERMISSIONS.md). The review copy is never made from it.

OUT_DIR then holds the site as it should appear at https://<user>.github.io/daily-readings/ — the page, its service
worker and manifest, the icons, the bundled texts (KJV, the two Greek editions, the prayer book), the fonts and the data
files. Sources, tools, tests and documents are left out. The review copy is made separately (tools/make_preview.py) and
goes in OUT_DIR/preview/ only when a review copy is wanted.
"""
import os, shutil, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ["index.html", "sw.js", "manifest.webmanifest", "fathers.json", "packages.json",
         "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png"]
DIRS = ["kjv", "greek", "greek-pt", "fonts", "prayers", "data"]


def main():
    args, edition, i = [], "public", 1
    while i < len(sys.argv):
        if sys.argv[i] == "--edition" and i + 1 < len(sys.argv):
            edition = sys.argv[i + 1]; i += 2
        else:
            args.append(sys.argv[i]); i += 1
    if len(args) != 1 or edition not in ("public", "personal"):
        sys.exit(__doc__)
    out = args[0]
    if os.path.exists(out) and os.listdir(out):
        sys.exit("make_site: %s is not empty — choose a new folder" % out)
    os.makedirs(out, exist_ok=True)
    html = open(os.path.join(REPO, "index.html"), encoding="utf-8").read()
    if 'class="preview"' in html:
        sys.exit("make_site: index.html is a review copy, not the live app")
    for f in FILES:
        shutil.copy2(os.path.join(REPO, f), os.path.join(out, f))
    for d in DIRS:
        shutil.copytree(os.path.join(REPO, d), os.path.join(out, d))
    if edition == "personal":
        # the page and its service worker again, this time with the parish's support details (tools/build.py writes
        # them to OUT_DIR only; the repository keeps the public edition)
        subprocess.run([sys.executable, os.path.join(REPO, "tools", "build.py"), "--edition", "personal", "--out", out],
                       check=True, stdout=subprocess.DEVNULL)
    n = sum(len(fs) for _, _, fs in os.walk(out))
    print("make_site: %d files written to %s (%s edition)" % (n, os.path.abspath(out), edition))


if __name__ == "__main__":
    main()
