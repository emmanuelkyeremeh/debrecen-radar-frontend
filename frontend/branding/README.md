# Debrecen Radar mark

Dartboard with a north-up geographic outline of Hungary, a red/white target at Debrecen and a dart pointing into that target. The map is projected with a local equirectangular projection using standard parallel 47.2° N; longitude and latitude share one uniform scale after projection. The target uses the same transform as the country border, so its placement has not been adjusted for visual symmetry.

- Hungary border: Natural Earth 1:50m admin 0 countries, 214 polygon vertices. Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson
- Data licence: public domain, https://www.naturalearthdata.com/about/terms-of-use/
- Debrecen city-centre coordinate: 47.53167° N, 21.62444° E, https://en.wikipedia.org/wiki/Debrecen
- Map/target projection and output coordinate recorded in `projection.json`.
- Asset: `../public/brand/debrecen-radar.svg`, used in the header, loading state, about dialog and favicon.

This is a geographically grounded small-scale logo, not a survey-grade boundary map. The original boundary is kept in `hungary.geojson`; the SVG contains a metadata description of the projection. No AI raster generator was used: deterministic SVG preserves the supplied geographic accuracy requirement.

Regenerate deterministically from the stored border with `python3 frontend/branding/generate_logo.py` from the project root.
