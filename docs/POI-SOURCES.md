# Libretto places

Origin is the centre of the Paliashvili 11 plot, OSM way 78368412 (`landuse=construction`, `addr:street` ზაქარია ფალიაშვილის ქუჩა, `addr:housenumber` 11): `41.7083441, 44.7755257`. The same point is `PROJECT.map` and the `origin` in `public/data/context.json`.

The Google Maps link on the info card (`maps.app.goo.gl/netTFqi4DqqbpUyJA`) opens a Wissol station in Gldani, next to Gardani, not Paliashvili 11. It is not used.

Every row below was read from the OpenStreetMap extract saved on 2 Dec 2026 (`osm_timestamp` in `context.json`). Nothing without an OSM object is shown.

## Position and time

Local metres, matching the 3D scene (`x` east, `z` south): `x = (lng − 44.7755257) × 111320 × cos(41.7083441°)`, `z = (41.7083441 − lat) × 110574`.

Minutes are `max(1, round(straight-line metres × 1.3 / 80))`, marked approximate on the card.

## Places

| id | OSM | Straight line | Names used |
| --- | --- | --- | --- |
| tsu | [way/224230170](https://www.openstreetmap.org/way/224230170) | 101 m | `name:en` Ivane Javakhishvili Tbilisi State University, Building 4. Shown as TSU, Building 4. |
| garden | [way/65251741](https://www.openstreetmap.org/way/65251741) | 127 m | `name` მრგვალი ბაღი, `name:en` Round Garden, `name:ru` Круглый сад. The master plan shows this roundabout garden south of the plot. |
| kinder | [way/224339493](https://www.openstreetmap.org/way/224339493) | 202 m | `name` Bright Futures Preschool, `amenity=kindergarten`. |
| school | [way/1004459424](https://www.openstreetmap.org/way/1004459424) | 355 m | `name` №21 საჯარო სკოლა, `name:en` Public School #21. |
| iliauni | [way/156763778](https://www.openstreetmap.org/way/156763778) | 392 m | `name` ილიაუნი კორპუსი "ა", `name:en` Iliauni Building A. Shown as Ilia State University. |
| mall | [way/125337479](https://www.openstreetmap.org/way/125337479) | 455 m | `name` პიკსელი, `name:en` Pixeli, `shop=mall`. Shown as Pixel. |
| mziuri | [way/34747066](https://www.openstreetmap.org/way/34747066) | 531 m | `name` მზიურის პარკი, `name:en` Mziuri Park. |
| cito | [way/224228683](https://www.openstreetmap.org/way/224228683) | 603 m | `name` ციტო, `name:en` Cito, `amenity=clinic`. |

## Not yet added

- Bus stop: the info card gives 3 minutes, but the extract has no `highway=bus_stop` nodes (the Overpass query for them timed out twice on 2 Dec 2026). Add it from OSM before launch.
- Metro: the nearest station is well over 1 km away, so no metro walk line is drawn.

## Bus stops

Added 2 Dec 2026 from OpenStreetMap (Overpass, 700 m around the plot):

| id | OSM node | Name | Distance |
| --- | --- | --- | --- |
| bus-eristavi | 3691148909 | რაფიელ ერისთავის ქუჩა / Rapiel Eristavi Street | 110 m |
| bus-tsu | 1822974751 | სახელმწიფო უნივერსიტეტი / State University | 290 m |

The info card gives the bus stop as 3 minutes away; the Eristavi stop is the nearest one.
