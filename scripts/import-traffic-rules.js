#!/usr/bin/env node
// Imports the Belgian traffic rules of the verkeersregels-quiz project as the question bank data/belgian-traffic-rules/.
// The devops action "import-bank belgian-traffic-rules" runs this script; see docs/devops.md.
// The mapping is pure functions; file access stays in importBank and main.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkBank } from '../src/banks.js';
import { replaceDirectory, ReplaceDirectoryError } from './replace-directory.js';

export const BANK_NAME = 'belgian-traffic-rules';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DATA = path.join(REPO_ROOT, 'data');
const SOURCE_REPOSITORY = 'https://github.com/gpellicciotta/verkeersregels-quiz';
const TITLE = 'Belgische verkeersregels';
const LANGUAGE = 'nl';
const TRANSLATIONS = ['fr', 'de', 'en', 'it'];
const TYPES = ['recognize', 'identify', 'rule', 'situation'];
const MEDIA_FOLDERS = { 'assets/signs/': 'signs', 'assets/situations/': 'situations' };
const SIGN_SECTION = 'Sign images';
const PHOTO_SECTION = 'Situation photo sources';
const STAGING = '.import';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

// Neutral alt texts that never name the sign, so that the alt text cannot give the answer away.
const ALT_TEXTS = {
    nl: { signs: 'Verkeersbord', situations: 'Verkeerssituatie' },
    fr: { signs: 'Panneau de signalisation', situations: 'Situation de circulation' },
    de: { signs: 'Verkehrszeichen', situations: 'Verkehrssituation' },
    en: { signs: 'Traffic sign', situations: 'Traffic situation' },
    it: { signs: 'Segnale stradale', situations: 'Situazione stradale' },
};

const USAGE = `Usage: node scripts/import-traffic-rules.js [--source PATH] [--data PATH] [--dry-run]

Imports the verkeersregels-quiz project as the question bank data/${BANK_NAME}/.

Options:
  --source PATH  the verkeersregels-quiz checkout (default: ../verkeersregels-quiz)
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

function mediaFolder(sourcePath) {
    const prefix = Object.keys(MEDIA_FOLDERS).find((candidate) => typeof sourcePath === 'string' && sourcePath.startsWith(candidate));
    if (!prefix) {
        throw new ImportError(`Media path "${sourcePath}" lies outside ${Object.keys(MEDIA_FOLDERS).join(' and ')}.`);
    }
    return { prefix, folder: MEDIA_FOLDERS[prefix] };
}

/**
 * Maps a media path of the source project to a lowercase path below the media folder of the bank.
 * @param {string} sourcePath such as "assets/signs/A1a.svg"
 * @returns {string} such as "signs/a1a.svg"
 */
export function mediaFile(sourcePath) {
    const { prefix, folder } = mediaFolder(sourcePath);
    return `${folder}/${sourcePath.slice(prefix.length).toLowerCase()}`;
}

function media(sourcePath, language) {
    const file = mediaFile(sourcePath);
    return { file, alt: ALT_TEXTS[language][file.split('/')[0]] };
}

/**
 * Maps one question of the source project to a bank question.
 * @param {object} source a question of data/questions.json
 * @returns {object} the bank question
 */
export function mapQuestion(source) {
    if (!TYPES.includes(source.type)) {
        throw new ImportError(`Question "${source.id}" has the unknown type "${source.type}"; expected one of ${TYPES.join(', ')}.`);
    }
    const tags = [source.type, source.category];
    if (source.since !== undefined) {
        tags.push(`since-${source.since}`);
    }
    const question = { id: source.id, tags, question: source.question };
    const shown = source.sign ?? source.image;
    if (shown !== undefined) {
        question.media = media(shown, LANGUAGE);
    }
    question.options = source.type === 'identify'
        ? source.options.map((option) => ({ media: media(option, LANGUAGE) }))
        : source.options;
    question.correct = source.correctIndex;
    if (source.explanation !== undefined) {
        question.explanation = source.explanation;
    }
    question.source = source.source;
    return question;
}

/**
 * Maps the translation of one question to a bank translation entry.
 * @param {object} source the question of data/questions.json
 * @param {object | undefined} entry its entry in data/translations.{language}.json
 * @param {string} language the language of the entry
 * @returns {{ question: string, options: string[], explanation?: string }}
 */
export function mapTranslation(source, entry, language) {
    if (entry === undefined || entry === null) {
        throw new ImportError(`Question "${source.id}" has no translation in "${language}".`);
    }
    const translated = { question: entry.question };
    translated.options = source.type === 'identify'
        ? source.options.map((option) => media(option, language).alt)
        : entry.options;
    if (entry.explanation !== undefined) {
        translated.explanation = entry.explanation;
    }
    return translated;
}

// Returns the lines of the level-two section with the given title, without its heading, or undefined.
function section(markdown, title) {
    const lines = markdown.split(/\r?\n/);
    const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${title}`.toLowerCase());
    if (start < 0) {
        return undefined;
    }
    const end = lines.findIndex((line, index) => index > start && /^##\s/.test(line));
    return lines.slice(start + 1, end < 0 ? lines.length : end);
}

// Moves every heading outside code fences one level deeper.
function demote(lines) {
    let fenced = false;
    return lines.map((line) => {
        if (/^\s*(```|~~~)/.test(line)) {
            fenced = !fenced;
        }
        return !fenced && /^#{1,5}\s/.test(line) ? `#${line}` : line;
    });
}

// Splits a table row into its cells, keeping pipes inside code spans and escaped pipes.
function tableCells(row) {
    const cells = [];
    let cell = '';
    let code = false;
    const text = row.trim().replace(/^\|/, '').replace(/\|$/, '');
    for (let index = 0; index < text.length; index++) {
        const character = text[index];
        if (character === '\\' && index + 1 < text.length) {
            cell += character + text[++index];
            continue;
        }
        if (character === '`') {
            code = !code;
        }
        if (character === '|' && !code) {
            cells.push(cell.trim());
            cell = '';
            continue;
        }
        cell += character;
    }
    cells.push(cell.trim());
    return cells;
}

function width(text) {
    return [...text].length;
}

// Pads the cells of one table so that its pipes line up, as the Markdown lint requires.
function alignTable(rows) {
    const table = rows.map(tableCells);
    const isDelimiter = (cells) => cells.every((cell) => /^:?-+:?$/.test(cell));
    const columns = Math.max(...table.map((cells) => cells.length));
    const widths = Array.from({ length: columns }, (_, column) => Math.max(3, ...table
        .filter((cells) => !isDelimiter(cells))
        .map((cells) => width(cells[column] ?? ''))));
    return table.map((cells) => {
        const padded = widths.map((size, column) => {
            const cell = cells[column] ?? '';
            if (isDelimiter(cells)) {
                const right = cell.endsWith(':');
                const left = cell.startsWith(':') || !right;
                return `${left ? ':' : '-'}${'-'.repeat(size - 2)}${right ? ':' : '-'}`;
            }
            return cell + ' '.repeat(size - width(cell));
        });
        return `| ${padded.join(' | ')} |`;
    });
}

// Aligns every table and drops blank lines right after a heading, outside code fences.
function tidy(lines) {
    const result = [];
    let fenced = false;
    let table = [];
    const flush = () => {
        result.push(...(table.length > 0 ? alignTable(table) : []));
        table = [];
    };
    for (const line of lines) {
        if (/^\s*(```|~~~)/.test(line)) {
            fenced = !fenced;
        }
        if (!fenced && line.trimStart().startsWith('|')) {
            table.push(line);
            continue;
        }
        flush();
        if (!fenced && line.trim() === '' && /^#{1,6}\s/.test(result.at(-1) ?? '')) {
            continue;
        }
        result.push(line);
    }
    flush();
    return result;
}

function trimBlank(lines) {
    let start = 0;
    let end = lines.length;
    while (start < end && lines[start].trim() === '') {
        start++;
    }
    while (end > start && lines[end - 1].trim() === '') {
        end--;
    }
    return lines.slice(start, end);
}

/**
 * Writes SOURCES.md of the bank: the origin, the licenses, and the copied sign and photo sections of the source.
 * @param {{ sourcesMarkdown: string, commit: string | null, dirty: boolean, date: string }} input
 * @returns {string} the markdown text
 */
export function buildSources({ sourcesMarkdown, commit, dirty, date }) {
    const copied = [SIGN_SECTION, PHOTO_SECTION].map((title) => {
        const lines = section(sourcesMarkdown, title);
        if (!lines) {
            throw new ImportError(`The source data/SOURCES.md has no "## ${title}" section.`);
        }
        return [`### ${title}`, ...trimBlank(demote(lines))];
    });
    let version = commit === null ? 'a folder that is not a Git checkout' : `commit \`${commit}\``;
    if (commit !== null && dirty) {
        version += ', with uncommitted changes';
    }
    return tidy([
        '# Sources of the Belgian Traffic Rules Bank',
        'The `import-bank belgian-traffic-rules` action of [devops.py](../../scripts/devops.py) generates this bank.',
        'Change the source project and run the action again; never edit these files by hand.',
        '',
        `- Source: [verkeersregels-quiz](${SOURCE_REPOSITORY}), ${version}.`,
        `- Imported on ${date}.`,
        '',
        '## Questions',
        'The questions, options, explanations, and translations come from the source project.',
        'They come from `data/questions.json` and `data/translations.{{language}}.json`, under its MIT license.',
        'Each question keeps the `source` link to the traffic code article or the page that confirms it.',
        '',
        '## Media Files',
        '- `media/signs/` holds the SVG files of `assets/signs/` in the source project.',
        '- `media/situations/` holds the JPEG files of `assets/situations/` in the source project.',
        '- The bank writes every file name in lowercase; the copied tables below keep the source names.',
        '',
        '## Educational Exception',
        'The 40 photos `sit-01` to `sit-40` come from De Grote Verkeerstoets, without a license.',
        'This bank relies on the educational-use exception that the source project claims for them.',
        'That claim and its attribution follow below, as the source project states them.',
        '',
        '## Copied Sources',
        'These sections are copied from `data/SOURCES.md` of the source project, with each heading one level deeper.',
        '',
        ...copied.flatMap((lines) => [...lines, '']),
    ]).join('\n').replace(/\n+$/, '\n');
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
function sourceVersion(source) {
    try {
        if (!samePath(git(source, ['rev-parse', '--show-toplevel']), source)) {
            return { commit: null, dirty: false };
        }
        return { commit: git(source, ['rev-parse', 'HEAD']), dirty: git(source, ['status', '--porcelain']) !== '' };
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

// Lists every source media path that a question shows, in order of first use.
function mediaPaths(questions) {
    const paths = new Set();
    for (const question of questions) {
        for (const shown of [question.sign, question.image]) {
            if (shown !== undefined) {
                paths.add(shown);
            }
        }
        if (question.type === 'identify') {
            question.options.forEach((option) => paths.add(option));
        }
    }
    return [...paths];
}

// Reads the source project and returns the files of the bank by relative path.
function planBank(source, bankDirectory, date) {
    const questions = readJson(path.join(source, 'data', 'questions.json')).questions;
    if (!Array.isArray(questions) || questions.length === 0) {
        throw new ImportError(`The source file ${path.join(source, 'data', 'questions.json')} has no "questions" list.`);
    }
    const files = new Map();
    files.set('bank.json', json({ format: 1, title: TITLE, language: LANGUAGE, questions: questions.map(mapQuestion) }));
    for (const language of TRANSLATIONS) {
        const entries = readJson(path.join(source, 'data', `translations.${language}.json`));
        const translated = Object.fromEntries(questions.map((question) => [question.id, mapTranslation(question, entries[question.id], language)]));
        files.set(`translations.${language}.json`, json({ questions: translated }));
    }
    const counts = { questions: questions.length, translations: TRANSLATIONS.length, signs: 0, situations: 0 };
    const sources = path.join(source, 'data', 'SOURCES.md');
    if (!existsSync(sources)) {
        throw new ImportError(`The source file ${sources} is missing.`);
    }
    const sourcesMarkdown = readFileSync(sources, 'utf8');
    const copied = [SIGN_SECTION, PHOTO_SECTION].map((title) => section(sourcesMarkdown, title)?.join('\n') ?? '').join('\n').toLowerCase();
    const unlisted = [];
    for (const sourcePath of mediaPaths(questions)) {
        const target = `media/${mediaFile(sourcePath)}`;
        if (files.has(target)) {
            throw new ImportError(`Two media files map to ${target}; their names differ only in case.`);
        }
        const file = path.join(source, ...sourcePath.split('/'));
        if (!existsSync(file)) {
            throw new ImportError(`The source media file ${file} is missing.`);
        }
        files.set(target, readFileSync(file));
        counts[mediaFolder(sourcePath).folder]++;
        if (!copied.includes(path.posix.basename(sourcePath).toLowerCase())) {
            unlisted.push(sourcePath);
        }
    }
    if (unlisted.length > 0) {
        throw new ImportError(`The source data/SOURCES.md names no origin for ${unlisted.join(', ')}.`);
    }
    const version = sourceVersion(source);
    files.set('SOURCES.md', buildSources({ sourcesMarkdown, ...version, date: importDate(bankDirectory, version, date) }));
    return { files, counts };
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
 * @param {{ source: string, data: string, date?: string, dryRun?: boolean, replacement?: object }} options
 *   replacement holds the options of replaceDirectory
 * @returns {Promise<{ bankDirectory: string, files: string[], counts: { questions: number, translations: number, signs: number, situations: number } }>}
 * @throws {ImportError} when the source is missing or invalid, or the bank fails the check
 * @throws {ReplaceDirectoryError} when the new bank cannot take the place of the old one
 */
export async function importBank({ source, data, date = today(), dryRun = false, replacement = {} }) {
    if (!existsSync(source)) {
        throw new ImportError(`The source folder ${source} does not exist; pass the verkeersregels-quiz checkout with --source.`);
    }
    const bankDirectory = path.join(data, BANK_NAME);
    const { files, counts } = planBank(source, bankDirectory, date);
    const result = { bankDirectory, files: [...files.keys()], counts };
    if (dryRun) {
        return result;
    }
    const staging = path.join(data, STAGING);
    rmSync(staging, { recursive: true, force: true });
    try {
        writeFiles(path.join(staging, BANK_NAME), files);
        const problems = checkBank(staging, BANK_NAME);
        if (problems.length > 0) {
            throw new ImportError(`The imported bank fails the check, so the import keeps the old bank:\n${problems.join('\n')}`);
        }
        await replaceDirectory(path.join(staging, BANK_NAME), bankDirectory, replacement);
    }
    finally {
        rmSync(staging, { recursive: true, force: true });
    }
    return result;
}

function describe(result) {
    const { counts } = result;
    const languages = TRANSLATIONS.join(', ');
    return `${counts.questions} questions, ${counts.translations} translations (${languages}), `
        + `${counts.signs} signs, and ${counts.situations} situation photos`;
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
                'source': { type: 'string', default: path.join(REPO_ROOT, '..', 'verkeersregels-quiz') },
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
        process.stderr.write(`Error: ${error instanceof ImportError || error instanceof ReplaceDirectoryError ? error.message : error.stack}\n`);
        return EXIT_FAILURE;
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}
