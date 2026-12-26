#!/usr/bin/env node
// Builds scripts/world-map.json, the shapes of all countries and territories, from Natural Earth data.
// The devops action "build-world-map" runs this script; see docs/devops.md.
// Only this step needs the network; draw-map.js draws the maps from the file that it writes.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { geoArea } from 'd3-geo';
import { feature } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify, sphericalTriangleArea } from 'topojson-simplify';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = path.join(REPO_ROOT, 'scripts', 'world-map.json');
const CACHE = path.join(REPO_ROOT, 'work', 'natural-earth');

export const NATURAL_EARTH_VERSION = '5.1.2';
const DOWNLOAD_URL = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v${NATURAL_EARTH_VERSION}/geojson/`;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

// The "deu" variant keeps disputed areas with one country: Crimea with Ukraine, and Kosovo and Western Sahara on their own.
export const LAYERS = {
    countries: { file: 'ne_10m_admin_0_countries_deu.geojson', sha256: 'fc4d56c6bc256f779e0ba21579f81d64885f5296dba3c23c3e78a9b89a7aa0fb' },
    iso: { file: 'ne_10m_admin_0_countries_iso.geojson', sha256: '60eb10aa951f5872507c9436937508b09be4b43dc9fa7aad7644f23ef12e1cad' },
    land: { file: 'ne_10m_land.geojson', sha256: '1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416' },
};

// The ISO layer has the dependent territories that the other layer draws as a part of their parent country.
// The parents come from it too, so that no place belongs to both; its other countries miss their disputed areas.
const TERRITORIES = ['bq', 'bv', 'cc', 'cx', 'gf', 'gp', 'mq', 're', 'sj', 'tk', 'yt'];
const PARENTS = ['au', 'fr', 'nl', 'no', 'nz'];
const FROM_ISO = new Set([...TERRITORIES, ...PARENTS]);
const NO_CODE = '-99';

// Each level holds the coordinates on a grid and drops details below an area, in steradians.
const DETAIL_GRID = 1e6;
const REGION = { smallest: 1.2e-7, grid: 1e5 };
const GLOBE = { smallest: 4e-6, grid: 1e4 };
const HALF_GLOBE = 2 * Math.PI;

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const USAGE = `Usage: node scripts/build-world-map.js [--source <folder>] [--dry-run]

Builds scripts/world-map.json from three layers of Natural Earth ${NATURAL_EARTH_VERSION}.

Options:
  --source <folder>  read the layers from this folder instead of downloading them into work/natural-earth/
  --dry-run          report the layers and write nothing
  --help             show this help
`;

/** A problem with the layers that the user can solve. */
export class WorldMapError extends Error {}

const polygonsOf = (geometry) => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

// d3 reads a ring that runs the wrong way around as everything outside it, so each ring gets the right direction.
function orient(ring, isOuter) {
    const isClockwise = geoArea({ type: 'Polygon', coordinates: [ring] }) <= HALF_GLOBE;
    return isClockwise === isOuter ? ring : [...ring].reverse();
}

function toShape(source) {
    const coordinates = polygonsOf(source.geometry).map((polygon) => polygon.map((ring, index) => orient(ring, index === 0)));
    const code = source.properties.ISO_A2_EH;
    return { type: 'Feature', id: code?.toLowerCase(), properties: {}, geometry: { type: 'MultiPolygon', coordinates } };
}

// Joins the features of one country, such as Brazil and a river island that the data lists apart.
function joinShapes(shapes) {
    const joined = new Map();
    for (const shape of shapes) {
        const known = joined.get(shape.id);
        if (known === undefined) {
            joined.set(shape.id, shape);
        }
        else {
            known.geometry.coordinates.push(...shape.geometry.coordinates);
        }
    }
    return [...joined.values()].sort((a, b) => a.id.localeCompare(b.id));
}

const collection = (features) => ({ type: 'FeatureCollection', features });

function simplifiedLevel(weighted, { smallest, grid }) {
    const simplified = simplify(weighted, smallest);
    const layer = (name) => {
        const shapes = feature(simplified, simplified.objects[name]).features.filter((shape) => shape.geometry !== null);
        return collection(shapes.map((shape) => {
            // A ring that collapsed to a line has no area, or covers the globe by a rounding error.
            const coordinates = polygonsOf(shape.geometry).filter((polygon) => {
                const area = geoArea({ type: 'Polygon', coordinates: polygon });
                return area > smallest && area < HALF_GLOBE;
            });
            return { type: 'Feature', id: shape.id, properties: {}, geometry: { type: 'MultiPolygon', coordinates } };
        }).filter((shape) => shape.geometry.coordinates.length > 0));
    };
    return topology({ countries: layer('countries'), land: layer('land') }, grid);
}

/**
 * Builds the world file from the Natural Earth layers.
 * @param {{ countries: object, iso: object, land: object }} layers the GeoJSON feature collections
 * @returns {{ source: string, detail: object, region: object, globe: object }} three TopoJSON topologies, each with
 *   the objects "countries", with a lowercase country code as the id of each shape, and "land"
 */
export function buildWorld(layers) {
    const hasCode = (source) => ![NO_CODE, undefined].includes(source.properties.ISO_A2_EH);
    const shapes = (layer, wanted) => layer.features.filter(hasCode).map(toShape).filter(wanted);
    const countries = collection(joinShapes([
        ...shapes(layers.countries, (shape) => !FROM_ISO.has(shape.id)),
        ...shapes(layers.iso, (shape) => FROM_ISO.has(shape.id)),
    ]));
    // The land shows disputed areas that belong to no country here, such as the Golan Heights.
    const land = collection(layers.land.features.map(toShape).map((shape) => ({ ...shape, id: undefined })));
    const weighted = presimplify(topology({ countries, land }), sphericalTriangleArea);
    return {
        source: `Natural Earth ${NATURAL_EARTH_VERSION}`,
        detail: topology({ countries, land }, DETAIL_GRID),
        region: simplifiedLevel(weighted, REGION),
        globe: simplifiedLevel(weighted, GLOBE),
    };
}

async function downloadFile(url) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) {
        throw new WorldMapError(`The download of ${url} failed with status ${response.status}.`);
    }
    return Buffer.from(await response.arrayBuffer());
}

/**
 * Reads the layers from a folder, after downloading the missing ones into it.
 * @param {string} directory the folder with the layer files
 * @param {{ layers?: object, download?: ((url: string) => Promise<Buffer>) | null }} options the pinned layers, and
 *   the download function, or null to read existing files only
 * @returns {Promise<Record<string, object>>} the parsed layers by name
 * @throws {WorldMapError} for a missing file, or a file that differs from the pinned version
 */
export async function loadLayers(directory, { layers = LAYERS, download = downloadFile } = {}) {
    const loaded = {};
    for (const [name, { file, sha256 }] of Object.entries(layers)) {
        const target = path.join(directory, file);
        const isKept = existsSync(target);
        if (!isKept && download === null) {
            throw new WorldMapError(`The layer ${target} is missing; pass a folder with the three layers with --source.`);
        }
        const content = isKept ? readFileSync(target) : await download(DOWNLOAD_URL + file);
        if (createHash('sha256').update(content).digest('hex') !== sha256) {
            throw new WorldMapError(`The layer ${file} differs from the one in Natural Earth ${NATURAL_EARTH_VERSION}.`);
        }
        if (!isKept) {
            mkdirSync(directory, { recursive: true });
            writeFileSync(target, content);
        }
        loaded[name] = JSON.parse(content.toString('utf8'));
    }
    return loaded;
}

/**
 * Runs the build from the command line.
 * @param {string[]} argv the arguments after the script path
 * @returns {Promise<number>} the exit code
 */
export async function main(argv) {
    let values;
    try {
        ({ values } = parseArgs({
            args: argv,
            options: {
                'source': { type: 'string' },
                'dry-run': { type: 'boolean', default: false },
                'help': { type: 'boolean', default: false },
            },
        }));
    }
    catch (error) {
        process.stderr.write(`Error: ${error.message}\n\n${USAGE}`);
        return EXIT_USAGE;
    }
    if (values.help) {
        process.stdout.write(USAGE);
        return EXIT_OK;
    }
    if (values['dry-run']) {
        const files = Object.values(LAYERS).map(({ file }) => `  ${file}`);
        const origin = values.source ?? DOWNLOAD_URL;
        process.stdout.write(`Dry run: the build would write scripts/world-map.json from ${origin}\n${files.join('\n')}\nNothing was written.\n`);
        return EXIT_OK;
    }
    try {
        const layers = values.source === undefined
            ? await loadLayers(CACHE)
            : await loadLayers(path.resolve(values.source), { download: null });
        const world = buildWorld(layers);
        const text = JSON.stringify(world);
        writeFileSync(TARGET, text);
        const count = world.detail.objects.countries.geometries.length;
        process.stdout.write(`Wrote scripts/world-map.json with ${count} shapes, ${(text.length / 1e6).toFixed(1)} MB, from ${world.source}.\n`);
        return EXIT_OK;
    }
    catch (error) {
        process.stderr.write(`Error: ${error instanceof WorldMapError ? error.message : error.stack}\n`);
        return EXIT_FAILURE;
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}
