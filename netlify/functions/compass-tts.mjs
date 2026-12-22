// Compass live-reply voice: speaks dynamic chat replies in the SAME warm male
// neural voice as the pre-rendered intro / handoff / tour clips
// (en-US-AndrewNeural). Before this, live replies used the browser's built-in
// speechSynthesis, which on phones is often silent (mobile browsers refuse
// speech that starts after an async reply lands, outside the tap) or falls
// back to a female system voice.
//
//   GET /api/compass-tts?text=...   -> audio/mpeg (Andrew), cached at the CDN
//
// Uses the same Microsoft Edge read-aloud service that rendered the clips
// (scripts regenerated assets/compass-audio/*.mp3 with edge-tts,
// voice en-US-AndrewNeural, 24 kHz / 48 kbps mono MP3).
import crypto from "node:crypto";
import tls from "node:tls";
import { secMsGecV2 } from "../lib/compass-tts-drm.mjs";

const TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const HOST = "speech.platform.bing.com";
const VOICE = "en-US-AndrewNeural";
const MAX_CHARS = 900;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";

function secMsGec() {
  let ticks = Date.now() / 1000 + 11644473600;
  ticks -= ticks % 300;
  ticks *= 1e9 / 100;
  return crypto.createHash("sha256").update(ticks.toFixed(0) + TOKEN, "ascii").digest("hex").toUpperCase();
}
const hex32 = () => crypto.randomUUID().replace(/-/g, "");

function escapeXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function encodeFrame(opcode, payload) {
  const len = payload.length;
  let head;
  if (len < 126) { head = Buffer.alloc(2); head[1] = 0x80 | len; }
  else if (len < 65536) { head = Buffer.alloc(4); head[1] = 0x80 | 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(len), 2); }
  head[0] = 0x80 | opcode;
  const mask = crypto.randomBytes(4);
  const out = Buffer.alloc(len);
  for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i % 4];
  return Buffer.concat([head, mask, out]);
}

export function synthesizeAndrew(text, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const path = "/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=" + TOKEN +
      "&ConnectionId=" + hex32() + "&Sec-MS-GEC=" + secMsGecV2() + "&Sec-MS-GEC-Version=2-143.0.3650.75";
    const key = crypto.randomBytes(16).toString("base64");
    const sock = tls.connect({ host: HOST, port: 443, servername: HOST });
    let buf = Buffer.alloc(0);
    let upgraded = false;
    let fragOp = 0;
    let frag = [];
    const audio = [];
    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { sock.destroy(); } catch {}
      const out = Buffer.concat(audio);
      if (err && !out.length) reject(err);
      else if (!out.length) reject(new Error("no audio"));
      else resolve(out);
    };
    const timer = setTimeout(() => finish(new Error("tts timeout")), timeoutMs);
    const send = (s) => sock.write(encodeFrame(1, Buffer.from(s, "utf8")));

    sock.on("secureConnect", () => {
      sock.write(
        "GET " + path + " HTTP/1.1\r\nHost: " + HOST + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
        "Sec-WebSocket-Key: " + key + "\r\nSec-WebSocket-Version: 13\r\n" +
        "User-Agent: " + UA + "\r\nOrigin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold\r\n" +
        "Pragma: no-cache\r\nCache-Control: no-cache\r\nAccept-Language: en-US,en;q=0.9\r\n" +
        "Cookie: muid=" + crypto.randomBytes(16).toString("hex").toUpperCase() + ";\r\n\r\n");
    });

    function onMessage(op, data) {
      if (op === 2) {
        if (data.length < 2) return;
        const hl = data.readUInt16BE(0);
        const header = data.subarray(2, 2 + hl).toString("utf8");
        if (/Path:audio/i.test(header)) audio.push(data.subarray(2 + hl));
        return;
      }
      const s = data.toString("utf8");
      if (s.includes("Path:turn.end")) {
        try { sock.write(encodeFrame(8, Buffer.from([0x03, 0xe8]))); } catch {}
        finish();
      }
    }

    function parseFrames() {
      for (;;) {
        if (buf.length < 2) return;
        const fin = (buf[0] & 0x80) !== 0;
        const op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (op === 8) { finish(new Error("closed by service")); return; }
        if (op === 9) { try { sock.write(encodeFrame(10, payload)); } catch {} continue; }
        if (op === 10) continue;
        if (op === 0) frag.push(payload);
        else { fragOp = op; frag = [payload]; }
        if (fin) { onMessage(fragOp, Buffer.concat(frag)); frag = []; }
      }
    }

    sock.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      if (!upgraded) {
        const i = buf.indexOf("\r\n\r\n");
        if (i === -1) return;
        const status = buf.subarray(0, i).toString("utf8").split("\r\n")[0];
        if (!/ 101 /.test(status)) { finish(new Error("upgrade failed: " + status)); return; }
        upgraded = true;
        buf = buf.subarray(i + 4);
        const ts = new Date().toString();
        send("X-Timestamp:" + ts + "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n" +
          '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n');
        send("X-RequestId:" + hex32() + "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + ts + "Z\r\nPath:ssml\r\n\r\n" +
          "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='" + VOICE +
          "'><prosody pitch='+0Hz' rate='+0%' volume='+0%'>" + escapeXml(text) + "</prosody></voice></speak>");
      }
      parseFrames();
    });
    sock.on("error", (e) => finish(e));
    sock.on("close", () => finish(new Error("socket closed")));
  });
}

export function cleanTtsText(raw) {
  let t = String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (t.length > MAX_CHARS) t = t.slice(0, MAX_CHARS);
  return t;
}

export default async (req) => {
  if (req.method !== "GET" && req.method !== "POST") return new Response("method not allowed", { status: 405 });
  let text = "";
  try {
    const u = new URL(req.url);
    text = u.searchParams.get("text") || "";
    if (!text && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      text = (b && b.text) || "";
    }
  } catch {}
  text = cleanTtsText(text);
  if (!text) return new Response("missing text", { status: 400 });
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const mp3 = await synthesizeAndrew(text);
      return new Response(mp3, {
        status: 200,
        headers: {
          "content-type": "audio/mpeg",
          "cache-control": "public, max-age=86400, s-maxage=604800",
          "x-compass-voice": VOICE,
        },
      });
    } catch (e) { lastErr = e; }
  }
  return new Response("tts unavailable: " + (lastErr && lastErr.message ? lastErr.message : "error"), { status: 502, headers: { "cache-control": "no-store" } });
};

export const config = { path: "/api/compass-tts" };
