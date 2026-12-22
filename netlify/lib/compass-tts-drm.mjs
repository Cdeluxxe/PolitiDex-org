// Sec-MS-GEC token for the Microsoft Edge read-aloud voice service, ported from
// edge-tts 7.4.2 (edge_tts/drm.py, generate_sec_ms_gec_v2). The older plain
// SHA-256 token is now rejected with 403.
const TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const M = 0xffffffffn;
const K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
].map(BigInt);
const BLOCK_K = [...K.slice(0, 14), 0xc9dc06a7n, ...K.slice(15)];
const SIG0_ADJ = 0x059c0b80n, SIG1_ADJ = 0x000b92c0n;
const INITIAL = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19].map(BigInt);
const STATE = [0xfd9fbea2,0x91243ce7,0xbe499094,0xcd2e1e0a,0x6c006f49,0x04bd35ab,0xfeb0a7e4,0x03effbd2].map(BigInt);
const SCHEDULE = [0xeb24bf9e,0x1558691f,0xa0c09ee2,0x0cfa32ba,0xa622ee8c,0xd1dd9491,0xc0dd25a0,0xf9e70ab6,0xf0c31573,0x7058ce4e,0x7188e606,0x00e5ab33,0xd258b060,0x72766564].map(BigInt);
const SHA_ADJ = 0xc9dc06a7n;
const CS = [
  [0xe82e91b1,0xb32700d0],[0x44de24c6,0x88dff51d],[0x3beb65bc,0x29514038],[0xc89c5933,0xb328cbdf],[0x8d1ec211,0xd405b4d5],[0x314ef5d5,0x26e55f3c],[0xe92491b1,0x607801c6],
  [0xf0a5b9d5,0x82b2c1fb],[0x06064cf3,0xfa51a3da],[0xda79fa60,0x207cc464],[0xbed20560,0x3c3c74f3],[0x89f9c9f8,0xd2d14b61],[0x35fa38c6,0xbb04a2c1],[0xcb49e3c6,0xc5626167],
].map(([a, b]) => [BigInt(a), BigInt(b)]);
const m32 = (x) => x & M;
const rol16 = (v) => { v &= M; return ((v << 16n) | (v >> 16n)) & M; };
const sig0 = (v) => ((v >> 7n) ^ (v << 25n) ^ (v >> 18n) ^ (v << 14n) ^ (v >> 3n)) & M;
const sig1 = (v) => ((v >> 17n) ^ (v << 15n) ^ (v >> 19n) ^ (v << 13n) ^ (v >> 10n)) & M;
const REP = 0x100000001n;
const rotr = (x, n) => (x * REP) >> BigInt(n);
const be32 = (buf, o) => BigInt(buf.readUInt32BE(o));

function rounds(state, words, first) {
  let [a, b, c, d, e, f, g, h] = state;
  const C = first === 14 ? BLOCK_K : K;
  for (let i = first; i < 64; i++) {
    const t1 = h + ((rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) & M) + (g ^ (e & (f ^ g))) + C[i] + words[i];
    const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) & M) + ((a & b) | (c & (a | b)));
    h = g; g = f; f = e; e = m32(d + t1); d = c; c = b; b = a; a = m32(t1 + t2);
  }
  return [a, b, c, d, e, f, g, h];
}
function expand(words, from) {
  for (let i = from; i < 64; i++) {
    const x = words[i - 2], y = words[i - 15];
    const s1 = (x >> 17n) ^ (x << 15n) ^ (x >> 19n) ^ (x << 13n) ^ (x >> 10n);
    const s0 = (y >> 7n) ^ (y << 25n) ^ (y >> 18n) ^ (y << 14n) ^ (y >> 3n);
    words.push(m32(s1 + words[i - 7] + s0 + words[i - 16]));
  }
}
function sha256Init(data) {
  const words = new Array(14).fill(0n);
  words.push(BigInt(data.readUIntBE(0, 3)));
  words.push(be32(data, 3));
  for (let i = 16; i < 30; i++) {
    let v = SCHEDULE[i - 16];
    if (i - 2 >= 14) v += i === 16 ? (sig1(words[i - 2]) ^ SIG1_ADJ) : sig1(words[i - 2]);
    if (i - 7 >= 14) v += words[i - 7];
    if (i - 15 >= 14) v += i === 29 ? (sig0(words[i - 15]) ^ SIG0_ADJ) : sig0(words[i - 15]);
    words.push(m32(v));
  }
  words.push(m32(sig1(words[28]) + words[23] + sig0(words[15]) + words[14] + SHA_ADJ - K[14]));
  expand(words, 31);
  const w = rounds(STATE, words, 14);
  return INITIAL.map((x, i) => m32(x + w[i]));
}
function sha256Digest(data) {
  const length = 57 + data.length;
  const padLen = (55 - length) % 64 < 0 ? ((55 - length) % 64) + 64 : (55 - length) % 64;
  const body = data.subarray(7);
  const padded = Buffer.concat([body, Buffer.from([0x80]), Buffer.alloc(padLen)]);
  const lb = Buffer.alloc(8);
  lb.writeBigUInt64BE(BigInt(length * 8));
  const all = Buffer.concat([padded, lb]);
  let state = sha256Init(data);
  for (let off = 0; off < all.length; off += 64) {
    const words = [];
    for (let i = 0; i < 16; i++) words.push(be32(all, off + i * 4));
    expand(words, 16);
    const w = rounds(state, words, 0);
    state = state.map((x, i) => m32(x + w[i]));
  }
  const out = Buffer.alloc(32);
  state.forEach((x, i) => out.writeUInt32BE(Number(x), i * 4));
  return out;
}
function wordsLe4Even(data) {
  const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
  const words = [];
  for (let i = 0; i < padded.length; i += 4) words.push(BigInt(padded.readUInt32LE(i)));
  if (words.length % 2) words.push(0n);
  return words;
}
function cs64(data, digest) {
  let keyA = BigInt(digest.readUInt32LE(0)) | 1n;
  let keyB = BigInt(digest.readUInt32LE(4)) | 1n;
  const fA = (keyA * 0x82893933n) & M, fB = (keyB * 0x82893933n) & M;
  const terms = [], offsets = [];
  CS.forEach(([ca, cb], i) => { terms.push((ca * (i % 2 === 0 ? fA : fB)) & M); offsets.push(cb); });
  wordsLe4Even(Buffer.concat([Buffer.from([0]), data])).forEach((word, index) => {
    let term = word * (index % 2 === 0 ? keyA : keyB);
    let offset = rol16(word) * (index % 2 === 0 ? 0xef0569fbn : 0xc31713dbn);
    if (index === 0) { term += 0xf2f90b1an * fA; offset += 0x0b1a0000n; }
    terms.push(term & M);
    offsets.push(offset & M);
  });
  let swapAcc = 0n, swapLast = 0n, state = 0n, acc = 0n;
  for (let i = 0; i < terms.length; i += 2) {
    const x = terms[i], y = terms[i + 1];
    let t = rol16((offsets[i] + x) & M);
    let q = (t * 0x76f50f34n) & M;
    swapAcc += (rol16(q) * 0xc3efea97n + q) & M;
    t = rol16((offsets[i + 1] + y) & M);
    q = (t * 0x1881ce3cn) & M;
    swapLast = (rol16(q) * 0x35bd1ec9n + q) & M;
    swapAcc = (swapAcc + swapLast) & M;
    state = (state * keyA + x) & M;
    state = (rol16(state) * 0xcf98b111n) & M;
    state = (rol16(state) * 0x87085b9fn) & M;
    state = (rol16(state) * 0x12ceb96dn) & M;
    state = (rol16(state) * 0x257e1d83n) & M;
    acc += state;
    t = (state * keyB + y) & M;
    t = (rol16(t) * 0xa27416f5n) & M;
    t = (rol16(t) * 0xd38396ffn) & M;
    state = (rol16((rol16(t) * 0x7c932b89n) & M) * 0xbfa49f69n) & M;
    acc = (acc + state) & M;
  }
  return [swapLast ^ state, swapAcc ^ acc].map((x) => x & M);
}

export function secMsGecV2(unixSeconds = Date.now() / 1000) {
  let ticks = Math.floor(unixSeconds) + 11644473600;
  ticks -= ticks % 300;
  const win = BigInt(ticks) * 10000000n;
  const data = Buffer.from(win.toString() + TOKEN, "ascii");
  const digest = sha256Digest(data);
  const [w0, w1] = cs64(data, digest);
  const cs = Buffer.alloc(8);
  cs.writeUInt32LE(Number(w0), 0);
  cs.writeUInt32LE(Number(w1), 4);
  return cs.toString("hex").toUpperCase() + "-" + digest.toString("hex").toUpperCase();
}
