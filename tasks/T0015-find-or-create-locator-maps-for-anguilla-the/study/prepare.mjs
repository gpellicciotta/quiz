// Natural Earth GeoJSON -> one compact TopoJSON with a feature per ISO code. Only this step needs the download.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { geoArea } from 'd3-geo';
import { feature } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify, sphericalTriangleArea } from 'topojson-simplify';
const load = (n) => JSON.parse(readFileSync(`ne/geojson/ne_${n}.geojson`, 'utf8')).features;
// d3 wants clockwise outer rings; a ring that covers more than half the globe is the wrong way round.
const rings = (polygon) => polygon.map((ring, i) => {
    const area = geoArea({ type: 'Polygon', coordinates: [ring] });
    return (area > 2 * Math.PI) ? [...ring].reverse() : ring;
}).map((ring, i) => i === 0 ? ring : [...ring].reverse());
const fix = (g) => ({ type: 'MultiPolygon', coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(rings) });
const pick = (f) => ({ type: 'Feature', id: f.properties.ISO_A2_EH.toLowerCase(), properties: {}, geometry: fix(f.geometry) });
// The shapes come from the variant that keeps every disputed area whole; the ISO layer supplies the dependent territories and their parents.
const FROM_ISO = ['bq', 'bv', 'cc', 'cx', 'gf', 'gp', 'mq', 're', 'sj', 'tk', 'yt', 'au', 'fr', 'nl', 'no', 'nz'];
// Some codes have several features, such as Brazil and a disputed river island; together they are the country.
const merge = (map, f) => { const old = map.get(f.id); if (old) { old.geometry.coordinates.push(...f.geometry.coordinates); } else { map.set(f.id, f); } return map; };
const byId = new Map(load('10m_admin_0_countries_deu').map(pick).filter((f) => f.id !== '-99' && !FROM_ISO.includes(f.id)).reduce(merge, new Map()));
load('10m_admin_0_countries_iso').map(pick).filter((f) => FROM_ISO.includes(f.id)).reduce(merge, byId);
const land = { type: 'FeatureCollection', features: load('10m_land').map((f) => ({ type: 'Feature', properties: {}, geometry: fix(f.geometry) })) };
const features = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
// Coarser copies of the land and the borders for the region view and the globe; only the magnifier needs full detail.
const full = topology({ countries: { type: 'FeatureCollection', features }, land });
const weighted = presimplify(full, sphericalTriangleArea);
function level(limit, grid) {
    const topo = simplify(weighted, limit);
    const layer = (name) => ({ type: 'FeatureCollection', features: feature(topo, topo.objects[name]).features.map((f) => ({ type: 'Feature', id: f.id, properties: {}, geometry: f.geometry && { type: 'MultiPolygon', coordinates: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).filter((p) => { const a = geoArea({ type: 'Polygon', coordinates: p }); return a > limit && a < 6.2; }) } })).filter((f) => f.geometry?.coordinates.length) });
    return topology({ countries: layer('countries'), land: layer('land') }, grid);
}
const text = JSON.stringify({ source: 'Natural Earth 5.1.2', detail: topology({ countries: { type: 'FeatureCollection', features }, land }, 1e6), region: level(1.2e-7, 1e5), globe: level(4e-6, 1e4) });
writeFileSync('world.json', text);
console.log(features.length, 'features', (text.length / 1e6).toFixed(2), 'MB, gzip', (gzipSync(text).length / 1e6).toFixed(2), 'MB');
