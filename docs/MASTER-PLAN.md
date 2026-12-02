# Libretto site

Source file: `Marketing & Sales / 12_Master Plan / Master Plan.pdf` (SharePoint).

The plan shows the plot on the north side of Zakaria Paliashvili Street, with the Round Garden (მრგვალი ბაღი) roundabout to the south. It is not georeferenced, so the model uses the OpenStreetMap plot instead:

- The site pad and the commercial ground floor are the outline of OSM way 78368412 (`landuse=construction`, Paliashvili 11), about 21.4 m east–west by 22.4 m north–south.
- The tower is turned +9.5° (`towers[0].rot`) so its faces follow the plot edges, which run about 9.5° off east–west.
- The residential plate is drawn from the public biograpi.ge floor drawings (see `scripts/build-libretto-data.py`). Those drawings are an axonometric view, so the outlines are projected back onto plan axes and fitted to the plot. They place each apartment; they are not a survey.
- Floor levels follow the drone shots: floor 2 at 5.00 m, 3.40 m a floor, floor 15 at 49.20 m, roof 53.70 m.
- No OSM building overlaps the plot, so nothing is cut out of the extract.

## Overpass query (2 Dec 2026)

```
[out:json][timeout:180];
(
  way(around:720,41.7083602,44.7755128)["building"];
  way(around:720,41.7083602,44.7755128)["highway"];
  way(around:720,41.7083602,44.7755128)["leisure"];
  way(around:720,41.7083602,44.7755128)["landuse"];
  way(around:720,41.7083602,44.7755128)["natural"];
  way(around:720,41.7083602,44.7755128)["waterway"];
  way(around:720,41.7083602,44.7755128)["railway"];
  node(around:720,41.7083602,44.7755128)["natural"="tree"];
);
(._;>;);
out body;
```

Then `python3 scripts/prep-libretto-context.py <saved response>`.
