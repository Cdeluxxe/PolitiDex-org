// Push notification sender for PolitiDex native apps (iOS APNs + Android FCM HTTP v1).
// Uses Node built-in crypto + http2 + fetch (zero extra dependencies).
// Credential env vars (configure in Netlify Dashboard once Apple & Google Play accounts exist):
//   iOS (APNs):
//     APNS_KEY_ID      — 10-char Key ID from Apple Developer Certificates, Identifiers & Profiles
//     APNS_TEAM_ID     — 10-char Apple Developer Team ID
//     APNS_BUNDLE_ID   — Bundle identifier (default: fyi.politidex.app)
//     APNS_PRIVATE_KEY — Contents of AuthKey_<KEY_ID>.p8 (newlines or literal \n)
//     APNS_ENV         — "production" (default) or "sandbox"
//   Android (FCM HTTP v1):
//     FCM_PROJECT_ID   — Firebase project ID
//     FCM_CLIENT_EMAIL — Firebase service account client_email
//     FCM_PRIVATE_KEY  — Firebase service account private_key (newlines or literal \n)

import crypto from "node:crypto";
import http2 from "node:http2";

function normPem(raw) {
  return typeof raw === "string" ? raw.replace(/\\n/g, "\n").trim() : "";
}

function b64url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function pushConfigStatus(env = process.env) {
  const apnsMissing = [];
  if (!env.APNS_KEY_ID) apnsMissing.push("APNS_KEY_ID");
  if (!env.APNS_TEAM_ID) apnsMissing.push("APNS_TEAM_ID");
  if (!env.APNS_PRIVATE_KEY) apnsMissing.push("APNS_PRIVATE_KEY");

  const fcmMissing = [];
  if (!env.FCM_PROJECT_ID) fcmMissing.push("FCM_PROJECT_ID");
  if (!env.FCM_CLIENT_EMAIL) fcmMissing.push("FCM_CLIENT_EMAIL");
  if (!env.FCM_PRIVATE_KEY) fcmMissing.push("FCM_PRIVATE_KEY");

  return {
    apns: {
      configured: apnsMissing.length === 0,
      bundleId: env.APNS_BUNDLE_ID || "fyi.politidex.app",
      environment: env.APNS_ENV === "sandbox" ? "sandbox" : "production",
      missing: apnsMissing,
    },
    fcm: {
      configured: fcmMissing.length === 0,
      projectId: env.FCM_PROJECT_ID || null,
      missing: fcmMissing,
    },
  };
}

export function buildApnsJwt(env = process.env, nowSec = Math.floor(Date.now() / 1000)) {
  const header = b64url(JSON.stringify({ alg: "ES256", kid: env.APNS_KEY_ID }));
  const claims = b64url(JSON.stringify({ iss: env.APNS_TEAM_ID, iat: nowSec }));
  const signingInput = `${header}.${claims}`;
  const signer = crypto.createSign("SHA256");
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign({ key: normPem(env.APNS_PRIVATE_KEY), dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${b64url(sig)}`;
}

export async function sendApnsPush(deviceToken, notification, env = process.env) {
  const cfg = pushConfigStatus(env).apns;
  if (!cfg.configured) {
    return { ok: false, skipped: true, platform: "ios", reason: "apns_not_configured", missing: cfg.missing };
  }
  const host = cfg.environment === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const jwt = buildApnsJwt(env);
  const payload = JSON.stringify({
    aps: {
      alert: {
        title: String(notification.title || "PolitiDex"),
        body: String(notification.body || ""),
      },
      sound: "default",
    },
    url: notification.url || "https://politidex.fyi/",
    ...(notification.data || {}),
  });

  return new Promise((resolve) => {
    const client = http2.connect(host);
    client.on("error", (err) => {
      client.close();
      resolve({ ok: false, platform: "ios", status: 0, error: err.message });
    });
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${encodeURIComponent(deviceToken)}`,
      authorization: `bearer ${jwt}`,
      "apns-topic": cfg.bundleId,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    let status = 0;
    let body = "";
    req.on("response", (headers) => {
      status = Number(headers[":status"] || 0);
    });
    req.setEncoding("utf8");
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      client.close();
      resolve({ ok: status >= 200 && status < 300, platform: "ios", status, body: body || undefined });
    });
    req.on("error", (err) => {
      client.close();
      resolve({ ok: false, platform: "ios", status: 0, error: err.message });
    });
    req.end(payload);
  });
}

async function getFcmAccessToken(env = process.env, fetchImpl = fetch) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: env.FCM_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const signingInput = `${header}.${claims}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign(normPem(env.FCM_PRIVATE_KEY));
  const assertion = `${signingInput}.${b64url(sig)}`;

  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `oauth_http_${res.status}`);
  }
  return data.access_token;
}

export async function sendFcmPush(deviceToken, notification, env = process.env, fetchImpl = fetch) {
  const cfg = pushConfigStatus(env).fcm;
  if (!cfg.configured) {
    return { ok: false, skipped: true, platform: "android", reason: "fcm_not_configured", missing: cfg.missing };
  }
  try {
    const accessToken = await getFcmAccessToken(env, fetchImpl);
    const dataMap = { url: String(notification.url || "https://politidex.fyi/") };
    if (notification.data && typeof notification.data === "object") {
      for (const [k, v] of Object.entries(notification.data)) {
        dataMap[k] = String(v);
      }
    }
    const res = await fetchImpl(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: deviceToken,
            notification: {
              title: String(notification.title || "PolitiDex"),
              body: String(notification.body || ""),
            },
            data: dataMap,
            android: {
              priority: "high",
              notification: { click_action: "FLUTTER_NOTIFICATION_CLICK", channel_id: "politidex_ledger" },
            },
          },
        }),
      }
    );
    const text = await res.text();
    return { ok: res.ok, platform: "android", status: res.status, body: text || undefined };
  } catch (err) {
    return { ok: false, platform: "android", status: 0, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function sendPushBatch(devices, notification, opts = {}) {
  const env = opts.env || process.env;
  const dryRun = !!opts.dryRun;
  const status = pushConfigStatus(env);
  const results = [];
  for (const d of devices) {
    if (dryRun) {
      results.push({ ok: true, dryRun: true, platform: d.platform, tokenPrefix: String(d.token).slice(0, 10) });
      continue;
    }
    if (d.platform === "ios") {
      results.push(await sendApnsPush(d.token, notification, env));
    } else if (d.platform === "android") {
      results.push(await sendFcmPush(d.token, notification, env, opts.fetchImpl || fetch));
    }
  }
  const sent = results.filter((r) => r.ok && !r.dryRun).length;
  const skipped = results.filter((r) => r.skipped).length;
  const failed = results.filter((r) => !r.ok && !r.skipped).length;
  return {
    ok: failed === 0,
    dryRun,
    configured: { apns: status.apns.configured, fcm: status.fcm.configured },
    missing: { apns: status.apns.missing, fcm: status.fcm.missing },
    targeted: devices.length,
    sent,
    skipped,
    failed,
    results,
  };
}
