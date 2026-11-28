# Packaging for Android and iOS — a brief guide (version 39)

Daily Readings already installs from the browser as a home-screen app (a PWA) on Android and iPhone, works offline and
updates itself. Store packaging is optional and is **not** to be started, and no developer account bought, without
JK's approval. This guide records what would be involved.

## Option A — Google Play as a Trusted Web Activity (simplest for Android)

A Trusted Web Activity (TWA) is a thin Android wrapper that opens the live site full-screen in Chrome.

1. Install Bubblewrap (`npm i -g @bubblewrap/cli`) and a Java JDK and Android SDK (Bubblewrap can fetch them).
2. `bubblewrap init --manifest https://<site>/daily-readings/manifest.webmanifest`, then `bubblewrap build` →
   an `.aab` for Play and an `.apk` for testing.
3. Prove the site and app belong together with Digital Asset Links: a file `/.well-known/assetlinks.json` at the
   **root of the domain**. A GitHub project site (`<user>.github.io/daily-readings/`) cannot serve that root file, so
   a TWA needs either a user/organisation site (`<org>.github.io`) or a custom domain. Without it the app still opens,
   but with a browser address bar.
4. The app is the website: updates reach users without a new store release.

## Option B — Capacitor (Android and iOS)

Capacitor bundles the files inside a native app (no network needed for the app itself).

1. `python3 tools/build.py && python3 tools/make_site.py ../capacitor/www`
2. In `../capacitor`: `npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios`
3. `npx cap init "Daily Readings" <reverse-domain id> --web-dir www`
4. `npx cap add android` (Android Studio) and/or `npx cap add ios` (needs a Mac with Xcode).
5. `npx cap sync`, then build and sign in Android Studio or Xcode.

Points to check with Capacitor:
- **orthocal.info from inside the app:** requests come from `https://localhost` (Android) or `capacitor://localhost`
  (iOS); orthocal.info must allow them (CORS). Test before anything else.
- **Service worker:** inside the app shell the bundled files are already local; the service worker is not needed and
  may not run on iOS. The offline packages use the Cache API, which works in both web views.
- **Content-Security-Policy:** keep `connect-src 'self' https://orthocal.info`; add the Capacitor origins if a
  request is blocked.
- **Updates** need a new store release each time (or a live-update service, which would add a cost and a third party
  — not recommended).

## What the stores will ask for

- A privacy policy URL (`docs/PRIVACY.md`, published as a page) and the data declarations: **no data collected, no
  tracking** (Google Play's Data safety form; Apple's privacy “nutrition label”).
- A content rating questionnaire; screenshots for phones and tablets; an icon (512×512 and 1024×1024).
- Developer accounts: Google Play (a one-off fee) and the Apple Developer Program (a yearly fee). **Not to be
  purchased without approval.**
- Apple's review may treat a simple website wrapper as too thin (guideline 4.2, minimum functionality). The bundled
  Scripture, offline packages and prayer book help, but this is a real risk for Option B on iOS.
- Rights: every text, translation and image must be cleared for the territories chosen (`LICENSING.md`). Items marked
  “needs permission” or “needs confirmation” block a store release.
