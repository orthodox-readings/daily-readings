# Build, test, deploy and roll back (version 39)

Daily Readings is a static web app: no server, no database, no framework, no accounts. Everything the phone needs is
one page (`index.html`) plus data files, served by GitHub Pages. Nothing here costs money.

## What you need

- Python 3 (for the build) and Node.js 20 with npm (for the tests only).
- `npm ci` once, then `npx playwright install chromium` (the tests drive a real browser).

## Build

| Command | What it does |
|---|---|
| `npm run build` (`python3 tools/build.py`) | Joins `src/css`, `src/html` and `src/js` (in file-name order) into `index.html`; writes `sw.js`, `manifest.webmanifest`, `packages.json` and the prayer book's files; sets the version and a build hash (cache names follow it); writes the Content-Security-Policy with the hash of the page's script. Public edition (no parish bank details). |
| `npm run check` (`python3 tools/build.py --check`) | Fails if any built file is out of date. Run before committing. |
| `npm run build:personal` | The personal edition (with the parish support details), written to `../personal-build/` — never over the repository. |
| `python3 tools/registry_docs.py` | Rewrites `docs/ROCOR-VERIFICATION.md` and `docs/LICENSING.md` from `data/rocor/registry.json` and `data/sources.json`. |
| `npm run preview` (`python3 tools/make_preview.py ../preview-build`) | The review copy for `/daily-readings/preview/`: its own storage and caches, a "Preview" tag, its own CSP, a robots "noindex" line, and only the public-domain sayings (the others wait for their licences; `--all-sayings` keeps them for a copy that is not published). It refuses the personal edition. |
| `python3 tools/make_site.py OUT_DIR [--edition personal]` | Copies exactly the files the live site needs into `OUT_DIR` (no sources, tools or tests). With `--edition personal` the page and its service worker carry the parish's support details: **this is how the live site is made**, the parish having agreed. |

The version number is `VERSION` in `tools/build.py`. Change it there only; the page, the service worker, the cache
names and the About line follow.

## Test

`npm test` runs every automated check (about 15–25 minutes). It prints `ALL PASSED (n)` or the failures. The tests
use Chromium with emulated screen sizes; they are not tests on physical phones (see `DEVICE-TESTING-CHECKLIST.md`).
GitHub Actions (`.github/workflows/test.yml`) runs the build check and the tests on every push; it never deploys.

Do not make a failing test pass by lengthening its timeout or loosening what it checks: find the cause.

## Deploy (only with JK's approval)

The live site is `https://orthodox-readings.github.io/daily-readings/` (version 39 since 15 December 2026; version 34
before that). To publish a reviewed version:

1. On a clean checkout of the approved commit: `npm run build`, `npm run check`, `npm test` → `ALL PASSED`. Then
   package the site (step 3) and run the tests once more against the package, so that the very files going live are
   installed, updated from version 34 and rolled back by the tests: `DR_LIVE_DIR=../site npm test`.
2. Tag the version being replaced if it is not already tagged (for example `git tag live-v34 <commit>`), so it can be
   restored exactly.
3. `python3 tools/make_site.py ../site --edition personal` and copy the contents of `../site` to the root of the
   branch GitHub Pages publishes (`gh-pages`). Keep the existing `preview/` folder unless it is being replaced too.
4. Commit and push. GitHub Pages updates within a few minutes.
5. On a phone: open the site, pull to refresh (or close and reopen the app twice); Settings → About should show the
   new version. Saved settings, notes, plans, lists and offline texts are kept: the new service worker deletes only
   its own older caches, and the page reads every key earlier versions wrote.

To publish a **review copy** instead: `npm run preview`, then copy `../preview-build` to the `preview/` folder of the
published branch. It never touches the live app's data.

### Deployment record

| Date | What went live | Commit on `gh-pages` | To restore the version before |
|---|---|---|---|
| 15 December 2026 | Version 39, with the parish's support details, in place of version 34. At JK's instruction, for his and Fr Dionysios's final tests; not shared or announced | see the changelog entry of that date | Revert that commit, or copy the site files of branch `backup-v34` to the root of `gh-pages` |
| 15 December 2026 (later) | Version 39 maintenance: the saints from the St. Innocent Liturgical Calendar for its year, and the tone on eight days. Four files change at the root and four in `preview/`. Still JK's testing version | see the changelog entry “the saints follow the printed calendar” | Revert that commit (the first version 39 deployment returns) |

## Roll back

1. Check out the tag of the version to restore (for example `live-v34`), or `git revert` the deployment commit.
2. Copy that version's site files to the published branch, commit and push.
3. Phones pick up the restored version the next time the app is opened (twice, if a page was already open). Personal
   data is not lost: every version since 34 reads the same keys and ignores keys it does not know. Offline text
   packages saved by a newer version may need saving again in the older one.

If a release must be withdrawn urgently, rolling back is always safe; there is no server-side data to migrate.

## Checkpoints in this repository

Each stage of version 39 is tagged (`v39-s2` …), and `v38-dev` marks the version-38 code. A full bundle of the
repository before version 39 was kept as a backup outside the repository.
