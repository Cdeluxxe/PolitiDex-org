// Automated tests for Phase 2 native mobile app wrapper, bridge, widget feed, and push hooks.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 1. Verify .well-known deep link configs are valid JSON and target fyi.politidex.app
const aasa = JSON.parse(fs.readFileSync(path.join(root, ".well-known/apple-app-site-association"), "utf8"));
assert.ok(Array.isArray(aasa.applinks?.details) && aasa.applinks.details.length === 1);
assert.ok(aasa.applinks.details[0].components.some((c) => c["/"] === "/p/*"));
assert.ok(aasa.applinks.details[0].components.some((c) => c["/"] === "/issue*"));

const assetlinks = JSON.parse(fs.readFileSync(path.join(root, ".well-known/assetlinks.json"), "utf8"));
assert.equal(assetlinks[0].target.package_name, "org.politidex.app");

// 2. Verify native-app-bridge.js is inert in regular web browsers and active in Capacitor
const bridgeSrc = fs.readFileSync(path.join(root, "native-app-bridge.js"), "utf8");
const webWin = { location: { pathname: "/", search: "", hash: "" } };
vm.runInNewContext(bridgeSrc, { window: webWin, document: { documentElement: { classList: { add() {} }, setAttribute() {} } }, URL });
assert.equal(webWin.__pdxNative.isNative(), false);
assert.equal(webWin.__pdxNative.platform(), "web");
assert.equal(webWin.__pdxNative.normalizeDeepLinkPath("https://politidex.fyi/p/mike_lee"), "/p/mike_lee");
assert.equal(webWin.__pdxNative.normalizeDeepLinkPath("politidex://p/mike_lee"), "/p/mike_lee");
assert.equal(webWin.__pdxNative.normalizeDeepLinkPath("https://evil.example/p/mike_lee"), null);

let openedUrl = null;
const nativeWin = {
  location: { pathname: "/p/mike_lee", search: "", hash: "", assign() {} },
  history: { back() {} },
  addEventListener() {},
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => "android",
    Plugins: {
      Browser: { open: async ({ url }) => { openedUrl = url; } },
      App: { addListener() {} },
      PushNotifications: { addListener() {}, checkPermissions: async () => ({ receive: "prompt" }) },
      Network: { getStatus: async () => ({ connected: true }), addListener() {} },
      StatusBar: { setBackgroundColor() {}, setStyle() {} },
      SplashScreen: { hide: async () => {} },
    },
  },
};
vm.runInNewContext(bridgeSrc, {
  window: nativeWin,
  document: { readyState: "complete", documentElement: { classList: { add() {} }, setAttribute() {} } },
  URL,
});
assert.equal(nativeWin.__pdxNative.isNative(), true);
assert.equal(nativeWin.__pdxNative.platform(), "android");
await nativeWin.__pdxNative.openWebsiteMembership("https://checkout.stripe.com/c/pay/test");
assert.equal(openedUrl, "https://checkout.stripe.com/c/pay/test");

// 3. Verify pwa-install.js suppresses web install prompt inside native Capacitor shell
const pwaInstallSrc = fs.readFileSync(path.join(root, "pwa-install.js"), "utf8");
assert.match(pwaInstallSrc, /isNativePlatform/);

// 4. Verify paid membership checkout routes to external browser inside native shell (no IAP)
for (const file of ["me-membership.js", "district-composer.js"]) {
  const src = fs.readFileSync(path.join(root, file), "utf8");
  assert.match(src, /__pdxNative.openWebsiteMembership/, `${file} must redirect paid checkout externally in native app`);
}

// 5. Verify push-sender.mjs config status and dry-run batch
const { pushConfigStatus, sendPushBatch } = await import("../netlify/lib/push-sender.mjs");
const cfg = pushConfigStatus({});
assert.equal(cfg.apns.configured, false);
assert.equal(cfg.fcm.configured, false);
assert.deepEqual(cfg.apns.missing, ["APNS_KEY_ID", "APNS_TEAM_ID", "APNS_PRIVATE_KEY"]);
assert.deepEqual(cfg.fcm.missing, ["FCM_PROJECT_ID", "FCM_CLIENT_EMAIL", "FCM_PRIVATE_KEY"]);

const dry = await sendPushBatch(
  [{ platform: "ios", token: "a".repeat(64) }, { platform: "android", token: "b".repeat(64) }],
  { title: "Test", body: "Ledger update", url: "https://politidex.fyi/changes" },
  { env: {}, dryRun: true }
);
assert.equal(dry.ok, true);
assert.equal(dry.targeted, 2);

const unconfigured = await sendPushBatch(
  [{ platform: "ios", token: "a".repeat(64) }],
  { title: "Test", body: "Ledger update" },
  { env: {}, dryRun: false }
);
assert.equal(unconfigured.skipped, 1);
assert.equal(unconfigured.failed, 0);

// 6. Verify mobile Capacitor config, widgets, and SETUP.md exist
const cap = JSON.parse(fs.readFileSync(path.join(root, "mobile/capacitor.config.json"), "utf8"));
assert.equal(cap.appId, "fyi.politidex.app");
assert.equal(cap.server.url, "https://politidex.fyi");
assert.ok(fs.existsSync(path.join(root, "mobile/android/app/src/main/java/fyi/politidex/app/PolitiDexWidgetProvider.java")));
assert.ok(fs.existsSync(path.join(root, "mobile/ios/PolitiDexWidget/PolitiDexWidget.swift")));
assert.ok(fs.existsSync(path.join(root, "mobile/SETUP.md")));

// 7. Verify guarded SQL migration exists
const mig = fs.readFileSync(path.join(root, "netlify/database/migrations/20270101001185_pdx_push_devices.sql"), "utf8");
assert.match(mig, /CREATE TABLE IF NOT EXISTS pdx_push_devices/);

console.log("test-native-app: all checks passed!");
