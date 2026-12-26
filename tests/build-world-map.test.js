import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { geoArea, geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildWorld, LAYERS, loadLayers } from '../scripts/build-world-map.js';

const run = promisify(execFile);
const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'build-world-map.js');

// A square of land with its southwest corner at the given place, with its outer ring clockwise or not.
function square(code, longitude, latitude, size = 4, clockwise = true) {
    const ring = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]].map(([x, y]) => [longitude + x * size, latitude + y * size]);
    return { type: 'Feature', properties: { ISO_A2_EH: code }, geometry: { type: 'Polygon', coordinates: [clockwise ? ring : ring.reverse()] } };
}

const collection = (...features) => ({ type: 'FeatureCollection', features });

const LAYER_DATA = {
    countries: collection(square('BR', 0, 0), square('BR', 10, 0), square('FR', 20, 0, 9), square('-99', 40, 0), square('BE', 50, 0, 4, false)),
    iso: collection(square('FR', 20, 0), square('YT', 25, 5), square('BE', 60, 0)),
    land: collection(square('', 0, 0), square('', 10, 0), square('', 20, 0, 9), square('', 40, 0), square('', 50, 0)),
};

describe('buildWorld', () => {
    const world = buildWorld(LAYER_DATA);
    const shapes = new Map(feature(world.detail, world.detail.objects.countries).features.map((shape) => [shape.id, shape]));

    it('names the source and holds three levels of detail', () => {
        expect(world.source).toMatch(/Natural Earth \d+\.\d+\.\d+/);
        for (const level of ['detail', 'region', 'globe']) {
            expect(Object.keys(world[level].objects).sort()).toEqual(['countries', 'land']);
        }
    });

    it('joins the features of one country and leaves out features without a country', () => {
        expect([...shapes.keys()]).toEqual(['be', 'br', 'fr', 'yt']);
        expect(geoContains(shapes.get('br'), [2, 2])).toBe(true);
        expect(geoContains(shapes.get('br'), [12, 2])).toBe(true);
    });

    it('takes a dependent territory and its parent from the ISO layer, and other countries from the standard layer', () => {
        expect(geoContains(shapes.get('yt'), [27, 7])).toBe(true);
        expect(geoContains(shapes.get('fr'), [27, 7])).toBe(false);
        expect(geoContains(shapes.get('be'), [52, 2])).toBe(true);
    });

    it('turns a ring that runs the wrong way around, so that no shape covers most of the globe', () => {
        for (const shape of shapes.values()) {
            expect(geoArea(shape)).toBeLessThan(0.1);
        }
    });
});

describe('loadLayers', () => {
    let directory;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-world-map-'));
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    const text = JSON.stringify(collection(square('BE', 0, 0)));
    const layers = { land: { file: 'land.geojson', sha256: createHash('sha256').update(text).digest('hex') } };

    it('downloads a missing layer once, keeps it, and then reads the kept file', async () => {
        const requested = [];
        const download = async (url) => {
            requested.push(url);
            return Buffer.from(text);
        };
        const first = await loadLayers(directory, { layers, download });
        const second = await loadLayers(directory, { layers, download });
        expect(first.land.features).toHaveLength(1);
        expect(second).toEqual(first);
        expect(requested).toHaveLength(1);
        expect(requested[0]).toMatch(/^https:\/\/raw\.githubusercontent\.com\/nvkelso\/natural-earth-vector\/v\d+\.\d+\.\d+\/geojson\/land\.geojson$/);
    });

    it('rejects a layer with other content than the pinned version, and does not keep a bad download', async () => {
        const download = async () => Buffer.from('other');
        await expect(loadLayers(directory, { layers, download })).rejects.toThrow(/land\.geojson/);
        expect(existsSync(path.join(directory, 'land.geojson'))).toBe(false);
        await writeFile(path.join(directory, 'land.geojson'), 'other');
        await expect(loadLayers(directory, { layers, download: null })).rejects.toThrow(/land\.geojson/);
    });

    it('names a missing file when it may not download', async () => {
        await expect(loadLayers(directory, { layers, download: null })).rejects.toThrow(/land\.geojson/);
    });
});

describe('the build script', () => {
    it('pins three layers', () => {
        expect(Object.keys(LAYERS).sort()).toEqual(['countries', 'iso', 'land']);
    });

    it('exits with code 1 for a source folder without the layers', async () => {
        const directory = await mkdtemp(path.join(tmpdir(), 'quiz-world-map-cli-'));
        const error = await run(process.execPath, [script, '--source', directory]).catch((failure) => failure);
        await rm(directory, { recursive: true, force: true });
        expect(error.code).toBe(1);
        expect(error.stderr).toContain('--source');
    });

    it('lists the layers on a dry run and downloads nothing', async () => {
        const { stdout } = await run(process.execPath, [script, '--dry-run']);
        expect(stdout).toContain('Dry run');
        expect(stdout).toContain(LAYERS.land.file);
    });
});
