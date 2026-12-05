// Rasterise a share-og SVG to a 1200×630 PNG.
//
// Netlify's Image CDN will not convert SVG to PNG, and Facebook's scraper will
// not render an SVG og:image. The conversion therefore happens here, with a
// vendored copy of @resvg/resvg-wasm and the three card fonts (Bebas Neue,
// Barlow, Barlow Condensed) so glyph outlines travel with the function instead
// of depending on system fonts, which a Netlify function does not have.
//
// This module is Node-only (fs). The /share-og path is served by a regular
// Netlify Function rather than an Edge Function because Edge Functions are
// limited to 50 ms of CPU, which is not enough to init the wasm and paint a
// 1200×630 card.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initWasm, Resvg } from "./vendor/index.mjs";

const FONT_FILES = [
  "BebasNeue-Regular.ttf",
  "Barlow-Regular.ttf",
  "BarlowCondensed-Regular.ttf",
];

function rasterRoot(): string {
  // included_files in netlify.toml keeps this folder at its repo-relative path
  // from the site root, which is also process.cwd() in this repo's tests.
  const fromCwd = join(process.cwd(), "netlify/lib/og-raster");
  try {
    if (existsSync(join(fromCwd, "vendor/index_bg.wasm"))) return fromCwd;
  } catch { /* fall through */ }
  try {
    return dirname(fileURLToPath(import.meta.url));
  } catch { /* fall through */ }
  return fromCwd;
}

let ready: Promise<void> | null = null;
let fonts: Uint8Array[] | null = null;

async function ensure(): Promise<{ fonts: Uint8Array[] }> {
  if (!ready) {
    ready = (async () => {
      const root = rasterRoot();
      const wasm = readFileSync(join(root, "vendor/index_bg.wasm"));
      await initWasm(wasm);
      fonts = FONT_FILES.map((name) => new Uint8Array(readFileSync(join(root, "fonts", name))));
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
  if (!fonts || !fonts.length) throw new Error("share-og fonts failed to load");
  return { fonts };
}

export async function svgToPng(svg: string): Promise<Uint8Array> {
  const { fonts: fontBuffers } = await ensure();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1200 },
    font: {
      fontBuffers,
      defaultFontFamily: "Barlow",
      sansSerifFamily: "Barlow",
    },
    textRendering: 1,
  });
  const img = resvg.render();
  try {
    return img.asPng();
  } finally {
    try { img.free(); } catch { /* ignore */ }
    try { resvg.free(); } catch { /* ignore */ }
  }
}
