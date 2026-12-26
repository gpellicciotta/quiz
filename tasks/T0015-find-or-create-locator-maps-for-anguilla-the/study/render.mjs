// world TopoJSON -> one locator map per country. No network, no text in the image, same input gives the same bytes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { geoArea, geoCentroid, geoCircle, geoContains, geoDistance, geoGraticule10, geoOrthographic, geoPath, geoRotation } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import sharp from 'sharp';
const [, , design, out, ...only] = process.argv;
const W = 600, H = 450, KM = 6371;
const C = { sea: '#cfe4f0', land: '#f4efe0', border: '#a9a390', hit: '#d62f1f', ring: '#8c1208', frame: '#5b6770' };
const world = JSON.parse(readFileSync('world.json', 'utf8'));
const countries = feature(world.detail, world.detail.objects.countries).features;
// Each piece of land and border carries its center and radius, so that a view skips what lies outside it.
const cap = (points) => { const c = geoCentroid({ type: 'MultiPoint', coordinates: points }); return { c, r: Math.max(...points.map((pt) => geoDistance(pt, c))) }; };
const pieces = (topo) => ({
    land: feature(topo, topo.objects.land).features.flatMap((f) => polygons(f).map((p) => ({ data: p, ...cap(p[0]) }))),
    lines: mesh(topo, topo.objects.countries, (a, b) => a !== b).coordinates.map((l) => ({ data: l, ...cap(l) })),
});
const near = (list, center, reach) => list.filter((x) => geoDistance(x.c, center) < reach + x.r).map((x) => x.data);
const polygons = (f) => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
const DETAIL = pieces(world.detail), REGION = pieces(world.region), GLOBE = pieces(world.globe);
const f1 = (d) => d?.replace(/\d+\.\d+/g, (n) => Number(n).toFixed(1)) ?? '';
// Center on the main part: the polygons that hold most of the area, so far-away islands do not pull the map into the sea.
function shape(f) {
    const parts = polygons(f).map((coordinates) => { const g = { type: 'Polygon', coordinates }; return { g, area: geoArea(g), c: geoCentroid(g) }; }).sort((a, b) => b.area - a.area);
    const total = parts.reduce((s, p) => s + p.area, 0);
    const core = [parts[0]];
    for (const p of parts.slice(1)) { if (geoDistance(p.c, parts[0].c) * KM < 2500 && p.area > total * 0.002) { core.push(p); } }
    const g = { type: 'MultiPolygon', coordinates: core.map((p) => p.g.coordinates) };
    const center = geoCentroid(g);
    const radius = Math.max(...core.flatMap((p) => p.g.coordinates[0].map((pt) => geoDistance(pt, center)))) * KM;
    return { parts, center, radius, km2: total * KM ** 2 };
}
function view(f, s, { cx, cy, r, scale, center, id, graticule, dots = true, clip = 90 }) {
    const p = geoOrthographic().rotate([-center[0], -center[1]]).translate([cx, cy]).scale(scale).clipAngle(Math.min(clip, 90)).precision(0.3);
    const path = geoPath(p);
    const source = scale > 3000 ? DETAIL : scale > 300 ? REGION : GLOBE;
    const reach = scale > 300 ? Math.asin(Math.min(1, Math.hypot(W, H) / 2 / scale)) + 0.02 : Math.PI / 2;
    const land = { type: 'MultiPolygon', coordinates: near(source.land, center, reach) };
    const borders = { type: 'MultiLineString', coordinates: near(source.lines, center, reach) };
    if (scale > 300) { p.clipAngle(Math.min(90, reach * 57.3 + 1)); }
    const small = !dots ? '' : s.parts.filter((q) => q.area * scale * scale < 9 && geoDistance(q.c, center) < Math.PI / 2)
        .map((q) => p(q.c)).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>`).join('');
    return { p, svg: `<g clip-path="url(#${id})"><path d="${f1(path({ type: 'Sphere' }))}" fill="${C.sea}"/>${graticule ? `<path d="${f1(path(geoGraticule10()))}" fill="none" stroke="#fff" stroke-width=".6"/>` : ''}`
        + `<path d="${f1(path(land))}" fill="${C.land}"/><path d="${f1(path(f))}" fill="${C.hit}"/><path d="${f1(path(land))}" fill="none" stroke="${C.border}" stroke-width=".5"/><path d="${f1(path(borders))}" fill="none" stroke="${C.border}" stroke-width=".7"/><g fill="${C.hit}">${small}</g></g>` };
}
function landShare(center, width, f) {
    const R = width / 2 / KM; let hit = 0, n = 0;
    for (const a of [0.3, 0.55, 0.8, 1]) { for (let k = 0; k < 24; k++) {
        const pt = geoRotation([-center[0], -center[1]]).invert(geoRotation([0, 0, k * 15])([a * R * 57.3, 0])); n++;
        if (GLOBE.land.some((x) => geoDistance(x.c, pt) <= x.r && geoContains({ type: 'Polygon', coordinates: x.data }, pt)) && !geoContains(f, pt)) { hit++; }
    } }
    return hit / n;
}
const tilt = ([lon, lat], k) => [lon, lat * k];
const clipDef = (id, cx, cy, r) => `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`;
const circle = (cx, cy, r, w = 2, stroke = C.frame) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
// The magnifier shows the country at a readable size, with a line to its place on the map.
function magnifier(f, s, from, [mx, my, mr]) {
    const scale = mr * 0.62 / Math.sin(Math.min(1.2, Math.max(s.radius, 1.2) / KM));
    const v = view(f, s, { cx: mx, cy: my, r: mr, scale, center: s.center, id: 'm', dots: true, clip: Math.min(90, 3 * 57.3 * mr / scale) });
    const [x, y] = from; const a = Math.atan2(my - y, mx - x);
    return { defs: clipDef('m', mx, my, mr), svg: `${circle(x, y, 9, 2, C.ring)}<line x1="${(x + 9 * Math.cos(a)).toFixed(1)}" y1="${(y + 9 * Math.sin(a)).toFixed(1)}" x2="${(mx - mr * Math.cos(a)).toFixed(1)}" y2="${(my - mr * Math.sin(a)).toFixed(1)}" stroke="${C.ring}" stroke-width="1.5"/>${v.svg}${circle(mx, my, mr, 2.5, C.ring)}` };
}
// A country that covers only a few pixels gets a ring around all its islands.
function groupRing(s, scale, x, y) {
    if (s.km2 / KM ** 2 * scale ** 2 > 120) { return ''; }
    const reach = Math.max(...s.parts.map((q) => Math.min(geoDistance(q.c, s.center), 0.5)));
    return circle(x.toFixed(1), y.toFixed(1), Math.max(11, Math.sin(reach) * scale + 9).toFixed(1), 2, C.ring);
}
function draw(f) {
    const s = shape(f); const parts = []; let defs = '';
    if (design === 'globe') {
        const r = 218; const main = { cx: 225, cy: 225, r, scale: r, center: tilt(s.center, 0.75), id: 'g', graticule: true };
        const v = view(f, s, main); defs += clipDef('g', main.cx, main.cy, r); parts.push(v.svg, circle(main.cx, main.cy, r, 1));
        const px = 2 * s.radius / KM * r;
        if (px < 40 && s.km2 > 1) { const m = magnifier(f, s, v.p(s.center), [505, 345, 90]); defs += m.defs; parts.push(m.svg); }
    }
    else {
        // The window grows with the country: at least 4200 km wide, so that the coasts around it are recognizable.
        let width = Math.max(4200, s.radius * 2 * 2.6);
        // Widen the window until at least 4% of it is land outside the country, for islands far from any coast.
        while (width < 11000 && landShare(s.center, width, f) < 0.04) { width *= 1.25; }
        if (width > 11000) {
            const r = 218; const main = { cx: 300, cy: 225, r, scale: r, center: tilt(s.center, 0.75), id: 'g', graticule: true };
            const v = view(f, s, main); const [x, y] = v.p(s.center); parts.push(v.svg, circle(300, 225, r, 1), groupRing(s, r, x, y)); defs += clipDef('g', 300, 225, r);
        }
        else {
            const scale = W / 2 / Math.sin(width / 2 / KM);
            const v = view(f, s, { cx: 300, cy: 225, scale, center: s.center, id: 'r', graticule: true });
            defs += `<clipPath id="r"><rect width="${W}" height="${H}"/></clipPath>`; parts.push(v.svg);
            const g = 66; const mini = geoOrthographic().rotate([-s.center[0], -s.center[1] * 0.75]).translate([g + 8, g + 8]).scale(g).clipAngle(90);
            const mp = geoPath(mini); const land = { type: 'MultiPolygon', coordinates: GLOBE.land.map((x) => x.data) }; const box = geoCircle().center(s.center).radius(Math.max(6, width / 2 / KM * 57.3 * 0.8))();
            parts.push(`<circle cx="${g + 8}" cy="${g + 8}" r="${g + 4}" fill="#fff"/><path d="${f1(mp({ type: 'Sphere' }))}" fill="${C.sea}"/><path d="${f1(mp(land))}" fill="#b9b29a"/><path d="${f1(mp(box))}" fill="${C.hit}" fill-opacity=".25" stroke="${C.hit}" stroke-width="1.5"/>${circle(g + 8, g + 8, g, 1)}`);
            if (2 * s.radius / KM * scale < 34 && s.km2 > 1) { const m = magnifier(f, s, [300, 225], [505, 355, 86]); defs += m.defs; parts.push(m.svg); }
            else { parts.push(groupRing(s, scale, 300, 225)); }
        }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs><rect width="${W}" height="${H}" fill="#fff"/>${parts.join('')}</svg>`;
}
mkdirSync(out, { recursive: true });
let bytes = 0, max = 0; const start = Date.now();
const todo = countries.filter((f) => only.length === 0 ? f.id !== 'um' : only.includes(f.id));
await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) {
    const f = todo.shift(); const image = await sharp(Buffer.from(draw(f)), { density: 144 }).resize(W, H).webp({ quality: 85 }).toBuffer();
    writeFileSync(`${out}/${f.id}.webp`, image); bytes += image.length; max = Math.max(max, image.length);
} }));
console.log(design, 'total', (bytes / 1e6).toFixed(2), 'MB, largest', Math.round(max / 1024), 'KB,', ((Date.now() - start) / 1000).toFixed(1), 's');
