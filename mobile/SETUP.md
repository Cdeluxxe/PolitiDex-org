# PolitiDex Native Mobile App — Owner Setup & Release Checklist

The native iOS and Android apps live in `mobile/` as a **Capacitor** wrapper around `https://politidex.fyi`.
They share the exact same live website and backend, with native push notifications, home-screen widgets, deep links, offline handling, and Android back-button support.

**Monetization & Store Policy Rule:**
- **Join the People** (free Firebase account) works in-app.
- **Paid membership ($20/yr) & paid verification ($3)** redirect out to `politidex.fyi` in the system browser (Safari / Chrome). There are **no in-app purchases** anywhere in the app.

---

## What Is Already Built
- `mobile/capacitor.config.json` — App ID `fyi.politidex.app`, loads `https://politidex.fyi`, keeps external links outside the WebView, bundles a branded dark offline fallback (`mobile/www/index.html`).
- `native-app-bridge.js` — Auto-injected on all public pages via `scripts/pwa-build.mjs`; inert in regular browsers, active only inside the native shell (handles back button, deep links, offline banner, push token registration, and external browser redirect for paid membership).
- `netlify/functions/widget-feed.mts` (`GET /api/widget-feed`) — Public JSON feed for both home-screen widgets.
- `netlify/functions/push-devices.mts` (`POST/DELETE/GET /api/push/register`) + `netlify/functions/push-send.mts` (`POST /api/push/send`) + `netlify/lib/push-sender.mjs` — APNs & FCM server-side hooks backed by `pdx_push_devices`.
- `mobile/android/` — Full Android project including `PolitiDexWidgetProvider` home-screen widget, App Links, and brand icons/splashes.
- `mobile/ios/` — Full iOS project including `App.entitlements`, APNs delegate hooks, brand icons/splashes, and `mobile/ios/PolitiDexWidget/PolitiDexWidget.swift` WidgetKit extension.
- `.well-known/apple-app-site-association` & `.well-known/assetlinks.json` — Universal Links & Android App Links verification files.

---

## Step 1 — Enroll in Both Developer Accounts
1. **Apple Developer Program** ($99/year): enroll at https://developer.apple.com/programs/ (can take 24–48 hours for approval).
2. **Google Play Console** ($25 one-time): enroll at https://play.google.com/console/signup.

---

## Step 2 — Configure Push Notification Credentials (Netlify Env Vars)

### A. Apple Push Notifications (APNs — iOS)
1. In Apple Developer → **Certificates, Identifiers & Profiles → Identifiers**, register App ID `fyi.politidex.app` with **Push Notifications** and **Associated Domains** enabled.
2. Under **Keys**, create a new key with **Apple Push Notifications service (APNs)** enabled. Download `AuthKey_<KEY_ID>.p8` (save it somewhere safe; Apple only lets you download it once).
3. In **Netlify Dashboard → Site configuration → Environment variables**, add:
   - `APNS_KEY_ID` — 10-character Key ID
   - `APNS_TEAM_ID` — 10-character Apple Developer Team ID
   - `APNS_BUNDLE_ID` — `fyi.politidex.app`
   - `APNS_PRIVATE_KEY` — full contents of the `.p8` file
   - `APNS_ENV` — `production` (or `sandbox` for Xcode debug builds)

### B. Firebase Cloud Messaging (FCM — Android)
1. In Firebase Console (same Firebase project PolitiDex already uses), add an **Android app** with package name `fyi.politidex.app`.
2. Download `google-services.json` and place it at `mobile/android/app/google-services.json` (do **not** commit it; it is gitignored).
3. In Firebase Console → **Project Settings → Service accounts**, generate a private key JSON and set these Netlify env vars:
   - `FCM_PROJECT_ID` — Firebase `project_id`
   - `FCM_CLIENT_EMAIL` — service account `client_email`
   - `FCM_PRIVATE_KEY` — service account `private_key`

---

## Step 3 — Update Deep Link Verification Files
1. Edit `.well-known/apple-app-site-association`: replace `REPLACE_WITH_APPLE_TEAM_ID` with your 10-character Apple Team ID.
2. Edit `.well-known/assetlinks.json`: replace `REPLACE_WITH_RELEASE_KEYSTORE_SHA256_FINGERPRINT` with the SHA-256 certificate fingerprint from Google Play Console → **Setup → App signing**.

---

## Step 4 — Build & Submit Android (Google Play)
1. Generate a release keystore (keep it safe & backed up):
   ```bash
   keytool -genkey -v -keystore politidex-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias politidex
   ```
2. Place `google-services.json` in `mobile/android/app/`.
3. Build a signed release App Bundle (`.aab`):
   ```bash
   cd mobile && npm install && npx cap sync android
   cd android && ./gradlew bundleRelease
   ```
4. Upload `mobile/android/app/build/outputs/bundle/release/app-release.aab` to Google Play Console → **Testing → Internal testing**, test on an Android phone (including deep links, widget, and push), then promote to Production.

---

## Step 5 — Build & Submit iOS (App Store / TestFlight)
*Requires a Mac with Xcode (or a macOS CI runner like GitHub Actions `macos-latest` / Codemagic).*
1. Run:
   ```bash
   cd mobile && npm install && npx cap sync ios && npx cap open ios
   ```
2. In Xcode, select the `App` target → **Signing & Capabilities**:
   - Choose your Apple Developer Team.
   - Verify **Push Notifications** and **Associated Domains** (`applinks:politidex.fyi`) are present.
3. Attach the WidgetKit extension:
   - **File → New → Target → Widget Extension** named `PolitiDexWidget` (bundle ID `fyi.politidex.app.PolitiDexWidget`, uncheck "Include Configuration App Intent").
   - Replace the generated Swift file with `mobile/ios/PolitiDexWidget/PolitiDexWidget.swift`.
4. **Product → Archive → Distribute App → App Store Connect** (TestFlight first, then App Store submission).
5. **App Store Review Notes:**
   > PolitiDex is a free, non-partisan political accountability ledger. Free accounts ("Join the People") sign in directly in-app. Optional paid supporter memberships are handled exclusively on our external website (politidex.fyi) in Safari; the app contains no in-app purchases.
