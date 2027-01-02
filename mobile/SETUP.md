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
1. In Firebase Console (same Firebase project PolitiDex already uses), add an **Android app** with package name `org.politidex.app` (the Android applicationId; iOS keeps `fyi.politidex.app`).
2. Download `google-services.json` and place it at `mobile/android/app/google-services.json` (do **not** commit it; it is gitignored).
3. In Firebase Console → **Project Settings → Service accounts**, generate a private key JSON and set these Netlify env vars:
   - `FCM_PROJECT_ID` — Firebase `project_id`
   - `FCM_CLIENT_EMAIL` — service account `client_email`
   - `FCM_PRIVATE_KEY` — service account `private_key`

---

## Step 3 — Update Deep Link Verification Files
1. Edit `.well-known/apple-app-site-association`: replace `REPLACE_WITH_APPLE_TEAM_ID` with your 10-character Apple Team ID.
2. `.well-known/assetlinks.json` already lists Google Play's app signing certificate for `org.politidex.app` (read Jan 1, 2027 from the Play-signed universal APK of versionCode 5 with `apksigner verify --print-certs`). If the app signing key ever changes, replace that entry with the **app signing key certificate** SHA-256 from Google Play Console → **Setup → App signing** (or **Test and release → App integrity → App signing**). Google Play signs the apps delivered to users with this key. The second entry in `sha256_cert_fingerprints` is the upload certificate, for builds signed directly with the upload key; keep it when adding Google's certificate. Get the upload certificate fingerprint with `keytool -printcert -jarfile mobile/android/app/build/outputs/bundle/release/app-release.aab`.

---

## Step 4 — Build & Submit Android (Google Play)
Requires Java 21 and the Android SDK (`platforms;android-35` and `build-tools;34.0.0` or `build-tools;35.0.0`). Set `ANDROID_HOME` to the Android SDK directory.

1. Generate an **upload** keystore only if you don't already have one. Reuse the existing upload key for future releases, keep it outside the repository, and store a secure backup of both the keystore and its passwords:
   ```bash
   mkdir -p "$HOME/politidex-signing"
   keytool -genkeypair -storetype JKS -keystore "$HOME/politidex-signing/politidex-upload.jks" -keyalg RSA -keysize 2048 -validity 10000 -alias politidex-upload
   chmod 600 "$HOME/politidex-signing/politidex-upload.jks"
   ```
2. Create a `keystore.properties` file with the following keys, filling in your own values. Use an absolute path for `storeFile`; a relative path is resolved from `mobile/android/`. In Java properties files, escape backslashes (for example, use forward slashes for Windows paths).
   ```properties
   storeFile=/absolute/path/to/politidex-upload.jks
   storePassword=<keystore password>
   keyAlias=politidex-upload
   keyPassword=<key password>
   ```
   Restrict the file with `chmod 600 /path/to/keystore.properties`. Set `POLITIDEX_KEYSTORE_PROPERTIES` to its path, or place the file at `mobile/android/keystore.properties` as the fallback. Gradle uses the environment variable's path whenever that variable is set. Only release builds use this signing configuration. If the properties file does not exist, debug builds work as usual and release builds are unsigned, which keeps CI working without secrets. `*.jks`, `*.keystore`, and `keystore.properties` are gitignored under `mobile/`; never commit them.
3. To enable push notifications, place `google-services.json` in `mobile/android/app/`. This is optional: without it, the app still builds, but push notifications remain off.
4. Build a signed release App Bundle (`.aab`):
   ```bash
   export POLITIDEX_KEYSTORE_PROPERTIES=/path/to/keystore.properties
   cd mobile && npm ci && npx cap sync android
   cd android && ./gradlew bundleRelease
   jarsigner -verify app/build/outputs/bundle/release/app-release.aab
   ```
   The verification output should include `jar verified`. A self-signed upload certificate also produces a warning, which is expected.
5. Upload `mobile/android/app/build/outputs/bundle/release/app-release.aab` to Google Play Console → **Test and release → Testing → Closed testing** (or **Internal testing**), using Google Play App Signing. After the first upload, complete Step 3 with Google's app signing certificate, test on an Android phone (including deep links, widget, and push), then promote to Production. Increase `versionCode` in `mobile/android/app/build.gradle` for each subsequent upload.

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
