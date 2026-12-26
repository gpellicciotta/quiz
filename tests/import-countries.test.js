import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkBank, listBanks, loadBank } from '../src/banks.js';
import { generateQuiz } from '../src/generate.js';
import {
    BANK_NAME, buildSources, importBank, MAP_CREDITS, MAP_LIMIT, MAP_WIDTH, mapCountry, mapCredit, mapItemTranslation, replaceDirectory, sharedFlags, shrinkMap, TEMPLATES,
} from '../scripts/import-countries.js';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/import-countries.js', import.meta.url));
const fixtureSource = fileURLToPath(new URL('./fixtures/countries-source/', import.meta.url));
const DATE = '2026-12-26';

const BELGIUM = {
    name: { common: 'Belgium', official: 'Kingdom of Belgium' },
    cca2: 'BE',
    independent: true,
    unMember: true,
    capital: ['Brussels'],
    region: 'Europe',
    translations: {
        nld: { common: 'België', official: 'Koninkrijk België', capital: 'Brussel' },
        ita: { common: 'Belgio', official: 'Regno del Belgio', capital: 'Bruxelles' },
    },
    wikipedia: {
        eng: 'https://en.wikipedia.org/wiki/Belgium',
        nld: 'https://nl.wikipedia.org/wiki/Belgi%C3%AB',
        ita: 'https://it.wikipedia.org/wiki/Belgio',
    },
};

const ANTARCTICA = {
    name: { common: 'Antarctica', official: 'Antarctica' },
    cca2: 'AQ',
    independent: false,
    unMember: false,
    region: 'Antarctic',
    translations: {
        nld: { common: 'Antarctica', official: 'Antarctica', capital: '' },
        ita: { common: 'Antartide', official: 'Antartide', capital: '' },
    },
    wikipedia: { eng: 'https://en.wikipedia.org/wiki/Antarctica', nld: 'https://nl.wikipedia.org/wiki/Antarctica', ita: 'https://it.wikipedia.org/wiki/Antartide' },
};

const SOUTH_AFRICA = {
    name: { common: 'South Africa ', official: 'Republic of South Africa' },
    cca2: 'ZA',
    independent: true,
    unMember: true,
    capital: ['Pretoria (executive)', 'Cape Town (legislative)', 'Bloemfontein (judicial)'],
    region: 'Africa',
    translations: {
        nld: { common: 'Zuid-Afrika', capital: 'Pretoria (uitvoerende macht), Kaapstad (wetgevende macht), Bloemfontein (rechterlijke macht)' },
        ita: { common: 'Sudafrica', capital: ' Pretoria (amministrativa), Città del Capo (legislativa), Bloemfontein (giudiziaria)' },
    },
    wikipedia: { eng: 'https://en.wikipedia.org/wiki/South%20Africa', nld: 'https://nl.wikipedia.org/wiki/Zuid-Afrika', ita: 'https://it.wikipedia.org/wiki/Sudafrica' },
};

const UNITED_STATES = {
    name: { common: 'United States' },
    cca2: 'US',
    unMember: true,
    capital: ['Washington, D.C.'],
    region: 'Americas',
    translations: {
        nld: { common: 'Verenigde Staten', capital: 'Washington, DC' },
        ita: { common: 'Stati Uniti d\'America', capital: 'Washington, DC' },
    },
    wikipedia: { eng: 'https://en.wikipedia.org/wiki/United%20States' },
};

const FLAG = (id, body) => `<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-${id}" viewBox="0 0 640 480">\n  ${body}\n</svg>\n`;
const TRICOLOR = '<path fill="#000091" d="M0 0h213v480H0z"/><path fill="#e1000f" d="M427 0h213v480H427z"/>';

describe('mapCountry', () => {
    it('maps a country with one capital to an item with its fields, tags, and English Wikipedia link', () => {
        expect(mapCountry(BELGIUM)).toEqual({
            id: 'be',
            tags: ['europe', 'un-member', 'independent'],
            source: 'https://en.wikipedia.org/wiki/Belgium',
            fields: { name: 'Belgium', capital: 'Brussels', region: 'Europe', flag: { file: 'flags/be.svg' } },
        });
    });

    it('leaves the capital out for a country without one, and the tags it does not earn', () => {
        const item = mapCountry(ANTARCTICA);
        expect(item.fields).toEqual({ name: 'Antarctica', region: 'Antarctic', flag: { file: 'flags/aq.svg' } });
        expect(item.tags).toEqual(['antarctic']);
    });

    it('keeps the first capital of a country with several, trims the texts, and keeps the percent-encoded link', () => {
        const item = mapCountry(SOUTH_AFRICA);
        expect(item.fields.capital).toBe('Pretoria (executive)');
        expect(item.fields.name).toBe('South Africa');
        expect(item.source).toBe('https://en.wikipedia.org/wiki/South%20Africa');
    });

    it('keeps a single capital whole even when it holds a comma, and reads a missing flag as not independent', () => {
        const item = mapCountry(UNITED_STATES);
        expect(item.fields.capital).toBe('Washington, D.C.');
        expect(item.tags).toEqual(['americas', 'un-member']);
    });

    it('leaves the flag out on request', () => {
        expect(mapCountry(BELGIUM, { flag: false }).fields).not.toHaveProperty('flag');
    });

    it('adds the map field when a shrunk map exists, and leaves it out otherwise', () => {
        expect(mapCountry(BELGIUM, { map: true }).fields).toEqual({
            name: 'Belgium', capital: 'Brussels', region: 'Europe', flag: { file: 'flags/be.svg' }, map: { file: 'maps/be.webp' },
        });
        expect(mapCountry(BELGIUM).fields).not.toHaveProperty('map');
        expect(mapCountry(BELGIUM, { map: false }).fields).not.toHaveProperty('map');
    });

    it('rejects a country without a two-letter code or an English Wikipedia link', () => {
        expect(() => mapCountry({ ...BELGIUM, cca2: 'BEL' })).toThrow(/BEL/);
        expect(() => mapCountry({ ...BELGIUM, wikipedia: {} })).toThrow(/Belgium.*Wikipedia/);
    });
});

describe('mapItemTranslation', () => {
    it('writes the Dutch and Italian name, capital, and region', () => {
        expect(mapItemTranslation(BELGIUM, 'nl')).toEqual({ name: 'België', capital: 'Brussel', region: 'Europa' });
        expect(mapItemTranslation(BELGIUM, 'it')).toEqual({ name: 'Belgio', capital: 'Bruxelles', region: 'Europa' });
    });

    it('leaves the capital out for a country without one', () => {
        expect(mapItemTranslation(ANTARCTICA, 'nl')).toEqual({ name: 'Antarctica', region: 'Antarctica' });
        expect(mapItemTranslation(ANTARCTICA, 'it')).toEqual({ name: 'Antartide', region: 'Antartide' });
    });

    it('keeps the first translated capital of a country with several, trimmed', () => {
        expect(mapItemTranslation(SOUTH_AFRICA, 'nl').capital).toBe('Pretoria (uitvoerende macht)');
        expect(mapItemTranslation(SOUTH_AFRICA, 'it').capital).toBe('Pretoria (amministrativa)');
        expect(mapItemTranslation(UNITED_STATES, 'nl').capital).toBe('Washington, DC');
    });

    it('rejects a missing translated capital and names the country and language', () => {
        const broken = { ...BELGIUM, translations: { ...BELGIUM.translations, ita: { common: 'Belgio' } } };
        expect(() => mapItemTranslation(broken, 'it')).toThrow(/Belgium.*ita/);
    });
});

describe('sharedFlags', () => {
    const countries = [
        { ...BELGIUM, cca2: 'FR', independent: true },
        { ...BELGIUM, cca2: 'GF', independent: false },
        { ...BELGIUM, cca2: 'BE' },
        { ...BELGIUM, cca2: 'NO', independent: true },
        { ...BELGIUM, cca2: 'BV', independent: false },
    ];
    const flags = new Map([
        ['fr', FLAG('fr', TRICOLOR)],
        ['gf', FLAG('gf', TRICOLOR)],
        ['be', FLAG('be', '<path fill="#000" d="M0 0h213v480H0z"/>')],
        ['no', FLAG('no', '<path fill="#ed2939" d="M0 0h640v480H0z"/>')],
        ['bv', FLAG('bv', '<path fill="#d72828" d="M0 0h640v480H0z"/>')],
    ]);

    it('names each dependent item that shows the flag of an independent one, by content or by the look-alike list', () => {
        expect(sharedFlags(countries, flags)).toEqual(new Map([['bv', 'no'], ['gf', 'fr']]));
    });

    it('leaves out every flag of a group without exactly one independent item', () => {
        const pair = [{ ...BELGIUM, cca2: 'FR', independent: false }, { ...BELGIUM, cca2: 'GF', independent: false }];
        expect(sharedFlags(pair, flags)).toEqual(new Map([['fr', null], ['gf', null]]));
    });
});

describe('TEMPLATES', () => {
    it('asks for the country by flag, capital, and map, and for the flag, capital, and map by country', () => {
        expect(TEMPLATES.map((template) => template.id)).toEqual(['flag-to-name', 'name-to-flag', 'name-to-capital', 'capital-to-name', 'map-to-name', 'name-to-map']);
        for (const template of TEMPLATES) {
            expect(template).toMatchObject({ options: 4, distractors: 'region' });
        }
    });

    it('shows the map and asks the name, or names the country and asks the map', () => {
        const byId = Object.fromEntries(TEMPLATES.map((template) => [template.id, template]));
        expect(byId['map-to-name']).toMatchObject({ tags: ['map'], show: 'map', ask: 'name' });
        expect(byId['name-to-map']).toMatchObject({ tags: ['map'], ask: 'map' });
        expect(byId['name-to-map'].question).toContain('{{name}}');
    });
});

describe('shrinkMap', () => {
    const svg = (encoding) => `<?xml version="1.0" encoding="${encoding}"?>\n`
        + '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#336733"/></svg>\n';

    function webpWidth(buffer) {
        // A lossy WebP stores the width in 14 bits at byte 26 of its VP8 chunk.
        return buffer.readUInt16LE(26) & 0x3fff;
    }

    it('renders an SVG map as a WebP image of the fixed width within the size limit', async () => {
        const image = await shrinkMap(Buffer.from(svg('UTF-8')), 'be.svg');
        expect(image.subarray(0, 4).toString('latin1')).toBe('RIFF');
        expect(image.subarray(8, 12).toString('latin1')).toBe('WEBP');
        expect(webpWidth(image)).toBe(MAP_WIDTH);
        expect(image.length).toBeLessThanOrEqual(MAP_LIMIT);
    });

    it('renders an SVG map saved as UTF-16 with a byte order mark', async () => {
        const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(svg('utf-16'), 'utf16le')]);
        expect(webpWidth(await shrinkMap(utf16, 'dk.svg'))).toBe(MAP_WIDTH);
    });

    it('gives the same bytes for the same map, so that a rerun changes nothing', async () => {
        const map = Buffer.from(svg('UTF-8'));
        expect(await shrinkMap(map, 'be.svg')).toEqual(await shrinkMap(map, 'be.svg'));
    });

    it('rejects a file that is no SVG image and names it', async () => {
        await expect(shrinkMap(Buffer.from('not an image'), 'xx.svg')).rejects.toThrow(/xx\.svg/);
    });
});

describe('buildSources', () => {
    it('records the commit, the date, both licenses, the unchecked facts, and the left-out flags', () => {
        const text = buildSources({ commit: 'abc123', dirty: false, date: DATE, shared: new Map([['gf', 'fr'], ['xx', null]]), unmapped: new Map(), credits: new Map() });
        expect(text).toContain('commit `abc123`.');
        expect(text).toContain(`- Imported on ${DATE}.`);
        expect(text).toContain('https://github.com/lipis/flag-icons');
        expect(text).toContain('Copyright (c) 2013 Panayiotis Lipiridis');
        expect(text).toContain('https://gitlab.com/restcountries/restcountries');
        expect(text).toMatch(/not checked one by one/);
        expect(text).toMatch(/`gf`.*`fr`/);
        expect(text).toContain('`xx`');
        expect(text).not.toMatch(/^#.*\n\n/m);
        expect(text).not.toMatch(/:\n\n- /);
    });

    it('says so when the source is not a Git checkout or has uncommitted changes', () => {
        expect(buildSources({ commit: null, dirty: false, date: DATE, shared: new Map(), unmapped: new Map(), credits: new Map() })).toMatch(/not a Git checkout/);
        expect(buildSources({ commit: 'abc123', dirty: true, date: DATE, shared: new Map(), unmapped: new Map(), credits: new Map() })).toMatch(/uncommitted changes/);
    });

    it('records the origin and the license of the maps, a fetched Commons link, and the items without a map', () => {
        const unmapped = new Map([['de', 'missing'], ['yt', 'not a map']]);
        const text = buildSources({ commit: 'abc123', dirty: false, date: DATE, shared: new Map(), unmapped, credits: new Map() });
        expect(text).toContain('## Maps');
        expect(text).toContain('Wikimedia Commons');
        expect(text).toContain('https://commons.wikimedia.org/wiki/Commons:Licensing');
        expect(text).toContain(`${MAP_WIDTH} pixels wide`);
        expect(text).toMatch(/`de` has no map file in the source project\./);
        expect(text).toMatch(/`yt`.*not a map/);
        expect(text).not.toMatch(/:\n\n- /);
    });

    it('credits each map with its Commons file, author, and license, and names the maps without a known author', () => {
        const credit = { file: 'Belgium [new].svg', page: 'https://commons.wikimedia.org/wiki/File:Belgium_(new).svg', author: 'Rob_984', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0' };
        const free = { ...credit, file: 'Mali.svg', author: 'Ann', license: 'Public domain', licenseUrl: null };
        const credits = new Map([['be', credit], ['ge', null], ['ml', free]]);
        const text = buildSources({ commit: 'abc123', dirty: false, date: DATE, shared: new Map(), unmapped: new Map(), credits });
        expect(text).toContain('- `be`: [Belgium \\[new\\].svg](https://commons.wikimedia.org/wiki/File:Belgium_%28new%29.svg) by Rob\\_984, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0).');
        expect(text).toContain('- `ml`: [Mali.svg](https://commons.wikimedia.org/wiki/File:Belgium_%28new%29.svg) by Ann, Public domain.');
        expect(text).toMatch(/## Maps Without a Known Author\n[^#]*- `ge`\n/);
        expect(text).not.toContain('- `ge`:');
    });
});

describe('mapCredit', () => {
    const map = '<svg>\n</svg>\n';
    const sha1 = createHash('sha1').update(map).digest('hex');

    it('finds the credit of a map by its content, whatever its line endings', () => {
        const credits = { be: { sha1, author: 'Rob' } };
        expect(mapCredit('be', Buffer.from(map), credits)).toBe(credits.be);
        expect(mapCredit('be', Buffer.from('<svg>\r\n</svg>\r\n'), credits)).toBe(credits.be);
    });

    it('gives no credit to a changed map or a map that is not listed', () => {
        expect(mapCredit('be', Buffer.from('<svg/>'), { be: { sha1, author: 'Rob' } })).toBeNull();
        expect(mapCredit('nl', Buffer.from(map), { be: { sha1, author: 'Rob' } })).toBeNull();
    });
});

describe('MAP_CREDITS', () => {
    it('gives every listed map a Commons page, an author, and a license', () => {
        expect(Object.keys(MAP_CREDITS).length).toBeGreaterThan(200);
        for (const credit of Object.values(MAP_CREDITS)) {
            expect(credit.sha1).toMatch(/^[0-9a-f]{40}$/);
            expect(credit.page).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
            expect(credit.author).not.toBe('');
            expect(credit.license).not.toBe('');
        }
    });
});

describe('replaceDirectory', () => {
    let directory;
    let staged;
    let target;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-replace-directory-'));
        staged = path.join(directory, 'staged');
        target = path.join(directory, 'target');
        await mkdir(staged);
        await mkdir(target);
        await writeFile(path.join(staged, 'new.txt'), 'new');
        await writeFile(path.join(target, 'old.txt'), 'old');
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    const refused = () => Object.assign(new Error('operation not permitted'), { code: 'EPERM' });

    it('moves the staged folder into place and removes the old one', async () => {
        await replaceDirectory(staged, target);
        expect(await readdir(target)).toEqual(['new.txt']);
        expect(await readdir(directory)).toEqual(['target']);
    });

    it('retries a rename that Windows refuses for a moment', async () => {
        let refusals = 2;
        const rename = (from, to) => {
            if (from === staged && refusals > 0) {
                refusals -= 1;
                throw refused();
            }
            renameSync(from, to);
        };
        await replaceDirectory(staged, target, { rename, wait: 1 });
        expect(refusals).toBe(0);
        expect(await readdir(target)).toEqual(['new.txt']);
    });

    it('keeps the old folder when the staged folder cannot be moved into place', async () => {
        const rename = (from, to) => {
            if (from === staged) {
                throw refused();
            }
            renameSync(from, to);
        };
        await expect(replaceDirectory(staged, target, { rename, wait: 1 })).rejects.toThrow(/operation not permitted/);
        expect(await readdir(target)).toEqual(['old.txt']);
    });

    it('moves the staged folder into place when there is no old folder', async () => {
        await rm(target, { recursive: true });
        await replaceDirectory(staged, target);
        expect(await readdir(target)).toEqual(['new.txt']);
    });
});

describe('importBank', () => {
    let directory;
    let source;
    let data;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-import-countries-'));
        source = path.join(directory, 'source');
        data = path.join(directory, 'data');
        await cp(fixtureSource, source, { recursive: true });
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    async function snapshot(folder) {
        const files = await readdir(folder, { recursive: true, withFileTypes: true });
        const entries = await Promise.all(files.filter((entry) => entry.isFile()).map(async (entry) => {
            const file = path.join(entry.parentPath, entry.name);
            return [path.relative(folder, file).replaceAll('\\', '/'), (await readFile(file)).toString('base64')];
        }));
        return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
    }

    it('imports the fixture source into a bank that passes the check', async () => {
        const result = await importBank({ source, data, date: DATE });
        expect(result.counts).toEqual({ items: 11, flags: 9, maps: 4, translations: 2, templates: 6 });
        expect(checkBank(data, BANK_NAME)).toEqual([]);
        const [bank] = listBanks(data);
        expect(bank).toMatchObject({ name: BANK_NAME, language: 'en', items: 11, error: null });
        expect(bank.translations.sort()).toEqual(['it', 'nl']);
        expect(Object.keys(bank.templates)).toEqual(['flag-to-name', 'name-to-flag', 'name-to-capital', 'capital-to-name', 'map-to-name', 'name-to-map']);
        const files = Object.keys(await snapshot(path.join(data, BANK_NAME)));
        expect(files).toContain('media/flags/fr.svg');
        expect(files).not.toContain('media/flags/gf.svg');
        expect(files).not.toContain('media/flags/bv.svg');
        expect(files).toContain('SOURCES.md');
    });

    it('imports the four maps of the fixture source as shrunk maps that only their items name', async () => {
        await importBank({ source, data, date: DATE });
        expect(checkBank(data, BANK_NAME)).toEqual([]);
        const files = Object.keys(await snapshot(path.join(data, BANK_NAME)));
        expect(files.filter((file) => file.startsWith('media/maps/'))).toEqual(['media/maps/be.webp', 'media/maps/de.webp', 'media/maps/fr.webp', 'media/maps/nl.webp']);
        const map = await readFile(path.join(data, BANK_NAME, 'media', 'maps', 'be.webp'));
        expect(map.subarray(8, 12).toString('latin1')).toBe('WEBP');
        expect(map.length).toBeLessThanOrEqual(MAP_LIMIT);
        const bank = loadBank(data, BANK_NAME);
        const withMap = bank.items.filter((item) => item.fields.map !== undefined).map((item) => item.id);
        expect(withMap).toEqual(['be', 'de', 'fr', 'nl']);
        const sources = await readFile(path.join(data, BANK_NAME, 'SOURCES.md'), 'utf8');
        expect(sources).toMatch(/`no` has no map file in the source project\./);
    });

    it('generates a map-to-name quiz that shows the map without naming the country in its file name', async () => {
        await importBank({ source, data, date: DATE });
        const bank = loadBank(data, BANK_NAME);
        const quiz = generateQuiz(bank, { seed: 3, templates: ['map-to-name'], length: 'all', language: 'nl' });
        expect(quiz.markdown).toContain('Welk land toont deze kaart?');
        expect(quiz.markdown).toMatch(/!\[Kaart\]\([^)]+\.webp\)/);
        expect(quiz.markdown).not.toMatch(/\b(be|de|fr|nl)\.webp/);
    });

    it('leaves every file unchanged on a second run over the same source', async () => {
        await importBank({ source, data, date: DATE });
        const first = await snapshot(path.join(data, BANK_NAME));
        await importBank({ source, data, date: DATE });
        expect(await snapshot(path.join(data, BANK_NAME))).toEqual(first);
    });

    it('replaces the bank folder as a whole', async () => {
        await importBank({ source, data, date: DATE });
        const stray = path.join(data, BANK_NAME, 'media', 'stray.svg');
        await cp(path.join(source, 'img', 'flags', '4x3', 'be.svg'), stray);
        await importBank({ source, data, date: DATE });
        expect(existsSync(stray)).toBe(false);
    });

    it('draws European flags with European wrong answers, and no file name or alt text names a country', async () => {
        await importBank({ source, data, date: DATE });
        const bank = loadBank(data, BANK_NAME);
        const quiz = generateQuiz(bank, { seed: 7, tags: ['europe'], templates: ['flag-to-name'], length: 'all', language: 'nl' });
        const europe = ['België', 'Nederland', 'Frankrijk', 'Duitsland', 'Noorwegen'];
        expect(quiz.markdown).not.toMatch(/\b(be|nl|fr|de|no)\.svg/);
        expect(quiz.markdown).not.toMatch(/!\[(België|Nederland|Frankrijk|Duitsland|Noorwegen)/);
        const answers = [...quiz.markdown.matchAll(/^[A-F]\. (.+?)(?: \(Correct\b.*)?$/gm)].map((match) => match[1]);
        expect(answers.length).toBeGreaterThan(0);
        expect(answers.every((answer) => europe.includes(answer))).toBe(true);
    });

    it('writes nothing on a dry run', async () => {
        const result = await importBank({ source, data, date: DATE, dryRun: true });
        expect(result.counts.items).toBe(11);
        expect(result.files).toContain('bank.json');
        expect(existsSync(data)).toBe(false);
    });

    it('rejects a missing source folder and names the --source option', async () => {
        await expect(importBank({ source: path.join(directory, 'missing'), data, date: DATE })).rejects.toThrow(/missing.*--source/);
    });

    it('rejects a missing flag file and names it', async () => {
        await rm(path.join(source, 'img', 'flags', '4x3', 'de.svg'));
        await expect(importBank({ source, data, date: DATE })).rejects.toThrow(/de\.svg/);
    });
});

describe('the import script', () => {
    let directory;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-import-countries-cli-'));
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it('reports the planned files and counts on a dry run', async () => {
        const data = path.join(directory, 'data');
        const { stdout } = await run(process.execPath, [script, '--source', fixtureSource, '--data', data, '--dry-run']);
        expect(stdout).toMatch(/11 countries/);
        expect(stdout).toMatch(/9 flags/);
        expect(stdout).toMatch(/4 maps/);
        expect(existsSync(data)).toBe(false);
    });

    it('exits with code 1 and names --source for a missing source folder', async () => {
        const missing = path.join(directory, 'missing');
        const error = await run(process.execPath, [script, '--source', missing, '--data', directory]).catch((failure) => failure);
        expect(error.code).toBe(1);
        expect(error.stderr).toContain(missing);
        expect(error.stderr).toContain('--source');
    });
});
