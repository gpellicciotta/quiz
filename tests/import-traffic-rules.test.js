import { execFile } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { existsSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkBank, listBanks } from '../src/banks.js';
import { BANK_NAME, buildSources, importBank, mapQuestion, mapTranslation, mediaFile } from '../scripts/import-traffic-rules.js';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/import-traffic-rules.js', import.meta.url));
const fixtureSource = fileURLToPath(new URL('./fixtures/traffic-rules-source/', import.meta.url));
const DATE = '2026-12-26';
const LANGUAGES = ['fr', 'de', 'en', 'it'];

const RECOGNIZE = {
    id: 'rec-a1a',
    type: 'recognize',
    category: 'gevaar',
    question: 'Wat betekent dit verkeersbord?',
    sign: 'assets/signs/A1a.svg',
    options: ['Gevaarlijke bocht naar links', 'Gevaarlijke bocht naar rechts', 'Rijbaanversmalling', 'Tweerichtingsverkeer'],
    correctIndex: 0,
    explanation: 'Dit gevaarsbord waarschuwt voor een gevaarlijke bocht naar links.',
    source: 'https://www.wegcode.be/nl/regelgeving/1975120109~hra8v386pu#art-66',
    signTitle: 'Gevaarlijke bocht naar links',
    signExplanation: 'Dit gevaarsbord waarschuwt voor een gevaarlijke bocht naar links.',
};

const IDENTIFY = {
    id: 'iden-b19',
    type: 'identify',
    category: 'voorrang',
    question: 'Welk bord hoort bij een smalle doorgang?',
    options: ['assets/signs/B19.svg', 'assets/signs/B1.svg', 'assets/signs/B17.svg', 'assets/signs/B9.svg'],
    correctIndex: 0,
    explanation: 'Bord B19 duidt een smalle doorgang aan.',
    source: 'https://www.wegcode.be/nl/regelgeving/1975120109~hra8v386pu#art-67',
};

const RULE = {
    id: 'rule-snelheid-bebouwd',
    type: 'rule',
    category: 'snelheid',
    question: 'Wat is de maximumsnelheid binnen de bebouwde kom?',
    options: ['50 km/u', '30 km/u', '70 km/u', '90 km/u'],
    correctIndex: 0,
    explanation: 'Binnen de bebouwde kom geldt standaard 50 km/u.',
    source: 'https://www.wegcode.be/nl/regelgeving/1975120109~hra8v386pu#art-11',
    since: 1992,
};

const SITUATION = {
    id: 'sit-01-b5-stop',
    type: 'situation',
    category: 'voorrang',
    question: 'Moet je hier stoppen?',
    image: 'assets/situations/sit-01-b5-stop.jpg',
    options: ['Nee', 'Ja', 'Alleen met de auto'],
    correctIndex: 1,
    explanation: 'Een STOP-bord verplicht iedere bestuurder om te stoppen.',
    source: 'https://www.wegcode.be/nl/regelgeving/1975120109~hra8v386pu#art-67',
};

describe('mediaFile', () => {
    it('drops the assets folder and lowercases the path', () => {
        expect(mediaFile('assets/signs/A1a.svg')).toBe('signs/a1a.svg');
        expect(mediaFile('assets/situations/sit-01-b5-stop.jpg')).toBe('situations/sit-01-b5-stop.jpg');
    });

    it('rejects a path outside the sign and situation folders', () => {
        expect(() => mediaFile('assets/icons/logo.svg')).toThrow(/assets\/icons\/logo\.svg/);
    });
});

describe('mapQuestion', () => {
    it('maps a recognize question with its sign and leaves the sign title out', () => {
        expect(mapQuestion(RECOGNIZE)).toEqual({
            id: 'rec-a1a',
            tags: ['recognize', 'gevaar'],
            question: 'Wat betekent dit verkeersbord?',
            media: { file: 'signs/a1a.svg', alt: 'Verkeersbord' },
            options: RECOGNIZE.options,
            correct: 0,
            explanation: RECOGNIZE.explanation,
            source: RECOGNIZE.source,
        });
    });

    it('turns the sign options of an identify question into image options', () => {
        const question = mapQuestion(IDENTIFY);
        expect(question.tags).toEqual(['identify', 'voorrang']);
        expect(question.media).toBeUndefined();
        expect(question.options).toEqual([
            { media: { file: 'signs/b19.svg', alt: 'Verkeersbord' } },
            { media: { file: 'signs/b1.svg', alt: 'Verkeersbord' } },
            { media: { file: 'signs/b17.svg', alt: 'Verkeersbord' } },
            { media: { file: 'signs/b9.svg', alt: 'Verkeersbord' } },
        ]);
    });

    it('tags a rule with the year it took effect', () => {
        const question = mapQuestion(RULE);
        expect(question.tags).toEqual(['rule', 'snelheid', 'since-1992']);
        expect(question.media).toBeUndefined();
        expect(question).not.toHaveProperty('since');
    });

    it('maps a three-option situation question with its photo', () => {
        const question = mapQuestion(SITUATION);
        expect(question.tags).toEqual(['situation', 'voorrang']);
        expect(question.media).toEqual({ file: 'situations/sit-01-b5-stop.jpg', alt: 'Verkeerssituatie' });
        expect(question.options).toHaveLength(3);
        expect(question.correct).toBe(1);
    });

    it('rejects an unknown question type', () => {
        expect(() => mapQuestion({ ...RULE, type: 'quiz' })).toThrow(/rule-snelheid-bebouwd.*quiz/);
    });
});

describe('mapTranslation', () => {
    it('keeps the texts and leaves the sign title and explanation out', () => {
        const entry = {
            question: 'Que signifie ce panneau ?',
            options: ['Virage à gauche', 'Virage à droite', 'Rétrécissement', 'Deux sens'],
            explanation: 'Ce panneau avertit d\'un virage.',
            signTitle: 'Virage à gauche',
            signExplanation: 'Ce panneau avertit d\'un virage.',
        };
        expect(mapTranslation(RECOGNIZE, entry, 'fr')).toEqual({
            question: entry.question,
            options: entry.options,
            explanation: entry.explanation,
        });
    });

    it('translates the image options of an identify question into neutral alt texts', () => {
        const entry = { question: 'Which sign?', options: IDENTIFY.options, explanation: 'Sign B19.' };
        expect(mapTranslation(IDENTIFY, entry, 'en').options).toEqual(['Traffic sign', 'Traffic sign', 'Traffic sign', 'Traffic sign']);
        expect(mapTranslation(IDENTIFY, entry, 'fr').options[0]).toBe('Panneau de signalisation');
    });

    it('rejects a missing entry and names the question', () => {
        expect(() => mapTranslation(RULE, undefined, 'de')).toThrow(/rule-snelheid-bebouwd.*de/);
    });
});

describe('buildSources', () => {
    const sourcesMarkdown = '# Sources\n\n## Sign images\n\nLicense: public domain.\n\n| A1a.svg | x |\n\n'
        + '## Manual review recommended\n\n- skip me\n\n## Situation photo sources\n\nPhotos.\n\n### More photos\n\n| `sit-01.jpg` |\n';

    it('records the commit and the date and copies the sign and photo sections', () => {
        const text = buildSources({ sourcesMarkdown, commit: 'abc123', dirty: false, date: DATE });
        expect(text).toContain('`abc123`');
        expect(text).toContain(DATE);
        expect(text).toContain('License: public domain.');
        expect(text).toContain('| A1a.svg | x   |');
        expect(text).toContain('| `sit-01.jpg` |');
        expect(text).toContain('#### More photos');
        expect(text).not.toContain('skip me');
        expect(text).toContain('De Grote Verkeerstoets');
    });

    it('writes Markdown that passes the lint: padded tables and no blank line after a heading', () => {
        const markdown = '# S\n\n## Sign images\n\n| File | Page |\n|---|---|\n| A1a.svg | [é](https://example.org/a) |\n| `B1.svg` | x |\n\n'
            + '## Situation photo sources\n\nPhotos.\n';
        const text = buildSources({ sourcesMarkdown: markdown, commit: null, dirty: false, date: DATE });
        expect(text).toContain([
            '| File     | Page                       |',
            '| :------- | :------------------------- |',
            '| A1a.svg  | [é](https://example.org/a) |',
            '| `B1.svg` | x                          |',
        ].join('\n'));
        expect(text).not.toMatch(/^#.*\n\n/m);
        expect(text).toContain('[devops.py](../../scripts/devops.py)');
    });

    it('says so when the source is not a Git checkout or has uncommitted changes', () => {
        expect(buildSources({ sourcesMarkdown, commit: null, dirty: false, date: DATE })).toMatch(/not a Git checkout/);
        expect(buildSources({ sourcesMarkdown, commit: 'abc123', dirty: true, date: DATE })).toMatch(/uncommitted changes/);
    });

    it('rejects a sources file without the sign section', () => {
        expect(() => buildSources({ sourcesMarkdown: '# Sources\n', commit: null, dirty: false, date: DATE })).toThrow(/Sign images/);
    });
});

describe('importBank', () => {
    let directory;
    let source;
    let data;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-import-'));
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
        expect(result.counts).toEqual({ questions: 5, translations: 4, signs: 6, situations: 1 });
        expect(checkBank(data, BANK_NAME)).toEqual([]);
        const [bank] = listBanks(data);
        expect(bank).toMatchObject({ name: BANK_NAME, language: 'nl', questions: 5, error: null });
        expect(bank.translations.sort()).toEqual([...LANGUAGES].sort());
        expect(bank.tags).toMatchObject({ recognize: 1, identify: 1, rule: 2, situation: 1, 'since-1992': 1 });
        const files = Object.keys(await snapshot(path.join(data, BANK_NAME)));
        expect(files).toContain('media/signs/a1a.svg');
        expect(files).toContain('media/situations/sit-01-b5-stop.jpg');
        expect(files).toContain('SOURCES.md');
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
        await cp(path.join(source, 'assets', 'signs', 'A1a.svg'), stray);
        await importBank({ source, data, date: DATE });
        expect(existsSync(stray)).toBe(false);
    });

    it.each([['old', () => path.join(data, BANK_NAME)], ['new', () => path.join(data, '.import', BANK_NAME)]])(
        'keeps every file of the old bank when Windows refuses to move the %s folder',
        async (_label, folder) => {
            await importBank({ source, data, date: DATE });
            const old = await snapshot(data);
            const rename = (from, to) => {
                if (from === folder()) {
                    throw Object.assign(new Error('operation not permitted'), { code: 'EPERM' });
                }
                renameSync(from, to);
            };
            const imported = importBank({ source, data, date: '2026-12-31', replacement: { rename, wait: 1 } });
            await expect(imported).rejects.toThrow(/old folder is unchanged/);
            expect(await snapshot(data)).toEqual(old);
        },
    );

    it('writes nothing on a dry run', async () => {
        const result = await importBank({ source, data, date: DATE, dryRun: true });
        expect(result.counts.questions).toBe(5);
        expect(result.files).toContain('bank.json');
        expect(existsSync(data)).toBe(false);
    });

    it('rejects a missing source folder and names the --source option', async () => {
        await expect(importBank({ source: path.join(directory, 'missing'), data, date: DATE })).rejects.toThrow(/missing.*--source/);
    });
});

describe('the import script', () => {
    let directory;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-import-cli-'));
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it('reports the planned files and counts on a dry run', async () => {
        const data = path.join(directory, 'data');
        const { stdout } = await run(process.execPath, [script, '--source', fixtureSource, '--data', data, '--dry-run']);
        expect(stdout).toMatch(/5 questions/);
        expect(stdout).toMatch(/6 signs/);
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
