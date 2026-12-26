# Sources of the Countries Bank
The `import-bank countries` action of [devops.py](../../scripts/devops.py) generates this bank.
Change the source project and run the action again; never edit these files by hand.

- Source: [country-study-help](https://github.com/gpellicciotta/country-study-help), commit `1f78975872953b774c6fb085f7e982b269344fba`.
- Imported on 2026-12-26.

## Country Data
The names, capitals, regions, and tags come from `data/world-countries.json` of the source project.
The source project is under the MIT license.
Its data set comes from [REST Countries](https://restcountries.com/) version 3.1.
The source project added the Wikipedia links and the Dutch and Italian capitals from Wikipedia.
The [REST Countries project](https://gitlab.com/restcountries/restcountries) is under the Mozilla Public License 2.0.
The REST Countries site names no separate license for its data.
The bank keeps only facts: names, capitals, and regions.
- An item with several capitals keeps the first one.
- Each item keeps the English Wikipedia link of the source as its `source`.

## Facts Not Checked One by One
The facts come from the data set and were not checked one by one.
A quiz generated from this bank needs only the source link of each question, as `AGENTS.md` states.

## Flags
`media/flags/` holds the SVG files of `img/flags/4x3/` in the source project.
They come from [flag-icons](https://github.com/lipis/flag-icons), under the MIT license that follows.

```text
The MIT License (MIT)

Copyright (c) 2013 Panayiotis Lipiridis

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Left-Out Flags
A flag question needs one correct answer, so no two items show the same flag.
These items keep their name and capital but have no flag:
- `bl` shows the flag of `fr`.
- `bv` shows the flag of `no`.
- `gf` shows the flag of `fr`.
- `gp` shows the flag of `fr`.
- `hm` shows the flag of `au`.
- `mf` shows the flag of `fr`.
- `pm` shows the flag of `fr`.
- `re` shows the flag of `fr`.
- `sh` shows the flag of `gb`.
- `sj` shows the flag of `no`.
- `wf` shows the flag of `fr`.
- `yt` shows the flag of `fr`.

## Maps
`media/maps/` holds the SVG locator maps of `img/maps/` in the source project, shrunk to WebP images.
Each image is 600 pixels wide, rendered by [sharp](https://sharp.pixelplumbing.com/) at quality 80.
The maps come from [Wikimedia Commons](https://commons.wikimedia.org/), as used on Wikipedia.
The source project records no author or license per map file.
[Commons accepts](https://commons.wikimedia.org/wiki/Commons:Licensing) only free licenses and the public domain.
The maps checked on Commons are under Creative Commons Attribution-Share Alike 3.0 Unported:
- [Belgium (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Belgium_(orthographic_projection).svg).
- [Azerbaijan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Azerbaijan_(orthographic_projection).svg), also under the GFDL.
- [Liechtenstein in Europe.svg](https://commons.wikimedia.org/wiki/File:Liechtenstein_in_Europe.svg).

The other maps were not checked one by one.
A shrunk image of a share-alike map keeps the license of its map.

## Left-Out Maps
These items have no map:
- `yt` has a map file that shows a coat of arms, not a map.
