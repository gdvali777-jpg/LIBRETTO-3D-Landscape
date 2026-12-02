# Gardani places

Origin is the Gardani pin from the Maps link, `41.78911, 44.81861`, on Aleksi Gobronidze Street. The same point is `PROJECT.map` and the `origin` in `public/data/context.json`.

Every row below was read from OpenStreetMap on 1 Dec 2026. The biograpi.ge Gardani page does not publish a place list in its HTML, so it was not used as a source. Nothing without an OSM object is shown.

## Position

Local metres, matching the 3D scene (`x` east, `z` south):

- `x = (lng − 44.81861) × 111320 × cos(41.78911°)`
- `z = (41.78911 − lat) × 110540`
- straight-line metres = `hypot(x, z)`, rounded

## Time

The public OSRM foot service (`router.project-osrm.org/route/v1/foot`) was tried and rejected. For Akhmeteli Theatre it returned a 3.2 km path in 293 seconds (about 39 km/h), and the bus stop 24 m away was routed as 1.1 km. Those are not walking times.

Minutes on the site are `max(1, round(straight-line metres × 1.3 / 80))`: the straight line, plus 30 percent for the street, at 80 metres a minute. The card marks that estimate as approximate (`src` is not `client`).

## Places

| id | OSM | Coordinates | Straight line | Minutes | Names used |
| --- | --- | --- | --- | --- | --- |
| fresco | [way/223802508](https://www.openstreetmap.org/way/223802508) | 41.7882514, 44.8192224 (way centre) | 108 m | 2 | `name:ka` ფრესკო, `name:en` Fresco, `name:ru` Фреско. `shop=supermarket`. |
| credo | [node/9759148913](https://www.openstreetmap.org/node/9759148913) | 41.790422, 44.818285 | 148 m | 2 | `name:ka` კრედო ბანკი, `name:en` Credo Bank, `name:ru` Кредо Банк. `amenity=bank`. The 2026-04-06 master plan marks one „ბანკი“ on this approach to the roundabout; Credo is the nearest named bank there. |
| dada | [node/9779353685](https://www.openstreetmap.org/node/9779353685) | 41.7875225, 44.8199369 | 207 m | 3 | `name` / `name:ka` დადა, `name:en` Dada. No `name:ru`, so Russian uses Dada. `amenity=clinic`. |
| kinder | [node/9774474651](https://www.openstreetmap.org/node/9774474651) | 41.7871793, 44.8204928 | 265 m | 4 | `name` only (`ბაგა ბაღი "ია"`). No `name:en` or `name:ru`. Georgian stays as written. English is Kindergarten “Ia” and Russian is Детский сад «Иа» (ია transliterated Ia / Иа). `amenity=kindergarten`. |
| bus | [node/9772549303](https://www.openstreetmap.org/node/9772549303) | 41.788140, 44.818791 | 108 m | 2 | Nearest `highway=bus_stop` to the pin (queried 1 Dec 2026, 450 m radius). `name` რამაზ შენგელიას ქუჩა. No `name:en` or `name:ru`, so English is Ramaz Shengelia Street and Russian is ул. Рамаза Шенгелия. The short Russian label is Cyrillic Шенгелия. The next stops are 256 m (Akhmeteli Theatre) and 273 m (Aleksi Gobronidze Street #2, [node/7722661068](https://www.openstreetmap.org/node/7722661068)). Gobronidze #17 ([node/9709633800](https://www.openstreetmap.org/node/9709633800)) is 325 m and is not the one shown. |
| mall | [way/587717099](https://www.openstreetmap.org/way/587717099) | way centre, about 41.7898, 44.8134 | 368 m | 6 | OSM `name` სითი მოლი გლდანი, `name:en` City Mall Gldani. The master plan labels this „გლდანი მოლი“. |
| metro | [node/437955651](https://www.openstreetmap.org/node/437955651) | 41.7913808, 44.8146252 | 415 m | 7 | `name:ka` ახმეტელის თეატრი, `name:en` Akhmeteli Theatre, `name:ru` Ахметелис театри. `station=subway`, network თბილისის მეტროპოლიტენი. Wikidata [Q2469715](https://www.wikidata.org/wiki/Q2469715). The master plan labels the same station and a 7-minute walk. |
| school | [way/744599741](https://www.openstreetmap.org/way/744599741) | 41.7911309, 44.8236270 (way centre) | 473 m | 8 | `name:ka` №79 საჯარო სკოლა, `name:en` Public School #79, `name:ru` Публичная школа №79. `amenity=school`. |
| liberty | [node/4337632303](https://www.openstreetmap.org/node/4337632303) | 41.790745, 44.816988 | 225 m | 4 | Nearest Liberty branch: `name:ka` ლიბერთი, `name:en` Liberty, `name:ru` Либерти, `amenity=bank`. The branch at [node/9794608324](https://www.openstreetmap.org/node/9794608324) (41.7842627, 44.8252840, 771 m) is farther and is not shown. |

The words “მეტროსადგური / metro station / станция метро” and “ავტობუსის გაჩერება / bus stop / остановка” are the OSM `station=subway` and `highway=bus_stop` tags, not extra places. Short map labels are shortened forms of those same names.

Hisni’s Isani metro, School No. 87, the Isani bus stop, Evex, Aversi, Bank of Georgia, Carrefour, and Kindergarten No. 30 are removed. They are not these objects.

The 2026-04-06 master plan also labels a pharmacy (აფთიაქი) on the walk toward the metro. OpenStreetMap has several named pharmacies in that block and the plan does not name the chain, so none of them was added.
