import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BankFormatError, BankNotFoundError, checkBank, listBanks, loadBank } from '../src/banks.js';

const fixtureBank = fileURLToPath(new URL('./fixtures/banks/sample-bank/', import.meta.url));
const BANK = 'sample-bank';

let directory;
let bankDirectory;

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-banks-'));
    bankDirectory = path.join(directory, BANK);
    await cp(fixtureBank, bankDirectory, { recursive: true });
});

afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
});

async function editJson(file, edit) {
    const target = path.join(bankDirectory, file);
    const data = JSON.parse(await readFile(target, 'utf8'));
    edit(data);
    await writeFile(target, JSON.stringify(data, null, 2));
}

function editBank(edit) {
    return editJson('bank.json', edit);
}

function editQuestion(id, edit) {
    return editBank((bank) => edit(bank.questions.find((question) => question.id === id)));
}

function editTranslation(edit) {
    return editJson('translations.fr.json', edit);
}

describe('listBanks', () => {
    it('describes a valid bank and lists a broken bank with its error', async () => {
        const broken = path.join(directory, 'broken-bank');
        await cp(fixtureBank, broken, { recursive: true });
        await rm(path.join(broken, 'SOURCES.md'));
        await writeFile(path.join(directory, 'README.md'), 'not a bank');

        expect(listBanks(directory)).toEqual([
            {
                name: 'broken-bank',
                title: null,
                language: null,
                translations: [],
                questions: 0,
                tags: {},
                error: expect.stringContaining('SOURCES.md'),
            },
            {
                name: BANK,
                title: 'Sample bank',
                language: 'nl',
                translations: ['fr'],
                questions: 3,
                tags: { danger: 1, recognize: 2 },
                error: null,
            },
        ]);
    });

    it('returns an empty list for a missing directory', () => {
        expect(listBanks(path.join(directory, 'missing'))).toEqual([]);
    });
});

describe('loadBank', () => {
    it('loads a valid bank with its questions and its translation', () => {
        const loaded = loadBank(directory, BANK);
        expect(loaded.name).toBe(BANK);
        expect(loaded.path).toBe(bankDirectory);
        expect(loaded.mediaDirectory).toBe(path.join(bankDirectory, 'media'));
        expect(loaded.title).toBe('Sample bank');
        expect(loaded.language).toBe('nl');
        expect(loaded.questions.map((question) => question.id)).toEqual(['rec-a1a', 'pick-sign', 'speed-1']);
        expect(loaded.questions[1].options[0]).toEqual({ media: { file: 'answers/left.svg', alt: 'Bord A' } });
        expect(Object.keys(loaded.translations)).toEqual(['fr']);
        expect(loaded.translations.fr['pick-sign']).toEqual({
            question: 'Quel panneau annonce un virage à gauche ?',
            options: ['Panneau A', 'Panneau B', 'Aucun des deux'],
        });
    });

    it('rejects an unknown name and names the banks that exist', () => {
        expect(() => loadBank(directory, 'nope')).toThrow(BankNotFoundError);
        expect(() => loadBank(directory, 'nope')).toThrow(/sample-bank/);
    });

    it('throws with the problems of an invalid bank', async () => {
        await editQuestion('rec-a1a', (question) => {
            delete question.source;
        });
        let error;
        try {
            loadBank(directory, BANK);
        }
        catch (caught) {
            error = caught;
        }
        expect(error).toBeInstanceOf(BankFormatError);
        expect(error.message).toMatch(/Question "rec-a1a".*"source"/);
        expect(error.problems).toHaveLength(1);
    });
});

describe('checkBank', () => {
    it('finds no problems in a valid bank', () => {
        expect(checkBank(directory, BANK)).toEqual([]);
    });

    it('returns every problem, not only the first', async () => {
        await editQuestion('rec-a1a', (question) => {
            delete question.source;
        });
        await editQuestion('speed-1', (question) => {
            question.correct = 9;
        });
        const problems = checkBank(directory, BANK);
        expect(problems).toHaveLength(2);
        expect(problems[0]).toMatch(/"rec-a1a"/);
        expect(problems[1]).toMatch(/"speed-1"/);
    });

    it('reports a missing bank folder', () => {
        expect(checkBank(directory, 'nope')).toEqual([expect.stringMatching(/not found/)]);
    });

    it('reports a bank name that is not kebab-case', async () => {
        await rename(bankDirectory, path.join(directory, 'Sample_Bank'));
        expect(checkBank(directory, 'Sample_Bank')).toEqual([expect.stringMatching(/name "Sample_Bank"/)]);
    });

    it('reports a missing bank.json', async () => {
        await rm(path.join(bankDirectory, 'bank.json'));
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/bank\.json is missing/)]);
    });

    it('reports a bank.json that is not valid JSON', async () => {
        await writeFile(path.join(bankDirectory, 'bank.json'), '{ "format": 1,');
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/bank\.json is not valid JSON/)]);
    });

    it('reports a missing SOURCES.md', async () => {
        await rm(path.join(bankDirectory, 'SOURCES.md'));
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/SOURCES\.md is missing/)]);
    });

    it.each([
        ['a format other than 1', (bank) => (bank.format = 2), /"format" must be 1/],
        ['a missing title', (bank) => (delete bank.title), /"title" must be a non-empty string/],
        ['a language that is no language code', (bank) => (bank.language = 'Dutch'), /"language" must be a language code/],
        ['no questions', (bank) => (bank.questions = []), /"questions" must be a list of at least one question/],
        ['an unknown top-level key', (bank) => (bank.author = 'me'), /bank\.json has an unknown key "author"/],
        ['a question that is no object', (bank) => (bank.questions.push('what?')), /Question 4 must be an object/],
        ['an invalid id', (bank) => (bank.questions[0].id = 'Rec A1A'), /Question 1 has an invalid id "Rec A1A"/],
        ['a duplicate id', (bank) => (bank.questions[2].id = 'rec-a1a'), /Question "rec-a1a" appears more than once/],
    ])('reports %s', async (_label, edit, message) => {
        await editBank(edit);
        expect(checkBank(directory, BANK)).toContainEqual(expect.stringMatching(message));
    });

    it.each([
        ['tags that are no list', (question) => (question.tags = 'danger'), /"tags" must be a list/],
        ['a tag that is not kebab-case', (question) => (question.tags = ['Danger']), /tag "Danger" must be lowercase kebab-case/],
        ['an empty question text', (question) => (question.question = ' '), /"question" must be a non-empty string/],
        ['media that is no object', (question) => (question.media = 'signs/a1a.svg'), /"media" must be an object/],
        ['a media path that leaves media/', (question) => (question.media.file = '../bank.json'), /media file "..\/bank.json" must be a path below media\//],
        ['a media path with backslashes', (question) => (question.media.file = 'signs\\a1a.svg'), /must be a path below media\//],
        ['a media alt that is no string', (question) => (question.media.alt = 3), /media "alt" must be a string/],
        ['an unknown media key', (question) => (question.media.width = 3), /media has an unknown key "width"/],
        ['a missing media file', (question) => (question.media.file = 'signs/gone.svg'), /media file "signs\/gone.svg" is missing/],
        ['one option', (question) => (question.options = ['Ja']), /"options" must hold two to six options/],
        ['seven options', (question) => (question.options = ['1', '2', '3', '4', '5', '6', '7']), /"options" must hold two to six options/],
        ['an empty option', (question) => (question.options[1] = ''), /option 2 must be a non-empty string or an image/],
        ['an option with an unknown key', (question) => (question.options[1] = { media: { file: 'signs/a1a.svg' }, text: 'x' }), /option 2 must be a non-empty string or an image/],
        ['an option image that is missing', (question) => (question.options[1] = { media: { file: 'signs/gone.svg' } }), /option 2 media file "signs\/gone.svg" is missing/],
        ['a correct index out of range', (question) => (question.correct = 2), /"correct" must be the index of an option, 0 to 1/],
        ['a correct index that is no number', (question) => (question.correct = '0'), /"correct" must be the index of an option/],
        ['an empty explanation', (question) => (question.explanation = ''), /"explanation" must be a non-empty string/],
        ['a missing source', (question) => (delete question.source), /"source" must be an http or https URL/],
        ['a source that is no web address', (question) => (question.source = 'ftp://example.org/rules'), /"source" must be an http or https URL/],
        ['an unknown question key', (question) => (question.hint = 'Links'), /has an unknown key "hint"/],
    ])('reports %s and names the question', async (_label, edit, message) => {
        await editQuestion('rec-a1a', edit);
        const problems = checkBank(directory, BANK);
        expect(problems).toContainEqual(expect.stringMatching(message));
        expect(problems.find((problem) => message.test(problem))).toMatch(/^Question "rec-a1a"/);
    });

    it('reports a translation file whose name carries no language code', async () => {
        await rename(path.join(bankDirectory, 'translations.fr.json'), path.join(bankDirectory, 'translations.french.json'));
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/translations\.french\.json.*language code/)]);
    });

    it('reports a translation into the language of bank.json', async () => {
        await rename(path.join(bankDirectory, 'translations.fr.json'), path.join(bankDirectory, 'translations.nl.json'));
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/translations\.nl\.json.*language of bank\.json/)]);
    });

    it('reports a translation file that is not valid JSON', async () => {
        await writeFile(path.join(bankDirectory, 'translations.fr.json'), '{');
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(/translations\.fr\.json is not valid JSON/)]);
    });

    it.each([
        ['an unknown top-level key', (file) => (file.language = 'fr'), /translations\.fr\.json has an unknown key "language"/],
        ['a missing question', (file) => (delete file.questions['speed-1']), /translations\.fr\.json: question "speed-1" is missing/],
        ['a question the bank lacks', (file) => (file.questions.other = { question: 'Q', options: ['a', 'b'] }), /translations\.fr\.json: question "other" is not in the bank/],
        ['a wrong option count', (file) => (file.questions['rec-a1a'].options.pop()), /translations\.fr\.json: question "rec-a1a" "options" must hold 2 non-empty strings/],
        ['an empty question text', (file) => (file.questions['rec-a1a'].question = ''), /translations\.fr\.json: question "rec-a1a" "question" must be a non-empty string/],
        ['a missing explanation', (file) => (delete file.questions['speed-1'].explanation), /translations\.fr\.json: question "speed-1" must have an "explanation"/],
        ['an explanation the bank lacks', (file) => (file.questions['pick-sign'].explanation = 'Non.'), /translations\.fr\.json: question "pick-sign" must not have an "explanation"/],
        ['an unknown entry key', (file) => (file.questions['rec-a1a'].note = 'x'), /translations\.fr\.json: question "rec-a1a" has an unknown key "note"/],
    ])('reports a translation with %s', async (_label, edit, message) => {
        await editTranslation(edit);
        expect(checkBank(directory, BANK)).toEqual([expect.stringMatching(message)]);
    });

    it('accepts a bank without translations', async () => {
        await rm(path.join(bankDirectory, 'translations.fr.json'));
        await mkdir(path.join(bankDirectory, 'media', 'unused'));
        expect(checkBank(directory, BANK)).toEqual([]);
        expect(listBanks(directory)[0].translations).toEqual([]);
    });
});
