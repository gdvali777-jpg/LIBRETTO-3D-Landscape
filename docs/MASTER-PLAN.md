# Gardani master plan

Source file: `Marketing & Sale / Master Plan / 2026.04.06_გარდანი გენ-გეგმა.pdf` (SharePoint, 6 April 2026).

The drawing is not georeferenced. It was aligned to OpenStreetMap by the street it names, Aleksi / Aleko Gobronidze Street, and by the roundabout just north of the site. The project pin stays `41.78911, 44.81861`.

What the plan fixes:

- The site sits on the east side of that street, south of the roundabout. The pad in `public/data/context.json` follows that relationship. It is not a cadastral trace of every red vertex.
- The residential floor plate stays the tower shaft, because the apartment outlines are drawn on that plate. The group is rotated 10° so the street face follows the mapped street. The podium is that plate, grown slightly, because the plan’s base is larger than the typical floor.
- The east courtyard is the plan’s ეზო, labelled 2,800 m². The green patch and the handful of trees there are that courtyard, not a tree survey.
- OpenStreetMap buildings whose footprint meets that pad (array entries 118 and 347 in the 1 Dec 2026 extract) are not drawn. Service, footway, and path lines that run inside the pad are cut out as well. The tower and podium in the model are the project, not those OSM shells.
- A dotted walk runs from the site to Akhmeteli Theatre metro. The plan labels that walk „7 წუთი მეტრო ახმეტელამდე“. The line in the model follows the OpenStreetMap street graph (about 503 m), through the roundabout. The last stretch stays on the street edge up to the station, so it does not cross a building footprint.

Surroundings outside the site remain the OpenStreetMap extract. See `docs/POI-SOURCES.md` for the labelled places.
