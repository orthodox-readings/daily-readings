#!/usr/bin/env python3
"""Make a review copy of Daily Readings that can sit beside the live app without disturbing it.

    python3 tools/build.py                 (first, so index.html and sw.js are current)
    python3 tools/make_preview.py OUT_DIR

The copy is meant to be served at <site>/daily-readings/preview/. It differs from the live app in six ways:
  * a small "Preview" tag in the header, and "(Preview)" in the page title and app name;
  * its own offline storage names ("dr-preview-..."), in the page and in its service worker, so it never deletes
    or reuses the live app's caches;
  * its own saved data: every key it keeps in the website's shared localStorage starts "dr-preview:", so the
    preview and the live app never read, change or clear each other's settings, records or commemoration lists.
    The first time it opens, the preview copies the live app's settings, records and saved days into its own
    keys (see 00-core.js), so it can be tried with real data; after that the two are independent;
  * a short script that restores the live app's offline page. Phones whose live app predates version 34 send
    their first visit to /preview/ through the live service worker, which keeps a copy of whatever page it
    fetched as the live app's offline page. The script puts the real live page back a few seconds later;
  * the production service worker's "leave /preview/ alone" line is removed (it has no meaning inside the copy);
  * its Content-Security-Policy names its own two inline scripts (their hashes differ from the live page's);
  * nothing else: readings, data files, fonts and the version number are identical to the production build.
"""
import base64, hashlib, json, os, re, shutil, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, "..", "preview-build")
if os.path.isdir(out):
    shutil.rmtree(out)
os.makedirs(out)

def sub_once(text, old, new, what):
    n = text.count(old)
    if n != 1:
        sys.exit("make_preview: expected one %s, found %d" % (what, n))
    return text.replace(old, new)

html = open(os.path.join(REPO, "index.html"), encoding="utf-8").read()
html = sub_once(html, "<title>Daily Readings</title>", "<title>Daily Readings (Preview)</title>", "title")
html = sub_once(html, '<p class="t">Daily Readings</p>\n    </div>',
                '<p class="t">Daily Readings</p>\n    </div><span class="preview" title="Development version for review">Preview</span>',
                "header title")
html = sub_once(html, 'var CACHE_PREFIX = "orthodox-readings-";', 'var CACHE_PREFIX = "dr-preview-";', "page cache prefix")
html = sub_once(html, 'var STORE_NS = "";', 'var STORE_NS = "dr-preview:";', "page storage prefix")
REPAIR = r'''<script>
/* Preview copy only. A live app older than version 34 (scope /daily-readings/) answers the very first visit to
   this page and keeps a copy of it as the live app's offline page. Put the live page back in its cache. */
(function(){
  if(!("caches" in window) || !window.fetch) return;
  var live = new URL("../index.html", location.href).href;
  function repair(){
    fetch(live, {cache:"no-store"}).then(function(res){
      if(!res || !res.ok) return;
      return res.clone().text().then(function(t){
        if(t.indexOf('class="preview"') > -1) return;          // only ever store the live page
        return caches.keys().then(function(keys){
          return Promise.all(keys.filter(function(k){ return /^orthodox-readings-v\d+(-[0-9a-f]+)?$/.test(k); }).map(function(k){
            return caches.open(k).then(function(c){ return c.match(live).then(function(hit){
              if(!hit) return;                                 // only repair a copy that is there
              return hit.text().then(function(old){ if(old.indexOf('class="preview"') > -1) return c.put(live, res.clone()); });
            }); });
          }));
        });
      });
    }).catch(function(){});
  }
  setTimeout(repair, 2500); setTimeout(repair, 10000);
})();
</script>
</body>'''
html = sub_once(html, "</body>", REPAIR, "</body>")
# The page's Content-Security-Policy names each inline script by its hash; this copy's scripts differ, so name them again
def script_hashes(page):
    return " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(m.group(1).encode("utf-8")).digest()).decode()
                    for m in re.finditer(r"<script>(.*?)</script>", page, re.S))
html, n = re.subn(r"script-src [^;]*;", lambda m: "script-src %s;" % script_hashes(html), html, count=1)
if n != 1:
    sys.exit("make_preview: expected one Content-Security-Policy script-src, found %d" % n)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(html)

sw = open(os.path.join(REPO, "sw.js"), encoding="utf-8").read()
sw = sub_once(sw, 'var PREFIX = "orthodox-readings-";', 'var PREFIX = "dr-preview-";', "service-worker cache prefix")
sw, n = re.subn(r'\n  if\(rel\.indexOf\("preview/"\) === 0\) return;[^\n]*', "", sw)
if n != 1:
    sys.exit("make_preview: expected one preview-skip line in sw.js, found %d" % n)
open(os.path.join(out, "sw.js"), "w", encoding="utf-8").write(sw)

man = json.load(open(os.path.join(REPO, "manifest.webmanifest"), encoding="utf-8"))
man["name"] = "Daily Readings Preview"
man["short_name"] = "Preview"
open(os.path.join(out, "manifest.webmanifest"), "w", encoding="utf-8").write(json.dumps(man, indent=2, ensure_ascii=False) + "\n")

for f in ("fathers.json", "packages.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png"):
    shutil.copy(os.path.join(REPO, f), out)
for d in ("greek", "greek-pt", "kjv", "fonts", "data", "prayers"):
    shutil.copytree(os.path.join(REPO, d), os.path.join(out, d))
print("preview copy written to", os.path.abspath(out))
