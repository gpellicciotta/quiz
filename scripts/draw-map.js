// Draws the locator map of one country from scripts/world-map.json, without network access.
// The map shows the country among its neighbors, a small globe with the place of that region, and a magnifier
// for a tiny country. It holds no text, because a name would give the answer of a quiz question away.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    geoArea, geoCentroid, geoCircle, geoContains, geoDistance, geoGraticule10, geoOrthographic, geoPath, geoRotation,
} from 'd3-geo';
import sharp from 'sharp';
import { feature, mesh } from 'topojson-client';

const WORLD_FILE = fileURLToPath(new URL('./world-map.json', import.meta.url));

/** All colors of the maps; run `import-bank countries` after a change to draw the maps of the bank again. */
export const COLORS = {
    highlight: '#d62f1f',
    ring: '#8c1208',
    land: '#f4efe0',
    globeLand: '#b9b29a',
    sea: '#cfe4f0',
    border: '#a9a390',
    grid: '#ffffff',
    frame: '#5b6770',
    background: '#ffffff',
};

export const MAP_WIDTH = 600;
export const MAP_HEIGHT = 450;
const QUALITY = 85;
// The SVG is rendered at twice its size and then scaled down, which smooths thin lines.
const RENDER_DENSITY = 144;

const EARTH_RADIUS_KM = 6371;
const DEGREES = 180 / Math.PI;
const CENTER = [MAP_WIDTH / 2, MAP_HEIGHT / 2];

// The region window grows with the country; a country that needs a wider window gets the whole globe.
const SMALLEST_WINDOW_KM = 4200;
const LARGEST_WINDOW_KM = 11000;
const WINDOW_PER_COUNTRY = 2.6;
const WINDOW_GROWTH = 1.25;
const LEAST_LAND_SHARE = 0.04;
// A globe turns toward the equator, so that the continents keep a familiar place.
const GLOBE_TILT = 0.75;
const LARGE_GLOBE = { x: CENTER[0], y: CENTER[1], radius: 218 };
const SMALL_GLOBE = { x: 74, y: 74, radius: 66 };
const MAGNIFIER = { x: 505, y: 355, radius: 86 };

// The sizes, in pixels, at which a country is too small to see on the map.
const MAGNIFY_BELOW = 34;
const RING_BELOW_AREA = 120;
const DOT_BELOW_AREA = 9;
const DOT_RADIUS = 3;
const RING_RADIUS = 11;
const LARGEST_GROUP_RING = 70;
// The magnifier needs a usable shape; the one of Vatican City is too small and coarse for it.
const SMALLEST_SHAPE_KM2 = 1;

// A view takes the level of detail that fits its scale, the radius of the globe in pixels.
const DETAIL_SCALE = 3000;
const REGION_SCALE = 300;

const polygonsOf = (geometry) => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
const toPolygon = (coordinates) => ({ type: 'Polygon', coordinates });
const round = (value) => Number(value.toFixed(1));
const roundPath = (data) => (data ?? '').replace(/-?\d+\.\d+/g, (number) => Number(number).toFixed(1));

/**
 * Reads the world file that build-world-map.js writes.
 * @param {string} [file] the path of the file
 * @returns {{ source: string, detail: object, region: object, globe: object }}
 */
export function loadWorld(file = WORLD_FILE) {
    return JSON.parse(readFileSync(file, 'utf8'));
}

// Each piece carries its center and its reach, so that a view can skip the pieces outside it.
function piece(coordinates, points) {
    const center = geoCentroid({ type: 'MultiPoint', coordinates: points });
    return { coordinates, center, reach: Math.max(...points.map((point) => geoDistance(point, center))) };
}

function toPieces(topology) {
    const { countries, land } = topology.objects;
    return {
        land: feature(topology, land).features.flatMap((shape) => polygonsOf(shape.geometry)).map((polygon) => piece(polygon, polygon[0])),
        borders: mesh(topology, countries, (a, b) => a !== b).coordinates.map((line) => piece(line, line)),
    };
}

function piecesNear(pieces, center, reach) {
    return pieces.filter((candidate) => geoDistance(candidate.center, center) < reach + candidate.reach).map((candidate) => candidate.coordinates);
}

/**
 * Measures a country around its main part, so that far islands do not pull the map away from it.
 * @param {object} shape the GeoJSON feature of the country
 * @returns {{ shape: object, islands: { center: number[], area: number }[], center: number[], radius: number, area: number }}
 *   the radius in km, and the areas in steradians
 */
function measure(shape) {
    const islands = polygonsOf(shape.geometry).map((coordinates) => {
        const polygon = toPolygon(coordinates);
        return { coordinates, area: geoArea(polygon), center: geoCentroid(polygon) };
    }).sort((a, b) => b.area - a.area);
    const area = islands.reduce((sum, island) => sum + island.area, 0);
    const [largest] = islands;
    const isNear = (island) => geoDistance(island.center, largest.center) * EARTH_RADIUS_KM < 2500;
    const main = islands.filter((island) => island === largest || (isNear(island) && island.area > area * 0.002));
    const center = geoCentroid({ type: 'MultiPolygon', coordinates: main.map((island) => island.coordinates) });
    const radius = EARTH_RADIUS_KM * Math.max(...main.flatMap((island) => island.coordinates[0].map((point) => geoDistance(point, center))));
    return { shape, islands, center, radius, area };
}

const circle = ({ x, y, radius }, width, color, attributes = '') => `<circle ${attributes}cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const fillPath = (data, color) => `<path d="${roundPath(data)}" fill="${color}"/>`;
const strokePath = (data, color, width) => `<path d="${roundPath(data)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const tilt = ([longitude, latitude]) => [longitude, latitude * GLOBE_TILT];

function projectionAt(center, x, y, scale) {
    return geoOrthographic().rotate([-center[0], -center[1]]).translate([x, y]).scale(scale).clipAngle(90).precision(0.3);
}

/**
 * Creates the drawer of the locator maps.
 * @param {object} world the content of the world file
 * @returns {{ has: (id: string) => boolean, svg: (id: string) => string, image: (id: string) => Promise<Buffer> }}
 *   functions that take a lowercase country code; `svg` and `image` throw a RangeError for a code without a shape
 */
export function createMapDrawer(world) {
    const shapes = new Map(feature(world.detail, world.detail.objects.countries).features.map((shape) => [shape.id, shape]));
    const levels = { detail: toPieces(world.detail), region: toPieces(world.region), globe: toPieces(world.globe) };

    function levelFor(scale) {
        if (scale > DETAIL_SCALE) {
            return levels.detail;
        }
        return scale > REGION_SCALE ? levels.region : levels.globe;
    }

    // Draws the land, the borders, and the highlighted country inside a clip path.
    function drawView(country, { center, x, y, scale, clip }) {
        const projection = projectionAt(center, x, y, scale);
        let reach = Math.PI / 2;
        if (scale > REGION_SCALE) {
            reach = Math.min(reach, Math.asin(Math.min(1, Math.hypot(MAP_WIDTH, MAP_HEIGHT) / 2 / scale)) + 0.02);
            projection.clipAngle(Math.min(90, reach * DEGREES + 1));
        }
        const level = levelFor(scale);
        const toPath = geoPath(projection);
        const land = toPath({ type: 'MultiPolygon', coordinates: piecesNear(level.land, center, reach) });
        const borders = toPath({ type: 'MultiLineString', coordinates: piecesNear(level.borders, center, reach) });
        const dots = country.islands
            .filter((island) => island.area * scale ** 2 < DOT_BELOW_AREA && geoDistance(island.center, center) < reach)
            .map((island) => projection(island.center))
            .map((place) => `<circle cx="${round(place[0])}" cy="${round(place[1])}" r="${DOT_RADIUS}"/>`);
        return [
            `<g clip-path="url(#${clip})">`,
            fillPath(toPath({ type: 'Sphere' }), COLORS.sea),
            strokePath(toPath(geoGraticule10()), COLORS.grid, 0.6),
            fillPath(land, COLORS.land),
            fillPath(toPath(country.shape), COLORS.highlight),
            strokePath(land, COLORS.border, 0.5),
            strokePath(borders, COLORS.border, 0.7),
            `<g fill="${COLORS.highlight}">${dots.join('')}</g>`,
            '</g>',
        ].join('');
    }

    // The share of a window that is land of other countries, sampled on four circles around the center.
    function landShare(country, windowWidth) {
        const reach = windowWidth / 2 / EARTH_RADIUS_KM;
        const toPlace = geoRotation([-country.center[0], -country.center[1]]).invert;
        const places = [0.3, 0.55, 0.8, 1].flatMap((part) => geoCircle().radius(part * reach * DEGREES).precision(15)().coordinates[0].slice(1).map(toPlace));
        const isLand = (place) => levels.globe.land.some((land) => geoDistance(land.center, place) <= land.reach && geoContains(toPolygon(land.coordinates), place));
        return places.filter((place) => isLand(place) && !geoContains(country.shape, place)).length / places.length;
    }

    // Islands far from any coast need a wider window, so that the player sees where they lie.
    function windowWidthFor(country) {
        let width = Math.max(SMALLEST_WINDOW_KM, country.radius * 2 * WINDOW_PER_COUNTRY);
        while (width <= LARGEST_WINDOW_KM && landShare(country, width) < LEAST_LAND_SHARE) {
            width *= WINDOW_GROWTH;
        }
        return width;
    }

    // Rings a country that covers only a few pixels: the whole group, or each island when they lie far apart.
    function drawRings(country, projection, scale) {
        if (country.area * scale ** 2 > RING_BELOW_AREA) {
            return '';
        }
        const [x, y] = projection(country.center);
        const places = country.islands.filter((island) => geoDistance(island.center, country.center) < Math.PI / 2).map((island) => projection(island.center));
        const radius = Math.max(RING_RADIUS, ...places.map((place) => Math.hypot(place[0] - x, place[1] - y) + 9));
        if (radius <= LARGEST_GROUP_RING) {
            return circle({ x, y, radius }, 2, COLORS.ring, 'class="ring" ');
        }
        const ringed = [];
        for (const place of places) {
            if (!ringed.some((other) => Math.hypot(place[0] - other[0], place[1] - other[1]) < 1.5 * RING_RADIUS)) {
                ringed.push(place);
            }
        }
        return ringed.map((place) => circle({ x: place[0], y: place[1], radius: RING_RADIUS }, 2, COLORS.ring, 'class="ring" ')).join('');
    }

    function drawMagnifier(country) {
        const { x, y, radius } = MAGNIFIER;
        const scale = radius * 0.62 / Math.sin(Math.max(country.radius, 1.2) / EARTH_RADIUS_KM);
        const angle = Math.atan2(y - CENTER[1], x - CENTER[0]);
        const along = (from, distance) => `${round(from[0] + distance * Math.cos(angle))} ${round(from[1] + distance * Math.sin(angle))}`;
        const line = `M${along(CENTER, 9)}L${along([x, y], -radius)}`;
        return [
            '<g class="magnifier">',
            circle({ x: CENTER[0], y: CENTER[1], radius: 9 }, 2, COLORS.ring),
            strokePath(line, COLORS.ring, 1.5),
            drawView(country, { center: country.center, x, y, scale, clip: 'magnifier' }),
            circle(MAGNIFIER, 2.5, COLORS.ring),
            '</g>',
        ].join('');
    }

    function drawSmallGlobe(country, windowWidth) {
        const { x, y, radius } = SMALL_GLOBE;
        const toPath = geoPath(projectionAt(tilt(country.center), x, y, radius));
        const region = geoCircle().center(country.center).radius(Math.max(6, windowWidth / 2 / EARTH_RADIUS_KM * DEGREES * 0.8))();
        return [
            `<circle cx="${x}" cy="${y}" r="${radius + 4}" fill="${COLORS.background}"/>`,
            fillPath(toPath({ type: 'Sphere' }), COLORS.sea),
            fillPath(toPath({ type: 'MultiPolygon', coordinates: levels.globe.land.map((land) => land.coordinates) }), COLORS.globeLand),
            `<path d="${roundPath(toPath(region))}" fill="${COLORS.highlight}" fill-opacity="0.25" stroke="${COLORS.highlight}" stroke-width="1.5"/>`,
            circle(SMALL_GLOBE, 1, COLORS.frame),
        ].join('');
    }

    function drawLargeGlobe(country) {
        const { x, y, radius } = LARGE_GLOBE;
        const center = tilt(country.center);
        return drawView(country, { center, x, y, scale: radius, clip: 'globe' })
            + circle(LARGE_GLOBE, 1, COLORS.frame)
            + drawRings(country, projectionAt(center, x, y, radius), radius);
    }

    function drawRegion(country, windowWidth) {
        const [x, y] = CENTER;
        const scale = MAP_WIDTH / 2 / Math.sin(windowWidth / 2 / EARTH_RADIUS_KM);
        const isTiny = 2 * country.radius / EARTH_RADIUS_KM * scale < MAGNIFY_BELOW;
        const hasShape = country.area * EARTH_RADIUS_KM ** 2 > SMALLEST_SHAPE_KM2;
        return drawView(country, { center: country.center, x, y, scale, clip: 'region' })
            + drawSmallGlobe(country, windowWidth)
            + (isTiny && hasShape ? drawMagnifier(country) : drawRings(country, projectionAt(country.center, x, y, scale), scale));
    }

    function svg(id) {
        const shape = shapes.get(id);
        if (shape === undefined) {
            throw new RangeError(`The world file has no shape for "${id}".`);
        }
        const country = measure(shape);
        const windowWidth = windowWidthFor(country);
        const clipCircle = (name, { x, y, radius }) => `<clipPath id="${name}"><circle cx="${x}" cy="${y}" r="${radius}"/></clipPath>`;
        return [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${MAP_WIDTH}" height="${MAP_HEIGHT}" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}">`,
            `<defs>${clipCircle('globe', LARGE_GLOBE)}${clipCircle('magnifier', MAGNIFIER)}`,
            `<clipPath id="region"><rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}"/></clipPath></defs>`,
            `<rect width="${MAP_WIDTH}" height="${MAP_HEIGHT}" fill="${COLORS.background}"/>`,
            windowWidth > LARGEST_WINDOW_KM ? drawLargeGlobe(country) : drawRegion(country, windowWidth),
            '</svg>',
        ].join('');
    }

    return {
        has: (id) => shapes.has(id),
        svg,
        image: async (id) => sharp(Buffer.from(svg(id)), { density: RENDER_DENSITY }).resize(MAP_WIDTH, MAP_HEIGHT).webp({ quality: QUALITY }).toBuffer(),
    };
}
