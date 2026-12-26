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
[Commons accepts](https://commons.wikimedia.org/wiki/Commons:Licensing) only free licenses and the public domain.
A shrunk image of a share-alike map keeps the license of its map.

## Map Credits
Each map was matched by its content with a version of the Commons file that this list names.
The authors and licenses are those on the page of that file on 2026-12-26.
- `ad`: [Andorra in Europe (zoomed).svg](https://commons.wikimedia.org/wiki/File:Andorra_in_Europe_%28zoomed%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ae`: [United Arab Emirates (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:United_Arab_Emirates_%28orthographic_projection%29.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `af`: [Afghanistan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Afghanistan_%28orthographic_projection%29.svg) by Shahid Parvez, [GFDL](https://www.gnu.org/copyleft/fdl.html).
- `ag`: [ATG orthographic.svg](https://commons.wikimedia.org/wiki/File:ATG_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `al`: [Europe-Albania.svg](https://commons.wikimedia.org/wiki/File:Europe-Albania.svg) by The Emirr, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `am`: [Armenia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Armenia_%28orthographic_projection%29.svg) by kentronhayastan, Ssolbergj, Public domain.
- `ao`: [Angola (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Angola_%28orthographic_projection%29.svg) by L'Américain, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `aq`: [Antarctica (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Antarctica_%28orthographic_projection%29.svg) by Heraldry, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `as`: [American Samoa on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:American_Samoa_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `at`: [EU-Austria (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Austria_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `au`: [Australia with AAT (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Australia_with_AAT_%28orthographic_projection%29.svg) by File:Australia (orthographic projection).svg: Ssolbergj / derivative work Roke, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `aw`: [Aruba in its region (zoom).svg](https://commons.wikimedia.org/wiki/File:Aruba_in_its_region_%28zoom%29.svg) by Saint Kitts and Nevis in its region.svg: TUBS Lesser Antilles location map.svg: NordNordWest derivative work: Aplaice, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ax`: [Ahvenanmaa in Finland.svg](https://commons.wikimedia.org/wiki/File:Ahvenanmaa_in_Finland.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `az`: [Azerbaijan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Azerbaijan_%28orthographic_projection%29.svg) by Night w, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ba`: [Map of Bosnia and Herzegovina in Europe.svg](https://commons.wikimedia.org/wiki/File:Map_of_Bosnia_and_Herzegovina_in_Europe.svg) by The Emirr, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `bb`: [BRB orthographic.svg](https://commons.wikimedia.org/wiki/File:BRB_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bd`: [Bangladesh (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Bangladesh_%28orthographic_projection%29.svg) by Shahid Parvez. Based on a file by Ssolbergj, [GFDL](https://www.gnu.org/copyleft/fdl.html).
- `be`: [Belgium (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Belgium_%28orthographic_projection%29.svg) by Rob, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bf`: [Burkina Faso (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Burkina_Faso_%28orthographic_projection%29.svg) by Africa (orthographic projection).svg: Martin23230 derivative work: F l a n k e r, derivative work: Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bg`: [EU-Bulgaria.svg](https://commons.wikimedia.org/wiki/File:EU-Bulgaria.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bh`: [Bahrain on the globe (Bahrain centered).svg](https://commons.wikimedia.org/wiki/File:Bahrain_on_the_globe_%28Bahrain_centered%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bi`: [LocationBurundi.svg](https://commons.wikimedia.org/wiki/File:LocationBurundi.svg) by Rei-artur, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `bj`: [Benin (orthographic projection with inset).svg](https://commons.wikimedia.org/wiki/File:Benin_%28orthographic_projection_with_inset%29.svg) by Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bl`: [Saint Barthelemy on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:Saint_Barthelemy_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bm`: [United Kingdom on the globe (Bermuda special) (Americas centered).svg](https://commons.wikimedia.org/wiki/File:United_Kingdom_on_the_globe_%28Bermuda_special%29_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bn`: [Brunei (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Brunei_%28orthographic_projection%29.svg) by JustJamesHere, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bo`: [BOL orthographic.svg](https://commons.wikimedia.org/wiki/File:BOL_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bq`: [Bonaire in its region.svg](https://commons.wikimedia.org/wiki/File:Bonaire_in_its_region.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `br`: [BRA orthographic.svg](https://commons.wikimedia.org/wiki/File:BRA_orthographic.svg) by David Ayala, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bs`: [The Bahamas on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:The_Bahamas_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bt`: [Bhutan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Bhutan_%28orthographic_projection%29.svg) by Shahid Parvez. Based on a file by Ssolbergj, [GFDL](https://www.gnu.org/copyleft/fdl.html).
- `bv`: [Bouvet Island on the globe (Antarctica centered).svg](https://commons.wikimedia.org/wiki/File:Bouvet_Island_on_the_globe_%28Antarctica_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `bw`: [Botswana (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Botswana_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `by`: [Europe-Belarus (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Europe-Belarus_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `bz`: [BLZ orthographic.svg](https://commons.wikimedia.org/wiki/File:BLZ_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ca`: [CAN orthographic.svg](https://commons.wikimedia.org/wiki/File:CAN_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cc`: [Australia on the globe (Cocos (Keeling) Islands special) (Southeast Asia centered).svg](https://commons.wikimedia.org/wiki/File:Australia_on_the_globe_%28Cocos_%28Keeling%29_Islands_special%29_%28Southeast_Asia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cd`: [Democratic Republic of the Congo (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Democratic_Republic_of_the_Congo_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cf`: [Central African Republic (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Central_African_Republic_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `cg`: [Republic of the Congo (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Republic_of_the_Congo_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en).
- `ch`: [Switzerland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Switzerland_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `ci`: [Côte d'Ivoire (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:C%C3%B4te_d%27Ivoire_%28orthographic_projection%29.svg) by Image source: Martin23230; Derivative work: by Marcos Elias de Oliveira Júnior — Marcos Elias de Oliveira Júnior, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ck`: [Cook Islands on the globe (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Cook_Islands_on_the_globe_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cl`: [CHL orthographic (+all claims).svg](https://commons.wikimedia.org/wiki/File:CHL_orthographic_%28%2Ball_claims%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cm`: [Cameroon (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Cameroon_%28orthographic_projection%29.svg) by MSClaudiu, Public domain.
- `cn`: [CHN orthographic.svg](https://commons.wikimedia.org/wiki/File:CHN_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `co`: [COL orthographic (San Andrés and Providencia special).svg](https://commons.wikimedia.org/wiki/File:COL_orthographic_%28San_Andr%C3%A9s_and_Providencia_special%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cr`: [CRI orthographic.svg](https://commons.wikimedia.org/wiki/File:CRI_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cu`: [CUB orthographic.svg](https://commons.wikimedia.org/wiki/File:CUB_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cv`: [Cape Verde (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Cape_Verde_%28orthographic_projection%29.svg) by Original: Waldyrious, New version: Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cw`: [Curacao in its region.svg](https://commons.wikimedia.org/wiki/File:Curacao_in_its_region.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cx`: [Australia on the globe (Christmas Island special) (Southeast Asia centered).svg](https://commons.wikimedia.org/wiki/File:Australia_on_the_globe_%28Christmas_Island_special%29_%28Southeast_Asia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `cy`: [Republic of Cyprus (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Republic_of_Cyprus_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `cz`: [Czech Republic (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Czech_Republic_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `de`: [EU-Germany (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Germany_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `dj`: [Djibouti (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Djibouti_%28orthographic_projection%29.svg) by Ninrouter, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `dk`: [Kingdom of Denmark (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Kingdom_of_Denmark_%28orthographic_projection%29.svg) by Orionist, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `dm`: [Dominica on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:Dominica_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `do`: [Dominican Republic (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Dominican_Republic_%28orthographic_projection%29.svg) by Dominican Republic (orthographic projection).png: Hispania derivative work: L'Américain, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `dz`: [Algeria (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Algeria_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ec`: [ECU orthographic.svg](https://commons.wikimedia.org/wiki/File:ECU_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ee`: [EU-Estonia.svg](https://commons.wikimedia.org/wiki/File:EU-Estonia.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `eg`: [EGY orthographic.svg](https://commons.wikimedia.org/wiki/File:EGY_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `eh`: [Sahrawi Arab Democratic Republic (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Sahrawi_Arab_Democratic_Republic_%28orthographic_projection%29.svg) by Flad, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `er`: [Eritrea (Africa orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Eritrea_%28Africa_orthographic_projection%29.svg) by Africa (orthographic projection).svg: Martin23230 LocationEritrea.svg: Rei-artur derivative work: Sémhur, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `es`: [EU-Spain (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Spain_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `et`: [Ethiopia (Africa orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Ethiopia_%28Africa_orthographic_projection%29.svg) by Africa (orthographic projection).svg: Martin23230 LocationEritrea.svg: Rei-artur derivative work Sémhur, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `fi`: [EU-Finland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Finland_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `fj`: [Fiji on the globe (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Fiji_on_the_globe_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `fk`: [Location map of the Falklands – Alternative version 4.svg](https://commons.wikimedia.org/wiki/File:Location_map_of_the_Falklands_%E2%80%93_Alternative_version_4.svg) by Rob File:Falkland Islands blank.svg by Hogweard, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `fm`: [Micronesia on the globe (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Micronesia_on_the_globe_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `fo`: [Europe-Faroe Islands.svg](https://commons.wikimedia.org/wiki/File:Europe-Faroe_Islands.svg) by Chipmunkdavis, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `fr`: [EU-France (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-France_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ga`: [Gabon (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Gabon_%28orthographic_projection%29.svg) by MSClaudiu, Public domain.
- `gb`: [Europe-UK (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Europe-UK_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `gd`: [Grenada on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:Grenada_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gf`: [French Guiana in France.svg](https://commons.wikimedia.org/wiki/File:French_Guiana_in_France.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gg`: [Europe-Guernsey.svg](https://commons.wikimedia.org/wiki/File:Europe-Guernsey.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `gh`: [Ghana (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Ghana_%28orthographic_projection%29.svg) by Image source: Martin23230; Derivative work: by Marcos Elias de Oliveira Júnior — Marcos Elias de Oliveira Júnior, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gi`: [Gibraltar location in Europe.svg](https://commons.wikimedia.org/wiki/File:Gibraltar_location_in_Europe.svg) by EU-Blank.svg: Rob984 Gibraltar map-en.svg: Sting Derivative work: Hogweard, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `gl`: [Denmark-Greenland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Denmark-Greenland_%28orthographic_projection%29.svg) by Based2134, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `gm`: [Gambia (orthographic projection with inset).svg](https://commons.wikimedia.org/wiki/File:Gambia_%28orthographic_projection_with_inset%29.svg) by Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gn`: [Guinea on the globe (Africa centered).svg](https://commons.wikimedia.org/wiki/File:Guinea_on_the_globe_%28Africa_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gp`: [Guadeloupe in France 2016.svg](https://commons.wikimedia.org/wiki/File:Guadeloupe_in_France_2016.svg) by TUBS, [CC BY-SA 3.0 de](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en).
- `gq`: [GNQ orthographic.svg](https://commons.wikimedia.org/wiki/File:GNQ_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gr`: [EU-Greece (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Greece_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `gs`: [South Georgia and the South Sandwich Islands in United Kingdom.svg](https://commons.wikimedia.org/wiki/File:South_Georgia_and_the_South_Sandwich_Islands_in_United_Kingdom.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gt`: [Guatemala (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Guatemala_%28orthographic_projection%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gu`: [Guam on the globe (Southeast Asia centered) (small islands magnified).svg](https://commons.wikimedia.org/wiki/File:Guam_on_the_globe_%28Southeast_Asia_centered%29_%28small_islands_magnified%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gw`: [Guinea-Bissau on the globe (Cape Verde centered).svg](https://commons.wikimedia.org/wiki/File:Guinea-Bissau_on_the_globe_%28Cape_Verde_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `gy`: [Guyana (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Guyana_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `hk`: [Hong Kong in China (zoomed) (+all claims hatched).svg](https://commons.wikimedia.org/wiki/File:Hong_Kong_in_China_%28zoomed%29_%28%2Ball_claims_hatched%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `hm`: [Australia in its region (Heard Island and McDonald Islands special).svg](https://commons.wikimedia.org/wiki/File:Australia_in_its_region_%28Heard_Island_and_McDonald_Islands_special%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `hn`: [HND orthographic.svg](https://commons.wikimedia.org/wiki/File:HND_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `hr`: [EU-Croatia.svg](https://commons.wikimedia.org/wiki/File:EU-Croatia.svg) by Atoine85, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ht`: [Haiti (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Haiti_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `hu`: [EU-Hungary.svg](https://commons.wikimedia.org/wiki/File:EU-Hungary.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `id`: [Indonesia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Indonesia_%28orthographic_projection%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ie`: [EU-Ireland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Ireland_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `il`: [Israel (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Israel_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `im`: [Europe-Isle of Man.svg](https://commons.wikimedia.org/wiki/File:Europe-Isle_of_Man.svg) by Chipmunkdavis, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `in`: [India (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:India_%28orthographic_projection%29.svg) by Ssolbergj, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `io`: [British Indian Ocean Territory in United Kingdom.svg](https://commons.wikimedia.org/wiki/File:British_Indian_Ocean_Territory_in_United_Kingdom.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `iq`: [Iraq (orthographic).svg](https://commons.wikimedia.org/wiki/File:Iraq_%28orthographic%29.svg) by Nikki070 (uploader), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ir`: [Iran (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Iran_%28orthographic_projection%29.svg) by P30Carl, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `is`: [Iceland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Iceland_%28orthographic_projection%29.svg) by Ninrouter, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `it`: [EU-Italy (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Italy_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `je`: [Europe-Jersey.svg](https://commons.wikimedia.org/wiki/File:Europe-Jersey.svg) by Chipmunkdavis, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `jm`: [Jamaica (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Jamaica_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `jo`: [Jordan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Jordan_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `jp`: [Japan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Japan_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ke`: [Kenya (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Kenya_%28orthographic_projection%29.svg) by Mandingoesque, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kg`: [Kyrgyzstan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Kyrgyzstan_%28orthographic_projection%29.svg) by UN, The original uploader was RaviC at English Wikipedia, Public domain.
- `kh`: [Cambodia on the globe (Cambodia centered).svg](https://commons.wikimedia.org/wiki/File:Cambodia_on_the_globe_%28Cambodia_centered%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ki`: [Kiribati on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Kiribati_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `km`: [Comoros (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Comoros_%28orthographic_projection%29.svg) by Spesh531, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kn`: [KNA orthographic.svg](https://commons.wikimedia.org/wiki/File:KNA_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kp`: [Democratic People's Republic of Korea (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Democratic_People%27s_Republic_of_Korea_%28orthographic_projection%29.svg) by ASDFGHJ, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kr`: [Republic of Korea (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Republic_of_Korea_%28orthographic_projection%29.svg) by AndLikeThings & 알래스카나, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kw`: [KWT orthographic.svg](https://commons.wikimedia.org/wiki/File:KWT_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ky`: [Cayman Islands in United Kingdom.svg](https://commons.wikimedia.org/wiki/File:Cayman_Islands_in_United_Kingdom.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `kz`: [Kazakhstan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Kazakhstan_%28orthographic_projection%29.svg) by Turkish Flame, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `la`: [Laos (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Laos_%28orthographic_projection%29.svg) by Source file: Ssolbergj This file: Svenskbygderna, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `lb`: [Lebanon (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Lebanon_%28orthographic_projection%29.svg) by Elie plus, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `lc`: [Saint Lucia on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:Saint_Lucia_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `li`: [Europe-Liechtenstein.svg](https://commons.wikimedia.org/wiki/File:Europe-Liechtenstein.svg) by Elevatorrailfan, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `lk`: [Sri Lanka (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Sri_Lanka_%28orthographic_projection%29.svg) by Connormah, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `lr`: [Liberia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Liberia_%28orthographic_projection%29.svg) by Imag source: Martin23230; Derivative work: by Marcos Elias de Oliveira Júnior — Marcos Elias de Oliveira Júnior, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ls`: [Lesotho (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Lesotho_%28orthographic_projection%29.svg) by Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `lt`: [EU-Lithuania.svg](https://commons.wikimedia.org/wiki/File:EU-Lithuania.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `lu`: [EU-Luxembourg.svg](https://commons.wikimedia.org/wiki/File:EU-Luxembourg.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `lv`: [EU-Latvia.svg](https://commons.wikimedia.org/wiki/File:EU-Latvia.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ly`: [Libya (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Libya_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ma`: [Morocco (orthographic projection, WS claimed).svg](https://commons.wikimedia.org/wiki/File:Morocco_%28orthographic_projection,_WS_claimed%29.svg) by Flad and others (see history of original file) Seryo93 (derivative), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- `mc`: [Monaco Europe Location.svg](https://commons.wikimedia.org/wiki/File:Monaco_Europe_Location.svg) by ImStevan, [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en).
- `md`: [Moldova in Europe.svg](https://commons.wikimedia.org/wiki/File:Moldova_in_Europe.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `me`: [Europe-Montenegro.svg](https://commons.wikimedia.org/wiki/File:Europe-Montenegro.svg) by The Emirr, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `mf`: [Saint Martin in its region.svg](https://commons.wikimedia.org/wiki/File:Saint_Martin_in_its_region.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mg`: [Madagascar (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Madagascar_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `mh`: [Marshall Islands on the globe (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Marshall_Islands_on_the_globe_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mk`: [Locator map of the Republic of Macedonia.svg](https://commons.wikimedia.org/wiki/File:Locator_map_of_the_Republic_of_Macedonia.svg) by Nordwestern, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ml`: [Mali (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Mali_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `mm`: [Myanmar (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Myanmar_%28orthographic_projection%29.svg) by Valegos Mangenuit, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `mn`: [Mongolia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Mongolia_%28orthographic_projection%29.svg) by ASDFGHJ, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mo`: [Macau locator map.svg](https://commons.wikimedia.org/wiki/File:Macau_locator_map.svg) by China Macau.svg: Joowwww Macau Location.svg: ASDFGHJ People's Republic of China (orthographic projection).svg: Ssolbergj MapOfMacauMunicipalities.svg: Cdip150 derivative work: Sémhur, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `mp`: [Northern Mariana Islands on the globe (Southeast Asia centered) (small islands magnified).svg](https://commons.wikimedia.org/wiki/File:Northern_Mariana_Islands_on_the_globe_%28Southeast_Asia_centered%29_%28small_islands_magnified%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mq`: [Martinique in France.svg](https://commons.wikimedia.org/wiki/File:Martinique_in_France.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mr`: [Mauritania (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Mauritania_%28orthographic_projection%29.svg) by L'Américain, Public domain.
- `ms`: [Montserrat in United Kingdom.svg](https://commons.wikimedia.org/wiki/File:Montserrat_in_United_Kingdom.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mt`: [EU-Malta.svg](https://commons.wikimedia.org/wiki/File:EU-Malta.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mu`: [Mauritius (orthographic projection with inset).svg](https://commons.wikimedia.org/wiki/File:Mauritius_%28orthographic_projection_with_inset%29.svg) by Yash400, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mv`: [Maldives (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Maldives_%28orthographic_projection%29.svg) by Shahid parvez, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `mw`: [Malawi (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Malawi_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `my`: [Malaysia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Malaysia_%28orthographic_projection%29.svg) by Mr Ikan))), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `mz`: [Mozambique (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Mozambique_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `na`: [Namibia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Namibia_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `nc`: [New Caledonia on the globe (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:New_Caledonia_on_the_globe_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ne`: [Niger (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Niger_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `nf`: [Australia on the globe (Norfolk Island special) (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Australia_on_the_globe_%28Norfolk_Island_special%29_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ng`: [Nigeria (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Nigeria_%28orthographic_projection%29.svg) by Ukabia, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ni`: [NIC orthographic.svg](https://commons.wikimedia.org/wiki/File:NIC_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `nl`: [Kingdom of the Netherlands (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Kingdom_of_the_Netherlands_%28orthographic_projection%29.svg) by Flappiefh, derivative work: Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `no`: [Europe-Norway (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Europe-Norway_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `np`: [Nepal (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Nepal_%28orthographic_projection%29.svg) by Shahid Parvez. Based on a file by Ssolbergj, [GFDL](https://www.gnu.org/copyleft/fdl.html).
- `nr`: [NRU orthographic.svg](https://commons.wikimedia.org/wiki/File:NRU_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `nu`: [Niue on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Niue_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `nz`: [NZL orthographic.svg](https://commons.wikimedia.org/wiki/File:NZL_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `om`: [Oman (better) (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Oman_%28better%29_%28orthographic_projection%29.svg) by everest700, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pa`: [PAN orthographic.svg](https://commons.wikimedia.org/wiki/File:PAN_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pe`: [PER orthographic.svg](https://commons.wikimedia.org/wiki/File:PER_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pf`: [French Polynesia on the globe (French Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:French_Polynesia_on_the_globe_%28French_Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pg`: [PNG orthographic.svg](https://commons.wikimedia.org/wiki/File:PNG_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ph`: [PHL orthographic.svg](https://commons.wikimedia.org/wiki/File:PHL_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pk`: [PAK orthographic.svg](https://commons.wikimedia.org/wiki/File:PAK_orthographic.svg) by Maanshen, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `pl`: [EU-Poland (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Poland_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `pm`: [Saint Pierre and Miquelon in France.svg](https://commons.wikimedia.org/wiki/File:Saint_Pierre_and_Miquelon_in_France.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pn`: [Pitcairn Islands in its region.svg](https://commons.wikimedia.org/wiki/File:Pitcairn_Islands_in_its_region.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pr`: [Puerto Rico (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Puerto_Rico_%28orthographic_projection%29.svg) by Milenioscuro, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ps`: [State of Palestine (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:State_of_Palestine_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pt`: [EU-Portugal (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Portugal_%28orthographic_projection%29.svg) by Chronus, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `pw`: [Palau on the globe (Southeast Asia centered) (small islands magnified).svg](https://commons.wikimedia.org/wiki/File:Palau_on_the_globe_%28Southeast_Asia_centered%29_%28small_islands_magnified%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `py`: [PRY orthographic.svg](https://commons.wikimedia.org/wiki/File:PRY_orthographic.svg) by Addicted04, Public domain.
- `qa`: [QAT orthographic.svg](https://commons.wikimedia.org/wiki/File:QAT_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `re`: [Département 974 in France (zoom).svg](https://commons.wikimedia.org/wiki/File:D%C3%A9partement_974_in_France_%28zoom%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ro`: [EU-Romania (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Romania_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `rs`: [Serbia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Serbia_%28orthographic_projection%29.svg) by Милан Јелисавчић, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ru`: [Russian Federation (orthographic projection) - All Territorial Disputes.svg](https://commons.wikimedia.org/wiki/File:Russian_Federation_%28orthographic_projection%29_-_All_Territorial_Disputes.svg) by Jamie Eilat, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `rw`: [Location Rwanda AU Africa.svg](https://commons.wikimedia.org/wiki/File:Location_Rwanda_AU_Africa.svg) by Alvaro1984 18, Public domain.
- `sa`: [Saudi Arabia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Saudi_Arabia_%28orthographic_projection%29.svg) by Keepscases, perlshaper, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sb`: [Solomon Islands on the globe (Oceania centered).svg](https://commons.wikimedia.org/wiki/File:Solomon_Islands_on_the_globe_%28Oceania_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sc`: [Location Seychelles AU Africa.svg](https://commons.wikimedia.org/wiki/File:Location_Seychelles_AU_Africa.svg) by Alvaro1984 18, Public domain.
- `sd`: [Sudan (orthographic projection) highlighted.svg](https://commons.wikimedia.org/wiki/File:Sudan_%28orthographic_projection%29_highlighted.svg) by Dinamik, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `se`: [EU-Sweden (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:EU-Sweden_%28orthographic_projection%29.svg) by Rob984, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `sg`: [Singapore on the globe (Southeast Asia centered) zoom.svg](https://commons.wikimedia.org/wiki/File:Singapore_on_the_globe_%28Southeast_Asia_centered%29_zoom.svg) by Seloloving, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sh`: [Saint Helena, Ascension and Tristan da Cunha in United Kingdom.svg](https://commons.wikimedia.org/wiki/File:Saint_Helena,_Ascension_and_Tristan_da_Cunha_in_United_Kingdom.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `si`: [EU-Slovenia.svg](https://commons.wikimedia.org/wiki/File:EU-Slovenia.svg) by NuclearVacuum, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sj`: [Svalbard and Jan Mayen in the world (W3).svg](https://commons.wikimedia.org/wiki/File:Svalbard_and_Jan_Mayen_in_the_world_%28W3%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sk`: [Slovakia on the globe (Europe centered).svg](https://commons.wikimedia.org/wiki/File:Slovakia_on_the_globe_%28Europe_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sl`: [Sierra Leone (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Sierra_Leone_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `sm`: [San Marino Europe Location.svg](https://commons.wikimedia.org/wiki/File:San_Marino_Europe_Location.svg) by ImStevan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0).
- `sn`: [Senegal (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Senegal_%28orthographic_projection%29.svg) by Flappiefh, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `so`: [Somalia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Somalia_%28orthographic_projection%29.svg) by The Emirr, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `sr`: [SURINAME orthographic.svg](https://commons.wikimedia.org/wiki/File:SURINAME_orthographic.svg) by Addicted04, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ss`: [South Sudan (orthographic projection) highlighted.svg](https://commons.wikimedia.org/wiki/File:South_Sudan_%28orthographic_projection%29_highlighted.svg) by South Sudan on the globe (Africa centered).svg: TUBS Africa (orthographic projection).svg: Martin23230 Sudan (orthographic projection) highlighted.svg: Dinamik derivative work: Spesh531, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `st`: [Location São Tomé and Príncipe AU Africa.svg](https://commons.wikimedia.org/wiki/File:Location_S%C3%A3o_Tom%C3%A9_and_Pr%C3%ADncipe_AU_Africa.svg) by Alvaro1984 18, Public domain.
- `sv`: [Orthographic Map of El Salvador.svg](https://commons.wikimedia.org/wiki/File:Orthographic_Map_of_El_Salvador.svg) by AngelChavezCo, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sx`: [Sint Maarten on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:Sint_Maarten_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `sz`: [Eswatini on the globe (special marker) (Madagascar centered).svg](https://commons.wikimedia.org/wiki/File:Eswatini_on_the_globe_%28special_marker%29_%28Madagascar_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `td`: [Chad (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Chad_%28orthographic_projection%29.svg) by Everest700, Public domain.
- `tf`: [France on the globe (French Southern and Antarctic Lands special) (Madagascar centered).svg](https://commons.wikimedia.org/wiki/File:France_on_the_globe_%28French_Southern_and_Antarctic_Lands_special%29_%28Madagascar_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tg`: [Togo on the globe (Africa centered).svg](https://commons.wikimedia.org/wiki/File:Togo_on_the_globe_%28Africa_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `th`: [Thailand (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Thailand_%28orthographic_projection%29.svg) by Zuanzuanfuwa, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tj`: [Tajikistan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Tajikistan_%28orthographic_projection%29.svg) by UN, Public domain.
- `tk`: [New Zealand on the globe (Tokelau special) (small islands magnified) (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:New_Zealand_on_the_globe_%28Tokelau_special%29_%28small_islands_magnified%29_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tl`: [Timor Leste (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Timor_Leste_%28orthographic_projection%29.svg) by Alvaro1984 18, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0).
- `tm`: [Turkmenistan on the globe (Afro-Eurasia centered).svg](https://commons.wikimedia.org/wiki/File:Turkmenistan_on_the_globe_%28Afro-Eurasia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tn`: [Tunisia location (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Tunisia_location_%28orthographic_projection%29.svg) by Habib M'henni, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `to`: [Tonga on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Tonga_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tr`: [Turkey (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Turkey_%28orthographic_projection%29.svg) by The Emirr, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tt`: [Trinidad and Tobago (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Trinidad_and_Tobago_%28orthographic_projection%29.svg) by L'Américain, Public domain.
- `tv`: [Tuvalu on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Tuvalu_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `tw`: [ROC Taiwan (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:ROC_Taiwan_%28orthographic_projection%29.svg) by KOKUYO, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `tz`: [Tanzania (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Tanzania_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `ua`: [Europe-Ukraine (disputed territory).svg](https://commons.wikimedia.org/wiki/File:Europe-Ukraine_%28disputed_territory%29.svg) by Rob984, GrandEscogriffe and others, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `ug`: [Uganda (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Uganda_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.en).
- `us`: [USA orthographic.svg](https://commons.wikimedia.org/wiki/File:USA_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `uy`: [URY orthographic.svg](https://commons.wikimedia.org/wiki/File:URY_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `uz`: [Uzbekistan (centered orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Uzbekistan_%28centered_orthographic_projection%29.svg) by M.Bitton, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `va`: [Vatican Europe Location.svg](https://commons.wikimedia.org/wiki/File:Vatican_Europe_Location.svg) by ImStevan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0).
- `vc`: [VCT orthographic.svg](https://commons.wikimedia.org/wiki/File:VCT_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ve`: [Venezuela Orthographic Map.svg](https://commons.wikimedia.org/wiki/File:Venezuela_Orthographic_Map.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `vi`: [United States Virgin Islands on the globe (Americas centered).svg](https://commons.wikimedia.org/wiki/File:United_States_Virgin_Islands_on_the_globe_%28Americas_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `vn`: [Vietnam (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Vietnam_%28orthographic_projection%29.svg) by Anewplayer, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0).
- `vu`: [Vanuatu on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Vanuatu_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `wf`: [Wallis and Futuna on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Wallis_and_Futuna_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ws`: [Samoa on the globe (Polynesia centered).svg](https://commons.wikimedia.org/wiki/File:Samoa_on_the_globe_%28Polynesia_centered%29.svg) by TUBS, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `xk`: [Europe-Republic of Kosovo.svg](https://commons.wikimedia.org/wiki/File:Europe-Republic_of_Kosovo.svg) by The Emirr, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `ye`: [Yemen on the globe (Yemen centered).svg](https://commons.wikimedia.org/wiki/File:Yemen_on_the_globe_%28Yemen_centered%29.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `za`: [ZAF orthographic.svg](https://commons.wikimedia.org/wiki/File:ZAF_orthographic.svg) by Addicted04, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).
- `zm`: [Zambia (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Zambia_%28orthographic_projection%29.svg) by Marcos Elias de Oliveira Júnior, Public domain.
- `zw`: [Zimbabwe (orthographic projection).svg](https://commons.wikimedia.org/wiki/File:Zimbabwe_%28orthographic_projection%29.svg) by L'Américain, Public domain.

## Maps Without a Known Author
The owner of the source project states that these maps come from Wikipedia too.
No Commons file with the same content was found, so their authors are not known:
- `ar`
- `ge`
- `mx`
- `sy`

## Left-Out Maps
These items have no map:
- `ai` has a map file that shows the name of the territory, which gives the answer away.
- `tc` has a map file that shows all of North America, not the islands.
- `vg` has a map file that shows the name of the territory, which gives the answer away.
- `yt` has a map file that shows a coat of arms, not a map.
