# Auckland property checker

Reviewed 12 December 2026. The guide links to `#/auckland` from home and Checking a property. Use the site Worker for live checks. The static guide preview has no property API.

From the repository root, run `npm ci`, `npm run check`, then

```sh
node_modules/.bin/wrangler dev --local --ip 127.0.0.1 --port 8787 --local-upstream 127.0.0.1:8787 --upstream-protocol http
```

Open [the local checker](http://127.0.0.1:8787/outros/home-veritas/#/auckland). Ask requires the separate Veritas service described in the [preview guide](../README.md). Run the network-free fixtures with `node --test outros/home-veritas/property-checker.test.js`.

## Provenance and interpretation

These are ArcGIS publishing dates from each layer's `editingInfo.dataLastEditDate` in UTC when inspected. Imagery and modelling can be older. The report dates the actual lookup in Auckland time. Each item links to its publisher's service, metadata and terms.

| Layer | Data edit | Use |
| --- | --- | --- |
| [NZ Addresses](https://www.arcgis.com/home/item.html?id=3632c8130f034ff8bbfb122a50533550) | 2026-12-08 | Current Auckland land addresses. Number plus street prefix, optional unit and comma-separated suburb. Buyer chooses a match. |
| [NZ Property Boundaries](https://www.arcgis.com/home/item.html?id=4b888a6bfee2445782453c5f299bdf3a) | 2026-12-10 | One intersecting LINZ property. Can combine rating units, titles and parcel sources. Shared sites may include multiple dwellings. |
| [NZ Building Outlines](https://www.arcgis.com/home/item.html?id=ef40ae8beaff4b6eb43f3c6971b34d1b) | 2026-11-18 | Illustrative outlines clipped to the property for display. No inference about consents or hazard impacts on individual buildings. |
| [Overland Flow Paths](https://www.arcgis.com/home/item.html?id=8217a19b1079402bbd026f5a869e8eed) | 2026-03-24 | Indicative runoff routes derived from terrain. Water may spread beyond the line. |
| [Flood Plains](https://www.arcgis.com/home/item.html?id=0d50200579364e0bb6cda2be0893fc8b) | 2026-12-04 | Modelled inundation. Catchment coverage, age and uncertainty vary. |
| [Flood Prone Areas](https://www.arcgis.com/home/item.html?id=0be75c47bc1a4f28b9a7745a3eba5cbf) | 2026-12-11 | Potential ponding. Any of these three surface water intersections gives a positive finding. Coastal flooding requires a separate check. |
| [Shallow Landslide Susceptibility](https://www.arcgis.com/home/item.html?id=7bc3e13a8c194946b478736afcd9d840) | 2025-09-16 | Highest intersecting model class. Moderate or above is the checker's display threshold. Very Low and Low alone do not trigger a finding. Missing coverage or unrecognised classes are unknown. |
| [Stormwater Pipe](https://www.arcgis.com/home/item.html?id=cdea334c7ba9498c89b70977569007d7) | 2026-12-11 | Indicative line intersection only. No inference about ownership, operation or surveyed positions. |
| [Unitary Plan Base Zone](https://www.arcgis.com/home/item.html?id=232d7b39839d4616bcbfc0509e26d9b3) | 2026-12-11 | One address-point zone using the service's current coded domain. Whole-boundary intersections can include adjacent roads. Split zones, overlays and plan changes need review. |

LINZ sources are © Crown copyright 2016, Land Information New Zealand under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Auckland Council's landslide, pipe and zone terms specify CC BY 4.0 and restrict substantial copying. Healthy Waters lists external use and refers licensing enquiries to the team for flow paths and ponding. Flood Plains permits external use with a catchment modelling disclaimer. The UI credits contributors and links each item's terms. Only bounded, on-demand summaries and a sketch are produced. No bulk copy or council geometry is published.

[Council flood guidance](https://ourauckland.aucklandcouncil.govt.nz/news/2026/03/understanding-auckland-s-regional-flood-maps/) and [landslide guidance](https://ourauckland.aucklandcouncil.govt.nz/news/2026/08/understanding-auckland-s-regional-landslide-susceptibility-maps/) explain limits of regional models. Intersections include boundary touches. Empty queries do not establish complete coverage or safety. Check GeoMaps, Flood Viewer, the LIM and specialist advice.

## Operational limits and QA

- Same-origin JSON POST only, up to 1 KiB. The Worker re-resolves the selected ID, queries fixed services in NZTM2000, uses a 20-second timeout and caps upstream JSON at 256 KiB per request. Searches return up to eight addresses. Missing, multiple, truncated or overly complex boundaries require manual review. Limits are 500 vertices within 500 m of the address and 30 building outlines with 3,000 vertices total. Layer extents in the Worker are conservative guards against false negatives outside published bounds.
- No application logging, URL parameters, browser storage or response caching for searches. ArcGIS services receive lookup terms and geometry as necessary. The dedicated Ask action passes four allowlisted statuses to the same-origin embedded chat. A normal launch sends none. Older chat versions can ignore the message. The companion chat change owns question suggestions and citations.
- Live local Worker smoke checks used public locations at Auckland Central Library and Auckland Zoo. The first returned a boundary, building outline, zone, pipe and slope class with empty water layers. The second exercised positive water intersections on a larger site. These are test observations only.
- Chromium checks covered desktop and phone layouts, six languages at 320 px, address selection, unsupported input, provider failure, manual fallback, sources, restarting, opening and reopening chat, focus restoration and draft preservation. An instrumented same-origin iframe verified the exact message. The connected chat was checked for ordinary opening and retaining a draft. No question was submitted. Native language review and physical-device QA remain open.
