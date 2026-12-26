import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea, geoContains } from 'd3-geo';
import sharp from 'sharp';
import { feature } from 'topojson-client';
import { beforeAll, describe, expect, it } from 'vitest';
import { COLORS, createMapDrawer, loadWorld, MAP_HEIGHT, MAP_WIDTH } from '../scripts/draw-map.js';

const bankDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'countries');
const bank = JSON.parse(readFileSync(path.join(bankDirectory, 'bank.json'), 'utf8'));
const EARTH_RADIUS_KM = 6371;
const PHONE_WIDTH = 240;

// Counts the pixels in the highlight color when a phone shows the image at 240 pixels wide.
async function highlightedPixels(image) {
    const [red, green, blue] = COLORS.highlight.match(/[0-9a-f]{2}/gi).map((part) => Number.parseInt(part, 16));
    const { data, info } = await sharp(image).resize(PHONE_WIDTH).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let count = 0;
    for (let index = 0; index < data.length; index += info.channels) {
        if (Math.abs(data[index] - red) + Math.abs(data[index + 1] - green) + Math.abs(data[index + 2] - blue) < 160) {
            count++;
        }
    }
    return count;
}

let world;
let drawer;
let shapes;

beforeAll(() => {
    world = loadWorld();
    drawer = createMapDrawer(world);
    shapes = new Map(feature(world.detail, world.detail.objects.countries).features.map((shape) => [shape.id, shape]));
});

describe('the world file', () => {
    it('has one shape for every item of the countries bank', () => {
        expect(bank.items.map((item) => item.id).filter((id) => !shapes.has(id))).toEqual([]);
    });

    it('gives disputed places to the country that the documentation names', () => {
        const owner = (place) => [...shapes.values()].filter((shape) => geoContains(shape, place)).map((shape) => shape.id);
        expect(owner([34.2, 45.3]), 'Crimea').toEqual(['ua']);
        expect(owner([21.15, 42.66]), 'Pristina').toEqual(['xk']);
        expect(owner([-13.5, 25.5]), 'Western Sahara').toEqual(['eh']);
        expect(owner([33.6, 35.3]), 'Northern Cyprus').toEqual(['cy']);
        expect(owner([44.06, 9.56]), 'Hargeisa').toEqual(['so']);
    });

    it('keeps the whole area of countries that the data splits or disputes', () => {
        const area = (id) => geoArea(shapes.get(id)) * EARTH_RADIUS_KM ** 2;
        expect(area('br') / 8_515_767).toBeCloseTo(1, 1);
        expect(area('gy') / 214_969).toBeCloseTo(1, 1);
        expect(area('kz') / 2_724_900).toBeCloseTo(1, 1);
        expect(area('fr') / 551_695).toBeCloseTo(1, 1);
    });
});

describe('createMapDrawer', () => {
    it('draws a WebP image of the fixed size', async () => {
        const metadata = await sharp(await drawer.image('be')).metadata();
        expect(metadata).toMatchObject({ format: 'webp', width: MAP_WIDTH, height: MAP_HEIGHT });
    });

    it.each(['be', 'us', 'ai', 'va', 'pn'])('shows the highlight of "%s" at the size of a phone', async (id) => {
        expect(await highlightedPixels(await drawer.image(id))).toBeGreaterThan(8);
    });

    it('puts no text in the image, because a name would give the answer away', () => {
        expect(drawer.svg('vg')).not.toMatch(/<text|<title|<desc/);
    });

    it('takes every color of the image from COLORS', () => {
        for (const id of ['be', 'us', 'ai', 'mu']) {
            const used = new Set(drawer.svg(id).match(/#[0-9a-f]{3,8}\b/gi));
            expect([...used].filter((color) => !Object.values(COLORS).includes(color))).toEqual([]);
        }
    });

    it('gives the same bytes for the same country, so that a rerun changes nothing', async () => {
        expect(await drawer.image('yt')).toEqual(await createMapDrawer(world).image('yt'));
    });

    it('magnifies a tiny country, rings scattered islands, and leaves a larger country alone', () => {
        expect(drawer.svg('yt')).toContain('class="magnifier"');
        expect(drawer.svg('pn')).toContain('class="ring"');
        expect(drawer.svg('fr')).not.toMatch(/class="(magnifier|ring)"/);
    });

    it('rejects a country without a shape and names it', () => {
        expect(drawer.has('zz')).toBe(false);
        expect(() => drawer.svg('zz')).toThrow(/"zz"/);
    });
});

describe('the maps of the countries bank', () => {
    it('are all different and all show the highlight color at the size of a phone', async () => {
        const directory = path.join(bankDirectory, 'media', 'maps');
        const files = readdirSync(directory);
        expect(files.length).toBe(bank.items.length);
        const images = files.map((file) => readFileSync(path.join(directory, file)));
        expect(new Set(images.map((image) => image.toString('base64'))).size).toBe(files.length);
        const counts = await Promise.all(images.map(highlightedPixels));
        expect(files.filter((file, index) => counts[index] <= 8)).toEqual([]);
    });
});
