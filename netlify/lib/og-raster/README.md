# og-raster

Vendored pieces used to turn a `/share-og` SVG into a 1200×630 PNG.

- `vendor/` is `@resvg/resvg-wasm` 2.6.2 (Mozilla Public License 2.0). See `vendor/LICENSE`.
- `fonts/` holds the three faces the card SVG names — Bebas Neue, Barlow, and
  Barlow Condensed — each under the SIL Open Font License 1.1 (`OFL-*.txt` in
  that folder). They were copied from the [google/fonts](https://github.com/google/fonts)
  `ofl/bebasneue`, `ofl/barlow` and `ofl/barlowcondensed` trees.

They are checked in so a Netlify Function can paint the card without a
runtime install or system fonts.
