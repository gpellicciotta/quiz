#!/usr/bin/env node
// Imports the country data of the country-study-help project as the question bank data/countries/.
// The devops action "import-bank countries" runs this script; see docs/devops.md.
// The mapping is pure functions; file access stays in importBank and main.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { checkBank } from '../src/banks.js';

export const BANK_NAME = 'countries';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DATA = path.join(REPO_ROOT, 'data');
const SOURCE_REPOSITORY = 'https://github.com/gpellicciotta/country-study-help';
const COUNTRIES_FILE = 'data/world-countries.json';
const FLAG_FOLDER = 'img/flags/4x3';
const MAP_FOLDER = 'img/maps';
const COMMONS_LICENSING = 'https://commons.wikimedia.org/wiki/Commons:Licensing';
const TITLE = 'Countries of the world';
const LANGUAGE = 'en';
const STAGING = '.import';
const BACKUP = '.import-old';
// Windows refuses to rename a folder for a moment while a virus scanner reads its new files.
const RENAME_ATTEMPTS = 10;
const RENAME_WAIT = 500;
const RETRY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

// The bank translations by language code, with the key of each language in the "translations" of the source.
const TRANSLATIONS = { nl: 'nld', it: 'ita' };

// The regions of the source, translated; the region groups the wrong answers and is a translated text field.
const REGION_NAMES = {
    nl: { Africa: 'Afrika', Americas: 'Amerika', Antarctic: 'Antarctica', Asia: 'Azië', Europe: 'Europa', Oceania: 'Oceanië' },
    it: { Africa: 'Africa', Americas: 'Americhe', Antarctic: 'Antartide', Asia: 'Asia', Europe: 'Europa', Oceania: 'Oceania' },
};

// Flags that show the flag of another country but are drawn differently, so that comparing their content misses them.
const LOOK_ALIKE_FLAGS = { bv: 'no', sj: 'no' };

// Map files of the source that cannot serve as a quiz question, with what they show.
const NOT_MAPS = {
    ai: 'the name of the territory, which gives the answer away',
    tc: 'all of North America, not the islands',
    vg: 'the name of the territory, which gives the answer away',
    yt: 'a coat of arms, not a map',
};

// The Commons file, author, and license of each source map, found on Commons by the content of the map.
export const MAP_CREDITS = readJson(fileURLToPath(new URL('./country-map-credits.json', import.meta.url)));

// The shrunk maps: WebP images of a fixed width; a map above the size limit fails the import.
export const MAP_WIDTH = 600;
export const MAP_LIMIT = 250 * 1024;
const MAP_QUALITY = 80;
// The SVG is rendered at a higher resolution than the target width and then scaled down, which smooths thin lines.
const MAP_OVERSAMPLING = 1.5;
const MAP_MAX_DENSITY = 2400;
const MAP_CONCURRENCY = 4;

// The questions name the country or the capital after a colon, so that no language needs an article before the name.
export const TEMPLATES = [
    { id: 'flag-to-name', tags: ['flag'], question: 'Which country has this flag?', show: 'flag', alt: 'Flag', ask: 'name', options: 4, distractors: 'region' },
    { id: 'name-to-flag', tags: ['flag'], question: 'Which flag belongs to this country: {{name}}?', alt: 'Flag', ask: 'flag', options: 4, distractors: 'region' },
    { id: 'name-to-capital', tags: ['capital'], question: 'What is the capital of this country: {{name}}?', ask: 'capital', options: 4, distractors: 'region' },
    { id: 'capital-to-name', tags: ['capital'], question: 'Which country has this capital: {{capital}}?', ask: 'name', options: 4, distractors: 'region' },
    { id: 'map-to-name', tags: ['map'], question: 'Which country does this map show?', show: 'map', alt: 'Map', ask: 'name', options: 4, distractors: 'region' },
    { id: 'name-to-map', tags: ['map'], question: 'Which map shows this country: {{name}}?', alt: 'Map', ask: 'map', options: 4, distractors: 'region' },
];

const TEMPLATE_TRANSLATIONS = {
    nl: {
        'flag-to-name': { question: 'Welk land heeft deze vlag?', alt: 'Vlag' },
        'name-to-flag': { question: 'Welke vlag hoort bij dit land: {{name}}?', alt: 'Vlag' },
        'name-to-capital': { question: 'Wat is de hoofdstad van dit land: {{name}}?' },
        'capital-to-name': { question: 'Welk land heeft deze hoofdstad: {{capital}}?' },
        'map-to-name': { question: 'Welk land toont deze kaart?', alt: 'Kaart' },
        'name-to-map': { question: 'Welke kaart toont dit land: {{name}}?', alt: 'Kaart' },
    },
    it: {
        'flag-to-name': { question: 'Quale paese ha questa bandiera?', alt: 'Bandiera' },
        'name-to-flag': { question: 'Quale bandiera appartiene a questo paese: {{name}}?', alt: 'Bandiera' },
        'name-to-capital': { question: 'Qual è la capitale di questo paese: {{name}}?' },
        'capital-to-name': { question: 'Quale paese ha questa capitale: {{capital}}?' },
        'map-to-name': { question: 'Quale paese mostra questa mappa?', alt: 'Mappa' },
        'name-to-map': { question: 'Quale mappa mostra questo paese: {{name}}?', alt: 'Mappa' },
    },
};

const FLAG_ICONS_LICENSE = `The MIT License (MIT)

Copyright (c) 2013 Panayiotis Lipiridis

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const USAGE = `Usage: node scripts/import-countries.js [--source PATH] [--data PATH] [--dry-run]

Imports the country-study-help project as the question bank data/${BANK_NAME}/.
It renders each locator map as a WebP image ${MAP_WIDTH} pixels wide, which takes a few minutes.

Options:
  --source PATH  the country-study-help checkout (default: ../country-study-help)
  --data PATH    the data folder of the banks (default: data)
  --dry-run      report the planned files and counts, and write nothing
  --help         show this help
`;

export class ImportError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ImportError';
    }
}

function isText(value) {
    return typeof value === 'string' && value.trim() !== '';
}

function countryId(country) {
    if (typeof country.cca2 !== 'string' || !/^[A-Z]{2}$/.test(country.cca2)) {
        throw new ImportError(`A country has the code "${country.cca2}"; expected two capital letters in "cca2".`);
    }
    return country.cca2.toLowerCase();
}

function countryName(country) {
    const name = country.name?.common;
    if (!isText(name)) {
        throw new ImportError(`Country "${country.cca2}" has no "name.common".`);
    }
    return name.trim();
}

function capitals(country) {
    return Array.isArray(country.capital) ? country.capital.filter(isText) : [];
}

/**
 * Maps one country of the source to a bank item.
 * @param {object} country a country of data/world-countries.json
 * @param {{ flag?: boolean, map?: boolean }} options flag false leaves the flag field out; map true adds the map field
 * @returns {{ id: string, tags: string[], source: string, fields: object }}
 */
export function mapCountry(country, { flag = true, map = false } = {}) {
    const id = countryId(country);
    const name = countryName(country);
    if (!isText(country.region)) {
        throw new ImportError(`Country "${name}" has no "region".`);
    }
    const source = country.wikipedia?.eng;
    if (typeof source !== 'string' || !/^https?:\/\/\S+$/.test(source)) {
        throw new ImportError(`Country "${name}" has no English Wikipedia link in "wikipedia.eng".`);
    }
    const region = country.region.trim();
    const tags = [region.toLowerCase().replaceAll(/\s+/g, '-')];
    if (country.unMember === true) {
        tags.push('un-member');
    }
    if (country.independent === true) {
        tags.push('independent');
    }
    const fields = { name };
    const [capital] = capitals(country);
    if (capital !== undefined) {
        fields.capital = capital.trim();
    }
    fields.region = region;
    if (flag) {
        fields.flag = { file: `flags/${id}.svg` };
    }
    if (map) {
        fields.map = { file: `maps/${id}.webp` };
    }
    return { id, tags, source, fields };
}

/**
 * Maps the translation of one country to a bank translation entry: the name, the capital, and the region.
 * @param {object} country a country of data/world-countries.json
 * @param {string} language a bank translation language: "nl" or "it"
 * @returns {{ name: string, capital?: string, region: string }}
 */
export function mapItemTranslation(country, language) {
    const key = TRANSLATIONS[language];
    const name = countryName(country);
    const translation = country.translations?.[key];
    if (!isText(translation?.common)) {
        throw new ImportError(`Country "${name}" has no name in "translations.${key}".`);
    }
    const entry = { name: translation.common.trim() };
    const count = capitals(country).length;
    if (count > 0) {
        if (!isText(translation.capital)) {
            throw new ImportError(`Country "${name}" has no capital in "translations.${key}".`);
        }
        // The source joins the translations of several capitals with commas; a single capital may hold a comma itself.
        entry.capital = (count > 1 ? translation.capital.split(',')[0] : translation.capital).trim();
    }
    const region = REGION_NAMES[language][country.region?.trim()];
    if (region === undefined) {
        throw new ImportError(`Country "${name}" has the region "${country.region}", which has no ${language} translation.`);
    }
    entry.region = region;
    return entry;
}

// Drops the ids and internal references, which differ between flag files that show the same image.
function flagKey(text) {
    return text
        .replaceAll(/\sid="[^"]*"/g, '')
        .replaceAll(/url\(#[^)]*\)/g, 'url()')
        .replaceAll(/href="#[^"]*"/g, 'href=""')
        .replaceAll(/\s+/g, ' ')
        .trim();
}

/**
 * Finds the countries whose flag shows the flag of another country, so that a flag question has one answer.
 * In each group of countries with the same flag, the one independent country keeps it; the others lose it.
 * A group without exactly one independent country loses every flag.
 * @param {object[]} countries the countries of data/world-countries.json
 * @param {Map<string, string>} flags the SVG text of each flag by item id
 * @returns {Map<string, string | null>} each item id that loses its flag, sorted, with the id that keeps it, or null
 */
export function sharedFlags(countries, flags) {
    const byId = new Map(countries.map((country) => [countryId(country), country]));
    const groups = new Map();
    for (const id of byId.keys()) {
        const alike = LOOK_ALIKE_FLAGS[id];
        const key = flagKey(flags.get(alike !== undefined && byId.has(alike) ? alike : id));
        groups.set(key, [...(groups.get(key) ?? []), id]);
    }
    const shared = new Map();
    for (const ids of groups.values()) {
        if (ids.length < 2) {
            continue;
        }
        const independent = ids.filter((id) => byId.get(id).independent === true);
        const owner = independent.length === 1 ? independent[0] : null;
        ids.filter((id) => id !== owner).forEach((id) => shared.set(id, owner));
    }
    return new Map([...shared].sort(([a], [b]) => a.localeCompare(b)));
}

// Some maps of the source are saved as UTF-16, which the SVG loader of sharp does not recognize.
function svgText(buffer) {
    if (buffer[0] === 0xff && buffer[1] === 0xfe) {
        return Buffer.from(buffer.subarray(2).toString('utf16le').replace(/(<\?xml[^>]*encoding=["'])utf-16(["'])/i, '$1UTF-8$2'));
    }
    return buffer;
}

/**
 * Shrinks one SVG locator map to a WebP image MAP_WIDTH pixels wide on a white background.
 * @param {Buffer} buffer the SVG file, in UTF-8 or in UTF-16 with a byte order mark
 * @param {string} name the file name, for the error message
 * @returns {Promise<Buffer>} the WebP image
 * @throws {ImportError} when the file cannot be rendered or the image exceeds MAP_LIMIT
 */
export async function shrinkMap(buffer, name) {
    const svg = svgText(buffer);
    let image;
    try {
        const { width } = await sharp(svg, { unlimited: true }).metadata();
        const density = Math.min(MAP_MAX_DENSITY, Math.ceil(72 * MAP_WIDTH * MAP_OVERSAMPLING / width));
        image = await sharp(svg, { unlimited: true, density })
            .flatten({ background: '#ffffff' })
            .resize({ width: MAP_WIDTH })
            .webp({ quality: MAP_QUALITY })
            .toBuffer();
    }
    catch (error) {
        throw new ImportError(`The map file ${name} cannot be rendered: ${error.message}`);
    }
    if (image.length > MAP_LIMIT) {
        throw new ImportError(`The map file ${name} shrinks to ${image.length} bytes, above the limit of ${MAP_LIMIT}.`);
    }
    return image;
}

// Runs the task on each value, a few at a time, and returns the results in order.
async function mapLimited(values, limit, task) {
    const results = new Array(values.length);
    let next = 0;
    async function worker() {
        while (next < values.length) {
            const index = next++;
            results[index] = await task(values[index]);
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
    return results;
}

/**
 * Finds the credit of a source map; a map whose content differs from the credited file has none.
 * @param {string} id the item id, such as `be`
 * @param {Buffer} content the bytes of the source map
 * @param {Record<string, { sha1: string }>} credits the credits by item id
 * @returns {{ sha1: string, file: string, page: string, author: string, license: string, licenseUrl: string | null } | null}
 */
export function mapCredit(id, content, credits = MAP_CREDITS) {
    // Git may check out the source with other line endings, so the hash ignores them.
    const normalized = Buffer.from(content.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
    const credit = credits[id];
    return credit !== undefined && credit.sha1 === createHash('sha1').update(normalized).digest('hex') ? credit : null;
}

function escapeMarkdown(text) {
    return text.replace(/[\\[\]_*`<>]/g, '\\$&');
}

function creditLine(id, { file, page, author, license, licenseUrl }) {
    const terms = licenseUrl === null ? license : `[${license}](${licenseUrl})`;
    return `- \`${id}\`: [${escapeMarkdown(file)}](${page.replaceAll('(', '%28').replaceAll(')', '%29')}) by ${escapeMarkdown(author)}, ${terms}.`;
}

/**
 * Writes SOURCES.md of the bank: the origin and the licenses of the country data, the flags, and the maps.
 * @param {{ commit: string | null, dirty: boolean, date: string, shared: Map<string, string | null>, unmapped: Map<string, string>, credits: Map<string, object | null> }} input
 *   unmapped holds each item id without a map, with "missing" or what its map file shows instead;
 *   credits holds the credit of each item id with a map, or null for a map without a known author
 * @returns {string} the markdown text
 */
export function buildSources({ commit, dirty, date, shared, unmapped, credits }) {
    let version = commit === null ? 'a folder that is not a Git checkout' : `commit \`${commit}\``;
    if (commit !== null && dirty) {
        version += ', with uncommitted changes';
    }
    const left = [...shared].map(([id, owner]) => owner === null
        ? `- \`${id}\` shares its flag with other territories, none of them the one independent country.`
        : `- \`${id}\` shows the flag of \`${owner}\`.`);
    const unmappedLines = [...unmapped].map(([id, reason]) => reason === 'missing'
        ? `- \`${id}\` has no map file in the source project.`
        : `- \`${id}\` has a map file that shows ${reason}.`);
    const credited = [...credits].filter(([, credit]) => credit !== null).map(([id, credit]) => creditLine(id, credit));
    const uncredited = [...credits].filter(([, credit]) => credit === null).map(([id]) => `- \`${id}\``);
    return [
        '# Sources of the Countries Bank',
        'The `import-bank countries` action of [devops.py](../../scripts/devops.py) generates this bank.',
        'Change the source project and run the action again; never edit these files by hand.',
        '',
        `- Source: [country-study-help](${SOURCE_REPOSITORY}), ${version}.`,
        `- Imported on ${date}.`,
        '',
        '## Country Data',
        `The names, capitals, regions, and tags come from \`${COUNTRIES_FILE}\` of the source project.`,
        'The source project is under the MIT license.',
        'Its data set comes from [REST Countries](https://restcountries.com/) version 3.1.',
        'The source project added the Wikipedia links and the Dutch and Italian capitals from Wikipedia.',
        'The [REST Countries project](https://gitlab.com/restcountries/restcountries) is under the Mozilla Public License 2.0.',
        'The REST Countries site names no separate license for its data.',
        'The bank keeps only facts: names, capitals, and regions.',
        '- An item with several capitals keeps the first one.',
        '- Each item keeps the English Wikipedia link of the source as its `source`.',
        '',
        '## Facts Not Checked One by One',
        'The facts come from the data set and were not checked one by one.',
        'A quiz generated from this bank needs only the source link of each question, as `AGENTS.md` states.',
        '',
        '## Flags',
        `\`media/flags/\` holds the SVG files of \`${FLAG_FOLDER}/\` in the source project.`,
        'They come from [flag-icons](https://github.com/lipis/flag-icons), under the MIT license that follows.',
        '',
        '```text',
        FLAG_ICONS_LICENSE,
        '```',
        '',
        '## Left-Out Flags',
        'A flag question needs one correct answer, so no two items show the same flag.',
        'These items keep their name and capital but have no flag:',
        ...(left.length > 0 ? left : ['- None.']),
        '',
        '## Maps',
        `\`media/maps/\` holds the SVG locator maps of \`${MAP_FOLDER}/\` in the source project, shrunk to WebP images.`,
        `Each image is ${MAP_WIDTH} pixels wide, rendered by [sharp](https://sharp.pixelplumbing.com/) at quality ${MAP_QUALITY}.`,
        'The maps come from [Wikimedia Commons](https://commons.wikimedia.org/), as used on Wikipedia.',
        `[Commons accepts](${COMMONS_LICENSING}) only free licenses and the public domain.`,
        'A shrunk image of a share-alike map keeps the license of its map.',
        '',
        '## Map Credits',
        'Each map was matched by its content with a version of the Commons file that this list names.',
        'The authors and licenses are those on the page of that file on 2026-12-26.',
        ...(credited.length > 0 ? credited : ['- None.']),
        '',
        '## Maps Without a Known Author',
        'The owner of the source project states that these maps come from Wikipedia too.',
        'No Commons file with the same content was found, so their authors are not known:',
        ...(uncredited.length > 0 ? uncredited : ['- None.']),
        '',
        '## Left-Out Maps',
        'These items have no map:',
        ...(unmappedLines.length > 0 ? unmappedLines : ['- None.']),
        '',
    ].join('\n');
}

function readJson(file) {
    if (!existsSync(file)) {
        throw new ImportError(`The source file ${file} is missing.`);
    }
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    }
    catch (error) {
        throw new ImportError(`The source file ${file} is not valid JSON: ${error.message}`);
    }
}

function git(source, args) {
    return execFileSync('git', ['-C', source, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

function samePath(a, b) {
    const left = realpathSync.native(a);
    const right = realpathSync.native(b);
    return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right;
}

// Returns the commit of the source checkout, or null when the source is not the top folder of a Git checkout.
// Only changes to the imported files count as uncommitted changes.
function sourceVersion(source) {
    try {
        if (!samePath(git(source, ['rev-parse', '--show-toplevel']), source)) {
            return { commit: null, dirty: false };
        }
        const status = git(source, ['status', '--porcelain', '--', COUNTRIES_FILE, FLAG_FOLDER, MAP_FOLDER]);
        return { commit: git(source, ['rev-parse', 'HEAD']), dirty: status !== '' };
    }
    catch {
        return { commit: null, dirty: false };
    }
}

// Keeps the import date of the existing bank when it records the same clean commit, so that a rerun changes nothing.
function importDate(bankDirectory, version, date) {
    const file = path.join(bankDirectory, 'SOURCES.md');
    if (version.commit === null || version.dirty || !existsSync(file)) {
        return date;
    }
    const text = readFileSync(file, 'utf8');
    const recorded = /commit `([0-9a-f]+)`\./.exec(text)?.[1];
    const previous = /^- Imported on (\d{4}-\d{2}-\d{2})\.$/m.exec(text)?.[1];
    return recorded === version.commit && previous ? previous : date;
}

function today() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function json(value) {
    return JSON.stringify(value, null, 2) + '\n';
}

// Reads the source project and returns the files of the bank by relative path, with the source map file of each map.
function planBank(source, bankDirectory, date) {
    const countriesFile = path.join(source, ...COUNTRIES_FILE.split('/'));
    const countries = readJson(countriesFile);
    if (!Array.isArray(countries) || countries.length === 0) {
        throw new ImportError(`The source file ${countriesFile} holds no list of countries.`);
    }
    const sorted = [...countries].sort((a, b) => countryId(a).localeCompare(countryId(b)));
    const flags = new Map();
    for (const country of sorted) {
        const id = countryId(country);
        if (flags.has(id)) {
            throw new ImportError(`Two countries have the code "${country.cca2}".`);
        }
        const file = path.join(source, ...FLAG_FOLDER.split('/'), `${id}.svg`);
        if (!existsSync(file)) {
            throw new ImportError(`The flag file ${file} is missing.`);
        }
        flags.set(id, readFileSync(file, 'utf8'));
    }
    const shared = sharedFlags(sorted, flags);
    const maps = new Map();
    const unmapped = new Map();
    const credits = new Map();
    for (const country of sorted) {
        const id = countryId(country);
        const file = path.join(source, ...MAP_FOLDER.split('/'), `${id}.svg`);
        if (NOT_MAPS[id] !== undefined) {
            unmapped.set(id, NOT_MAPS[id]);
        }
        else if (!existsSync(file)) {
            unmapped.set(id, 'missing');
        }
        else {
            maps.set(`media/maps/${id}.webp`, file);
            credits.set(id, mapCredit(id, readFileSync(file)));
        }
    }
    const items = sorted.map((country) => {
        const id = countryId(country);
        return mapCountry(country, { flag: !shared.has(id), map: maps.has(`media/maps/${id}.webp`) });
    });
    const files = new Map();
    files.set('bank.json', json({ format: 1, title: TITLE, language: LANGUAGE, items, templates: TEMPLATES }));
    for (const language of Object.keys(TRANSLATIONS)) {
        const translated = Object.fromEntries(sorted.map((country) => [countryId(country), mapItemTranslation(country, language)]));
        files.set(`translations.${language}.json`, json({ items: translated, templates: TEMPLATE_TRANSLATIONS[language] }));
    }
    for (const item of items.filter((candidate) => candidate.fields.flag !== undefined)) {
        files.set(`media/${item.fields.flag.file}`, flags.get(item.id));
    }
    const version = sourceVersion(source);
    files.set('SOURCES.md', buildSources({ ...version, date: importDate(bankDirectory, version, date), shared, unmapped, credits }));
    const counts = {
        items: items.length,
        flags: items.length - shared.size,
        maps: maps.size,
        translations: Object.keys(TRANSLATIONS).length,
        templates: TEMPLATES.length,
    };
    return { files, maps, counts };
}

async function renameWithRetry(from, to, rename, wait) {
    for (let attempt = 1; ; attempt++) {
        try {
            rename(from, to);
            return;
        }
        catch (error) {
            if (!RETRY_CODES.has(error.code) || attempt >= RENAME_ATTEMPTS) {
                throw error;
            }
            await new Promise((resolve) => setTimeout(resolve, wait));
        }
    }
}

/**
 * Replaces the target folder by the staged folder; the old folder stays in place until the new one can take its place.
 * @param {string} staged the folder that holds the new content
 * @param {string} target the folder to replace, which may be missing
 * @param {{ rename?: function, wait?: number }} options the rename function and the milliseconds between attempts
 * @returns {Promise<void>}
 * @throws {Error} the last rename error, after the old folder is back in place
 */
export async function replaceDirectory(staged, target, { rename = renameSync, wait = RENAME_WAIT } = {}) {
    const backup = path.join(path.dirname(staged), BACKUP);
    rmSync(backup, { recursive: true, force: true });
    const hadTarget = existsSync(target);
    if (hadTarget) {
        await renameWithRetry(target, backup, rename, wait);
    }
    try {
        await renameWithRetry(staged, target, rename, wait);
    }
    catch (error) {
        if (hadTarget) {
            await renameWithRetry(backup, target, rename, wait);
        }
        throw error;
    }
    rmSync(backup, { recursive: true, force: true });
}

function writeFiles(directory, files) {
    for (const [relative, content] of files) {
        const file = path.join(directory, ...relative.split('/'));
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, content);
    }
}

/**
 * Imports the source project as the bank, replacing its folder as a whole, and checks the result.
 * @param {{ source: string, data: string, date?: string, dryRun?: boolean }} options
 * @returns {Promise<{ bankDirectory: string, files: string[], counts: { items: number, flags: number, maps: number, translations: number, templates: number } }>}
 * @throws {ImportError} when the source is missing or invalid, or the bank fails the check
 */
export async function importBank({ source, data, date = today(), dryRun = false }) {
    if (!existsSync(source)) {
        throw new ImportError(`The source folder ${source} does not exist; pass the country-study-help checkout with --source.`);
    }
    const bankDirectory = path.join(data, BANK_NAME);
    const { files, maps, counts } = planBank(source, bankDirectory, date);
    const result = { bankDirectory, files: [...files.keys(), ...maps.keys()].sort(), counts };
    if (dryRun) {
        return result;
    }
    const shrunk = await mapLimited([...maps], MAP_CONCURRENCY, async ([relative, file]) => [relative, await shrinkMap(readFileSync(file), file)]);
    shrunk.forEach(([relative, image]) => files.set(relative, image));
    const staging = path.join(data, STAGING);
    rmSync(staging, { recursive: true, force: true });
    try {
        writeFiles(path.join(staging, BANK_NAME), files);
        const problems = checkBank(staging, BANK_NAME);
        if (problems.length > 0) {
            throw new ImportError(`The imported bank fails the check, so the import keeps the old bank:\n${problems.join('\n')}`);
        }
        await replaceDirectory(path.join(staging, BANK_NAME), bankDirectory);
    }
    finally {
        rmSync(staging, { recursive: true, force: true });
    }
    return result;
}

function describe(result) {
    const { counts } = result;
    const languages = Object.keys(TRANSLATIONS).join(', ');
    return `${counts.items} countries, ${counts.flags} flags, ${counts.maps} ${counts.maps === 1 ? 'map' : 'maps'}, ${counts.templates} templates, `
        + `and ${counts.translations} translations (${languages})`;
}

function displayPath(file) {
    const relative = path.relative(process.cwd(), file);
    return (relative.startsWith('..') || path.isAbsolute(relative) ? file : relative).replaceAll('\\', '/');
}

/**
 * Runs the import from the command line.
 * @param {string[]} argv the arguments after the script path
 * @returns {Promise<number>} the exit code
 */
export async function main(argv) {
    let values;
    try {
        ({ values } = parseArgs({
            args: argv,
            options: {
                'source': { type: 'string', default: path.join(REPO_ROOT, '..', 'country-study-help') },
                'data': { type: 'string', default: DEFAULT_DATA },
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
    const source = path.resolve(values.source);
    try {
        const result = await importBank({ source, data: path.resolve(values.data), dryRun: values['dry-run'] });
        const target = `${displayPath(result.bankDirectory)}/`;
        if (values['dry-run']) {
            const media = result.files.filter((file) => file.startsWith('media/')).length;
            const listed = result.files.filter((file) => !file.startsWith('media/'));
            process.stdout.write([
                `Dry run: the import would replace ${target} with ${result.files.length} files from ${displayPath(source)}.`,
                ...listed.map((file) => `  ${file}`),
                `  media/: ${media} files`,
                `It would import ${describe(result)}. Nothing was written.`,
                '',
            ].join('\n'));
        }
        else {
            process.stdout.write(`Imported ${describe(result)} from ${displayPath(source)} into ${target}.\n`);
        }
        return EXIT_OK;
    }
    catch (error) {
        process.stderr.write(`Error: ${error instanceof ImportError ? error.message : error.stack}\n`);
        return EXIT_FAILURE;
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}
