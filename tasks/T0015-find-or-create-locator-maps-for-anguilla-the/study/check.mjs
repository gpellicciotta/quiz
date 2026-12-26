import { readFileSync } from 'node:fs';
import { geoArea, geoCentroid, geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
const topo = JSON.parse(readFileSync('world.json', 'utf8')).detail;
const fs = feature(topo, topo.objects.countries).features;
const src = new Map(JSON.parse(readFileSync(process.argv[2], 'utf8')).map((c) => [c.cca2.toLowerCase(), c]));
const bad = [], area = [];
for (const f of fs) {
    const c = src.get(f.id); if (!c) { console.log('not in source', f.id); continue; }
    const km2 = geoArea(f) * 6371 ** 2; const d = geoDistance(geoCentroid(f), [c.latlng[1], c.latlng[0]]) * 6371;
    const size = Math.sqrt(km2);
    if (d > Math.max(150, size * 0.6)) { bad.push(`${f.id} ${c.name.common} ${Math.round(d)}km off`); }
    const r = km2 / c.area; if (r < 0.7 || r > 1.4) { area.push(`${f.id} ${c.name.common} map ${Math.round(km2)} vs ${c.area}`); }
}
console.log('without shape:', [...src.keys()].filter((k) => !fs.some((f) => f.id === k)).join(' ') || 'none');
console.log('position differs:', bad.join('; ')); console.log('area differs:', area.join('; '));
const at = (n, p) => console.log(n, '->', fs.filter((f) => geoContains(f, p)).map((f) => f.id).join(',') || 'nobody');
at('Crimea', [34.2, 45.3]); at('Western Sahara (west)', [-13.5, 25.5]); at('Golan', [35.8, 33.0]); at('Hargeisa', [44.06, 9.56]); at('N. Cyprus', [33.6, 35.3]); at('Ramallah', [35.2, 31.9]); at('Taipei', [121.5, 25.0]); at('Pristina', [21.15, 42.66]); at('Srinagar', [74.8, 34.1]); at('Gilgit', [74.3, 35.9]); at('Aksai Chin', [79.5, 35.2]); at('Essequibo', [-59.5, 6.0]);
