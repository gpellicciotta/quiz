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
                items: 0,
                templates: {},
                pool: 0,
                tags: {},
                error: expect.stringContaining('SOURCES.md'),
            },
            {
                name: BANK,
                title: 'Sample bank',
                language: 'nl',
                translations: ['fr'],
                questions: 3,
                items: 0,
                templates: {},
                pool: 3,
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
        expect(loaded.items).toEqual([]);
        expect(loaded.templates).toEqual([]);
        expect(Object.keys(loaded.translations.fr)).toEqual(['questions', 'items', 'templates']);
        expect(loaded.translations.fr.questions['pick-sign']).toEqual({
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
        ['neither questions nor items', (bank) => (delete bank.questions), /bank\.json needs "questions", or "items" with "templates"/],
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

describe('items and templates', () => {
    const fixtureItemBank = fileURLToPath(new URL('./fixtures/item-banks/sample-countries/', import.meta.url));
    const ITEM_BANK = 'sample-countries';

    beforeEach(async () => {
        await rm(bankDirectory, { recursive: true });
        bankDirectory = path.join(directory, ITEM_BANK);
        await cp(fixtureItemBank, bankDirectory, { recursive: true });
    });

    function editItem(id, edit) {
        return editBank((bank) => edit(bank.items.find((item) => item.id === id)));
    }

    function editTemplate(id, edit) {
        return editBank((bank) => edit(bank.templates.find((template) => template.id === id)));
    }

    function editItemTranslation(edit) {
        return editJson('translations.nl.json', edit);
    }

    it('accepts a bank of items and templates without written questions', () => {
        expect(checkBank(directory, ITEM_BANK)).toEqual([]);
    });

    it('loads the items, the templates, and their translation', () => {
        const loaded = loadBank(directory, ITEM_BANK);
        expect(loaded.questions).toEqual([]);
        expect(loaded.items.map((item) => item.id)).toEqual(['be', 'nl', 'fr', 'jp', 'kr', 'cn', 'aq']);
        expect(loaded.items[0].fields.flag).toEqual({ file: 'flags/be.svg', alt: 'Flag of Belgium' });
        expect(loaded.templates.map((template) => template.id)).toEqual(['flag-to-name', 'name-to-capital', 'name-to-flag']);
        expect(loaded.translations.nl.questions).toEqual({});
        expect(loaded.translations.nl.items.be).toEqual({ name: 'België', capital: 'Brussel', region: 'Europa' });
        expect(loaded.translations.nl.templates['name-to-capital']).toEqual({ question: 'Wat is de hoofdstad van {{name}}?' });
    });

    it('lists the item count, the templates with their questions, and the pool', () => {
        expect(listBanks(directory)).toEqual([
            {
                name: ITEM_BANK,
                title: 'Sample countries',
                language: 'en',
                translations: ['nl'],
                questions: 0,
                items: 7,
                templates: { 'flag-to-name': 6, 'name-to-capital': 6, 'name-to-flag': 6 },
                pool: 18,
                tags: { asia: 9, benelux: 6, capital: 6, europe: 9, flag: 12 },
                error: null,
            },
        ]);
    });

    it('counts the written questions and the pairs of a bank that holds both', async () => {
        const written = JSON.parse(await readFile(path.join(fixtureBank, 'bank.json'), 'utf8'));
        await editBank((bank) => {
            bank.questions = [{ ...written.questions[2], media: undefined }];
        });
        await rm(path.join(bankDirectory, 'translations.nl.json'));
        const [listed] = listBanks(directory);
        expect(listed.error).toBeNull();
        expect(listed.questions).toBe(1);
        expect(listed.pool).toBe(19);
    });

    it.each([
        ['items that are no list', (bank) => (bank.items = {}), /bank\.json "items" must be a list of at least one item/],
        ['an empty item list', (bank) => (bank.items = []), /bank\.json "items" must be a list of at least one item/],
        ['items without templates', (bank) => (delete bank.templates), /bank\.json "templates" must be a list of at least one template, as the bank has items/],
        ['templates without items', (bank) => (delete bank.items), /bank\.json "items" must be a list of at least one item, as the bank has templates/],
        ['an item that is no object', (bank) => (bank.items.push('Peru')), /Item 8 must be an object/],
        ['an invalid item id', (bank) => (bank.items[0].id = 'BE'), /Item 1 has an invalid id "BE"/],
        ['a duplicate item id', (bank) => (bank.items[1].id = 'be'), /Item "be" appears more than once/],
        ['a template that is no object', (bank) => (bank.templates.push(3)), /Template 4 must be an object/],
        ['an invalid template id', (bank) => (bank.templates[0].id = 'Flag to name'), /Template 1 has an invalid id "Flag to name"/],
        ['a duplicate template id', (bank) => (bank.templates[1].id = 'flag-to-name'), /Template "flag-to-name" appears more than once/],
    ])('reports %s', async (_label, edit, message) => {
        await editBank(edit);
        expect(checkBank(directory, ITEM_BANK)).toContainEqual(expect.stringMatching(message));
    });

    it.each([
        ['an unknown item key', (item) => (item.population = 11), /has an unknown key "population"/],
        ['tags that are no list', (item) => (item.tags = 'europe'), /"tags" must be a list/],
        ['a tag that is not kebab-case', (item) => (item.tags = ['Europe']), /tag "Europe" must be lowercase kebab-case/],
        ['a missing source', (item) => (delete item.source), /"source" must be an http or https URL/],
        ['fields that are no object', (item) => (item.fields = ['Belgium']), /"fields" must be an object of at least one field/],
        ['no fields', (item) => (item.fields = {}), /"fields" must be an object of at least one field/],
        ['a field name that is not kebab-case', (item) => (item.fields.Name = 'België'), /field "Name" must have a lowercase kebab-case name/],
        ['an empty text field', (item) => (item.fields.capital = ' '), /field "capital" must be a non-empty string or a media object/],
        ['a field that is a number', (item) => (item.fields.capital = 3), /field "capital" must be a non-empty string or a media object/],
        ['a missing media file', (item) => (item.fields.flag.file = 'flags/gone.svg'), /field "flag" media file "flags\/gone.svg" is missing/],
        ['an unknown media key', (item) => (item.fields.flag.width = 3), /field "flag" media has an unknown key "width"/],
    ])('reports an item with %s and names the item', async (_label, edit, message) => {
        await editItem('be', edit);
        const problems = checkBank(directory, ITEM_BANK);
        expect(problems).toContainEqual(expect.stringMatching(message));
        expect(problems.find((problem) => message.test(problem))).toMatch(/^Item "be"/);
    });

    it('reports a field that is text in one item and media in another', async () => {
        await editItem('nl', (item) => (item.fields.flag = 'red, white, and blue'));
        expect(checkBank(directory, ITEM_BANK)).toContainEqual(expect.stringMatching(/^Item "nl" field "flag" is text, but it is media in item "be"/));
    });

    it.each([
        ['an unknown template key', 'flag-to-name', (template) => (template.hint = 'x'), /has an unknown key "hint"/],
        ['tags that are no list', 'flag-to-name', (template) => (template.tags = 'flag'), /"tags" must be a list/],
        ['an empty question text', 'flag-to-name', (template) => (template.question = ''), /"question" must be a non-empty string/],
        ['no ask field', 'flag-to-name', (template) => (delete template.ask), /"ask" must name a field of the items/],
        ['an ask field that no item has', 'flag-to-name', (template) => (template.ask = 'anthem'), /"ask" names no field of the items: "anthem"/],
        ['a show field that no item has', 'flag-to-name', (template) => (template.show = 'map'), /"show" names no field of the items: "map"/],
        ['a show field with text', 'flag-to-name', (template) => (template.show = 'capital'), /"show" must name a media field, not the text field "capital"/],
        ['the same show and ask field', 'name-to-flag', (template) => (template.show = 'flag'), /"show" and "ask" must name different fields/],
        ['an alt text without an image', 'name-to-capital', (template) => (template.alt = 'Flag'), /"alt" needs an image/],
        ['an empty alt text', 'flag-to-name', (template) => (template.alt = ''), /"alt" must be a non-empty string/],
        ['one option', 'flag-to-name', (template) => (template.options = 1), /"options" must be a whole number from two to six/],
        ['seven options', 'flag-to-name', (template) => (template.options = 7), /"options" must be a whole number from two to six/],
        ['options that are no number', 'flag-to-name', (template) => (template.options = '4'), /"options" must be a whole number from two to six/],
        ['a distractors field that no item has', 'flag-to-name', (template) => (template.distractors = 'continent'), /"distractors" names no field of the items: "continent"/],
        ['a distractors field with media', 'name-to-capital', (template) => (template.distractors = 'flag'), /"distractors" must name a text field, not the media field "flag"/],
        ['a placeholder that no item has', 'name-to-capital', (template) => (template.question = 'Capital of {{country}}?'), /"question" placeholder "{{country}}" names no text field of the items/],
        ['a placeholder for a media field', 'name-to-capital', (template) => (template.question = 'Capital of {{flag}}?'), /"question" placeholder "{{flag}}" names no text field of the items/],
        ['a placeholder that gives the answer away', 'name-to-capital', (template) => (template.question = 'Is {{capital}} the capital of {{name}}?'), /"question" placeholder "{{capital}}" gives the answer away/],
    ])('reports a template with %s and names the template', async (_label, id, edit, message) => {
        await editTemplate(id, edit);
        const problems = checkBank(directory, ITEM_BANK);
        expect(problems).toContainEqual(expect.stringMatching(message));
        expect(problems.find((problem) => message.test(problem))).toMatch(new RegExp(`^Template "${id}"`));
    });

    it('reports a template with more options than different answers', async () => {
        await editBank((bank) => {
            bank.items[1].fields.capital = 'Brussels';
            bank.items[2].fields.capital = 'Brussels';
            bank.templates[1].options = 5;
        });
        expect(checkBank(directory, ITEM_BANK)).toEqual([expect.stringMatching(/^Template "name-to-capital" needs 5 different values of "capital", but the items have 4/)]);
    });

    it('reads a placeholder with underscores as a field with dashes', async () => {
        await editBank((bank) => {
            for (const item of bank.items) {
                item.fields['short-name'] = item.fields.name;
            }
            bank.templates[1].question = 'What is the capital of {{ short_name }}?';
        });
        await editItemTranslation((file) => {
            for (const item of Object.values(file.items)) {
                item['short-name'] = item.name;
            }
        });
        expect(checkBank(directory, ITEM_BANK)).toEqual([]);
    });

    it('reports a template that fits no item', async () => {
        await editBank((bank) => {
            bank.items[6].fields.motto = 'None';
            bank.templates[1].question = 'Which capital goes with the motto {{motto}}?';
        });
        await editItemTranslation((file) => (file.items.aq.motto = 'Geen'));
        expect(checkBank(directory, ITEM_BANK)).toEqual([expect.stringMatching(/^Template "name-to-capital" fits no item/)]);
    });

    it.each([
        ['no items', (file) => (delete file.items), /translations\.nl\.json "items" must be an object of items by id/],
        ['no templates', (file) => (delete file.templates), /translations\.nl\.json "templates" must be an object of templates by id/],
        ['questions the bank lacks', (file) => (file.questions = {}), /translations\.nl\.json "questions" must be left out, as bank\.json has none/],
        ['an item the bank lacks', (file) => (file.items.pe = { name: 'Peru', capital: 'Lima', region: 'Zuid-Amerika' }), /translations\.nl\.json: item "pe" is not in the bank/],
        ['an item entry that is no object', (file) => (file.items.be = 'België'), /translations\.nl\.json: item "be" must be an object/],
        ['a missing text field', (file) => (delete file.items.be.capital), /translations\.nl\.json: item "be" field "capital" is missing/],
        ['a media field', (file) => (file.items.be.flag = 'Vlag'), /translations\.nl\.json: item "be" has no text field "flag" to translate/],
        ['an unknown field', (file) => (file.items.be.motto = 'Eendracht'), /translations\.nl\.json: item "be" has no text field "motto" to translate/],
        ['an empty field', (file) => (file.items.be.name = ''), /translations\.nl\.json: item "be" field "name" must be a non-empty string/],
        ['a missing template', (file) => (delete file.templates['name-to-flag']), /translations\.nl\.json: template "name-to-flag" is missing/],
        ['a template the bank lacks', (file) => (file.templates.other = { question: 'Q?' }), /translations\.nl\.json: template "other" is not in the bank/],
        ['an empty template question', (file) => (file.templates['flag-to-name'].question = ' '), /translations\.nl\.json: template "flag-to-name" "question" must be a non-empty string/],
        ['a missing alt text', (file) => (delete file.templates['flag-to-name'].alt), /translations\.nl\.json: template "flag-to-name" must have an "alt", a non-empty string, as the bank template has one/],
        ['an alt text the bank lacks', (file) => (file.templates['name-to-capital'].alt = 'Vlag'), /translations\.nl\.json: template "name-to-capital" must not have an "alt", as the bank template has none/],
        ['an unknown template key', (file) => (file.templates['flag-to-name'].note = 'x'), /translations\.nl\.json: template "flag-to-name" has an unknown key "note"/],
        ['a placeholder that no item has', (file) => (file.templates['name-to-capital'].question = 'Hoofdstad van {{land}}?'), /translations\.nl\.json: template "name-to-capital" "question" placeholder "{{land}}" names no text field of the items/],
    ])('reports a translation with %s', async (_label, edit, message) => {
        await editItemTranslation(edit);
        expect(checkBank(directory, ITEM_BANK)).toEqual([expect.stringMatching(message)]);
    });
});
