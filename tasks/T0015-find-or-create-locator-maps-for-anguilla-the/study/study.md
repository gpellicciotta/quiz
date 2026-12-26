# Study: a Map of Any Country From Free Data
This study looks for a repeatable way to draw a locator map of every country and territory.
A working prototype drew all 249 maps of the `countries` bank on 2026-12-26.

## Recommendation
Draw the maps with our own code from [Natural Earth](https://www.naturalearthdata.com/) version 5.1.2.
- The data is in the public domain, and a credit is optional.
- It covers all 249 codes of the bank.
- One script builds a compact world file; a second script draws the maps from it without network access.

## Data Sources Compared
- Natural Earth: [public domain](https://www.naturalearthdata.com/about/terms-of-use/), with variants for disputed borders. Chosen.
- [OpenStreetMap](https://www.openstreetmap.org/copyright): more detail, but it needs a credit, and changed data must stay under the ODbL.
- [geoBoundaries](https://www.geoboundaries.org/): needs a visible credit, and each boundary has its own source license.
- [GADM](https://gadm.org/license.html): forbids redistribution and commercial use without permission. Rejected.
- [world-atlas](https://github.com/topojson/world-atlas): Natural Earth 4.1.0 as an npm package, archived. It has countries only, without units such as Mayotte.

## Findings About Natural Earth
- The standard layer lacks 11 of the 249 codes, including Mayotte, and gives Crimea to Russia.
- The ISO layer has all codes except Kosovo, but cuts out disputed areas: Guyana keeps 25% of its area.
- The `deu` variant keeps countries whole, with Ukraine including Crimea, and Western Sahara and Kosovo apart.
- The prototype uses the `deu` variant, plus the ISO layer for 11 territories and their parent countries.
- The Golan Heights belong to no country in this combination and stay neutral land.

## Design
[designs.webp](designs.webp) compares a globe (rows 1 and 3) with a region map (rows 2 and 4).
The region map won, because small countries stay recognizable among their neighbors.
- The window grows with the country and starts at 4,200 km wide; very large countries get the whole globe.
- The window also grows until enough other land is visible, for islands far from any coast.
- A small globe shows where the region lies.
- A magnifier shows the shape of a tiny country, and a ring marks a scattered island group.
- The map contains no text, so it cannot give the answer away.

[examples.webp](examples.webp) shows twelve difficult cases, and [all-maps.webp](all-maps.webp) shows all 249 maps.

## Measurements
- All 249 maps take 4.26 MB as WebP of 600 by 450 pixels; the largest takes 30 KB.
- A full run takes about two minutes, and two runs gave identical files.
- The world file takes 6.4 MB, or 2.1 MB compressed.
- No two maps are the same image.
- Apart from tiny territories, every area is within 0.7 to 1.4 times the area in the country-study-help data.
- That data has wrong coordinate signs for some southern and western places, such as Bouvet Island.

## Limits
- The outlines of the smallest states are coarse: Monaco is drawn at 19 km², while it measures 2 km².
- Vatican City has no usable shape, so it gets a dot and a ring.
- The ring around Mauritius also touches Madagascar.
- Borders follow one view on disputes; another Natural Earth variant changes that.

## Repeating It
Run the scripts in a folder with `d3-geo`, `topojson-client`, `topojson-server`, `topojson-simplify`, and `sharp`.
Put these layers of the tag `v5.1.2` of [natural-earth-vector](https://github.com/nvkelso/natural-earth-vector) in `ne/geojson/`:
- `ne_10m_admin_0_countries_deu.geojson`
- `ne_10m_admin_0_countries_iso.geojson`
- `ne_10m_land.geojson`

```bash
node prepare.mjs
node check.mjs {{country-study-help}}/data/world-countries.json
node render.mjs region all
node render.mjs region be-only be
node verify.mjs
```

The scripts are prototypes; the project version still needs tests and the code style of this repository.
