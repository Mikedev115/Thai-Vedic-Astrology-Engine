# Place list

`app/internal/places/thailand.tsv` holds all 77 provinces and 928 districts of Thailand (878 อำเภอ and 50 เขต) with coordinates, for the offline search.

## Sources

| Source | Used for | Licence |
| --- | --- | --- |
| [GeoNames](https://www.geonames.org/), `TH.zip`, 24 December 2026 | coordinates of 909 district offices or towns | CC BY 4.0, the app must name GeoNames |
| Wikipedia (Thai and English) | 18 district offices that GeoNames does not mark | coordinates are facts |
| [kongvut/thai-province-data](https://github.com/kongvut/thai-province-data) | Thai and English names, official codes | MIT |
| [chingchai/OpenGISData-Thailand](https://github.com/chingchai/OpenGISData-Thailand) | district boundaries, only for checking | CC BY 4.0 |

## Checks

- All three lists have the same 928 districts under the same official codes. One code differs: เวียงเก่า, 4029 or 4026.
- Six names are spelled differently in one source. The spelling used is the one two sources share, except ป่าพะยอม and กรงปินัง, which have two accepted spellings; the search finds both.
- Every point lies inside its own district boundary, or within 1.5 km of it (สวนหลวง and วิภาวดี).
- The 117 points of the earlier list, taken from other sources, are all within 4 km of the new ones.
- บางไทร (พระนครศรีอยุธยา) is the only district with the middle of its area instead of its office. The district is small, so the difference does not matter for a chart.

An error of 10 km moves the lagna by about 0.1°. Someone born near a border between signs should still check the exact hospital.
