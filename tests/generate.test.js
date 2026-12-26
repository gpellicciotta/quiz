import { execFile } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadBank } from '../src/banks.js';
import { createRandom, generateQuiz, GenerateError } from '../src/generate.js';
import { parseQuiz } from '../src/questions.js';
import { loadQuiz } from '../src/quizzes.js';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/generate-quiz.js', import.meta.url));
const fixtureBanks = fileURLToPath(new URL('./fixtures/banks/', import.meta.url));
const fixtureItemBanks = fileURLToPath(new URL('./fixtures/item-banks/', import.meta.url));

// A bank as loadBank returns it, with text that the quiz format reads in a special way.
const AWKWARD_BANK = {
    name: 'awkward-bank',
    path: '/banks/awkward-bank',
    mediaDirectory: '/banks/awkward-bank/media',
    title: 'Lastige bank',
    language: 'nl',
    questions: [
        {
            id: 'hash',
            tags: ['text'],
            question: '# Welk bord (zie foto) hoort bij [zone 30]?',
            media: { file: 'signs/Zone30.SVG', alt: 'Bord [1]' },
            options: ['- 30 km/u (zone)', '[50] km/u', 'Geen (van beide)', 'Alle drie [samen] (ja)'],
            correct: 0,
            explanation: 'Zie art. 22 (KB 1975).',
            source: 'https://example.org/wiki/Zone_(verkeer)#art-22',
        },
        {
            id: 'dash',
            tags: ['text'],
            question: '- Een vraag   met\nwitruimte en een streepje',
            options: ['Ja', 'Nee (tenzij [x])'],
            correct: 1,
            explanation: 'Uitleg (met haakjes)',
            source: 'https://example.org/rules#art-(2)',
        },
        {
            id: 'images',
            tags: ['images'],
            question: 'Welk bord past?',
            options: [
                { media: { file: 'answers/left-turn.svg', alt: 'Bord A' } },
                { media: { file: 'answers/right-turn.svg' } },
                'Geen van beide',
            ],
            correct: 0,
            source: 'https://example.org/rules#art-3',
        },
        {
            id: 'photo',
            tags: ['images'],
            question: 'Wat doe je hier?',
            media: { file: 'situations/stop-sign.jpg', alt: 'Situatie' },
            options: ['Stoppen', 'Doorrijden', 'Toeteren'],
            correct: 0,
            source: 'https://example.org/rules#art-4',
        },
    ],
    translations: {
        fr: {
            questions: {
                hash: { question: 'Quel panneau ?', options: ['30', '50', 'Aucun', 'Tous'], explanation: 'Voir art. 22.' },
                dash: { question: 'Une question ?', options: ['Oui', 'Non'], explanation: 'Explication' },
                images: { question: 'Quel panneau convient ?', options: ['Panneau A', 'Panneau B', 'Aucun des deux'] },
                photo: { question: 'Que faites-vous ?', options: ['Arrêter', 'Continuer', 'Klaxonner'] },
            },
            items: {},
            templates: {},
        },
    },
};

// A bank of count plain questions whose correct answer is always the first option.
function plainBank(count, language = 'nl') {
    const questions = Array.from({ length: count }, (_, index) => ({
        id: `q-${index + 1}`,
        tags: index % 2 === 0 ? ['even'] : ['odd'],
        question: `Vraag nummer ${index + 1}?`,
        options: ['Goed', 'Fout een', 'Fout twee', 'Fout drie'],
        correct: 0,
        source: `https://example.org/q/${index + 1}`,
    }));
    return { name: 'plain-bank', path: '/banks/plain-bank', mediaDirectory: '/banks/plain-bank/media', title: 'Plain bank', language, questions, translations: {} };
}

function questionSlides(markdown) {
    return parseQuiz(markdown).slides.filter((slide) => slide.kind === 'question');
}

function normalize(text) {
    return text.replace(/\s+/g, ' ').trim();
}

describe('createRandom', () => {
    it('repeats its numbers for a seed and stays within [0, 1)', () => {
        const first = createRandom(42);
        const second = createRandom(42);
        const numbers = Array.from({ length: 100 }, () => first());
        expect(Array.from({ length: 100 }, () => second())).toEqual(numbers);
        expect(numbers.every((number) => number >= 0 && number < 1)).toBe(true);
        expect(createRandom(43)()).not.toBe(numbers[0]);
    });
});

describe('generateQuiz', () => {
    it('gives the same questions and answer order for a seed, and another draw for another seed', () => {
        const bank = plainBank(30);
        const first = generateQuiz(bank, { seed: 7, length: 10 });
        const again = generateQuiz(bank, { seed: 7, length: 10 });
        const other = generateQuiz(bank, { seed: 8, length: 10 });
        expect(again.markdown).toBe(first.markdown);
        expect(again.questions).toEqual(first.questions);
        expect(first.questions).toHaveLength(10);
        expect(other.questions).not.toEqual(first.questions);
        expect(first.seed).toBe(7);
    });

    it('draws 20 questions by default', () => {
        expect(generateQuiz(plainBank(30), { seed: 1 }).questions).toHaveLength(20);
    });

    it('draws only questions that carry one of the tags', () => {
        const bank = plainBank(12);
        const result = generateQuiz(bank, { seed: 3, tags: ['even'], length: 'all' });
        expect([...result.questions].sort()).toEqual(['q-1', 'q-11', 'q-3', 'q-5', 'q-7', 'q-9']);
        const both = generateQuiz(bank, { seed: 3, tags: ['even', 'odd'], length: 'all' });
        expect(both.questions).toHaveLength(12);
    });

    it('takes every qualifying question with length all, in a seeded order', () => {
        const result = generateQuiz(plainBank(25), { seed: 5, length: 'all' });
        expect(result.questions).toHaveLength(25);
        expect(questionSlides(result.markdown)).toHaveLength(25);
        expect(result.questions).not.toEqual(plainBank(25).questions.map((question) => question.id));
    });

    it('refuses to draw more questions than qualify and states both numbers', () => {
        const draw = () => generateQuiz(plainBank(12), { seed: 1, tags: ['odd'], length: 7 });
        expect(draw).toThrow(GenerateError);
        expect(draw).toThrow(/7 questions.*6 questions/);
        try {
            draw();
        }
        catch (error) {
            expect(error.usage).toBe(true);
        }
    });

    it('refuses a language that the bank does not have', () => {
        expect(() => generateQuiz(AWKWARD_BANK, { seed: 1, length: 'all', language: 'de' })).toThrow(/language "de".*nl, fr/);
    });

    it('writes awkward text that parses back to the same question, answers, explanation, and source', () => {
        const result = generateQuiz(AWKWARD_BANK, { seed: 11, length: 'all' });
        const slides = questionSlides(result.markdown);
        expect(slides).toHaveLength(4);
        slides.forEach((slide, index) => {
            const question = AWKWARD_BANK.questions.find((candidate) => candidate.id === result.questions[index]);
            expect(slide.text).toBe(normalize(question.question));
            const texts = question.options.map((option) => typeof option === 'string' ? option : '').sort();
            expect(slide.answers.map((answer) => answer.text).sort()).toEqual(texts);
            const correct = slide.answers.find((answer) => answer.letter === slide.correct);
            const expected = question.options[question.correct];
            if (typeof expected === 'string') {
                expect(correct.text).toBe(expected);
            }
            else {
                expect(correct.image.alt).toBe(expected.media.alt);
            }
            expect(correct.extra).toBe(question.explanation ?? null);
            expect(slide.source).toBe(question.source.replaceAll('(', '%28').replaceAll(')', '%29'));
            expect(slide.extra).toBeNull();
            expect(slide.points).toBe(1);
        });
    });

    it('gives the media neutral names and lists each copy', () => {
        const result = generateQuiz(AWKWARD_BANK, { seed: 11, length: 'all' });
        const names = result.media.map((entry) => entry.name);
        expect(names.length).toBe(4);
        for (const name of names) {
            expect(name).toMatch(/^q\d{2}(?:-[a-f])?\.(?:svg|jpg)$/);
        }
        expect(result.media.map((entry) => entry.file).sort()).toEqual(['answers/left-turn.svg', 'answers/right-turn.svg', 'signs/Zone30.SVG', 'situations/stop-sign.jpg']);
        for (const word of ['zone30', 'left-turn', 'right-turn', 'stop-sign']) {
            expect(result.markdown.toLowerCase()).not.toContain(word);
        }
        const slides = questionSlides(result.markdown);
        const images = slides.flatMap((slide) => [slide.image, ...slide.answers.map((answer) => answer.image)]).filter(Boolean);
        expect(images.map((image) => image.url.replace('/media/', '')).sort()).toEqual([...names].sort());
        const imageAnswers = slides.find((slide) => slide.answers.some((answer) => answer.image));
        const number = String(slides.indexOf(imageAnswers) + 1).padStart(2, '0');
        for (const answer of imageAnswers.answers.filter((candidate) => candidate.image)) {
            expect(answer.image.url).toMatch(new RegExp(`^/media/q${number}-${answer.letter.toLowerCase()}\\.svg$`));
        }
    });

    it('pads the media numbers to the number of questions', () => {
        const bank = plainBank(120);
        bank.questions[0].media = { file: 'signs/a.svg' };
        const result = generateQuiz(bank, { seed: 2, length: 'all' });
        expect(result.media[0].name).toMatch(/^q\d{3}\.svg$/);
    });

    it('spreads the correct answers over the letters', () => {
        const slides = questionSlides(generateQuiz(plainBank(20), { seed: 9, length: 20 }).markdown);
        const letters = new Set(slides.map((slide) => slide.correct));
        expect(letters.size).toBeGreaterThanOrEqual(3);
        for (const slide of slides) {
            expect(slide.answers.find((answer) => answer.letter === slide.correct).text).toBe('Goed');
        }
    });

    it('writes the front matter, the title, and an info slide that names the bank, the tags, and the seed', () => {
        const result = generateQuiz(AWKWARD_BANK, { seed: 1234, length: 2, tags: ['images', 'text'], points: 3 });
        const quiz = parseQuiz(result.markdown);
        expect(quiz.title).toBe('Lastige bank');
        expect(quiz.language).toBe('nl');
        expect(result.markdown).toMatch(/^---\nlanguage: nl\npoints: 3\n---\n/);
        const info = quiz.slides[0];
        expect(info.kind).toBe('info');
        const text = JSON.stringify(info.blocks);
        expect(text).toContain('awkward-bank');
        expect(text).toContain('images, text');
        expect(text).toContain('1234');
        expect(quiz.slides.filter((slide) => slide.kind === 'question').every((slide) => slide.points === 3)).toBe(true);
        expect(quiz.slides[1].title).toBe('Vraag 1');
    });

    it('writes a translation with the heading word of its language', () => {
        const result = generateQuiz(AWKWARD_BANK, { seed: 1, length: 'all', language: 'fr' });
        const quiz = parseQuiz(result.markdown);
        expect(quiz.language).toBe('fr');
        const slides = questionSlides(result.markdown);
        expect(slides.map((slide) => slide.title)).toEqual(['Question 1', 'Question 2', 'Question 3', 'Question 4']);
        expect(slides.map((slide) => slide.text).sort()).toEqual(['Que faites-vous ?', 'Quel panneau ?', 'Quel panneau convient ?', 'Une question ?']);
        const images = slides.find((slide) => slide.text === 'Quel panneau convient ?');
        expect(images.answers.map((answer) => answer.image?.alt ?? answer.text).sort()).toEqual(['Aucun des deux', 'Panneau A', 'Panneau B']);
    });

    it('uses Domanda for Italian and leaves the language out when it is no interface language', () => {
        const italian = generateQuiz(plainBank(3, 'it'), { seed: 1, length: 'all' });
        expect(questionSlides(italian.markdown)[0].title).toBe('Domanda 1');
        const german = generateQuiz(plainBank(3, 'de'), { seed: 1, length: 'all' });
        expect(parseQuiz(german.markdown).language).toBeNull();
        expect(german.markdown).not.toContain('language:');
        expect(questionSlides(german.markdown)[0].title).toBe('Question 1');
    });

    it('refuses text that the quiz format cannot hold and names the question', () => {
        const bank = plainBank(2);
        bank.questions[1].options[2] = 'Ja (Correct)';
        expect(() => generateQuiz(bank, { seed: 1, length: 'all' })).toThrow(/Question "q-2"/);
    });

    it('refuses a media file with an extension that the quiz format does not show', () => {
        const bank = plainBank(2);
        bank.questions[0].media = { file: 'signs/a.bmp' };
        expect(() => generateQuiz(bank, { seed: 1, length: 'all' })).toThrow(/"q-1".*signs\/a\.bmp/);
    });
});

describe('generateQuiz with items and templates', () => {
    // The fixture bank: seven countries, of which Antarctica has no capital and no flag, and three templates.
    const countries = () => structuredClone(loadBank(fixtureItemBanks, 'sample-countries'));
    const NAMES = { be: 'Belgium', nl: 'Netherlands', fr: 'France', jp: 'Japan', kr: 'South Korea', cn: 'China', aq: 'Antarctica' };
    const CAPITALS = { be: 'Brussels', nl: 'Amsterdam', fr: 'Paris', jp: 'Tokyo', kr: 'Seoul', cn: 'Beijing' };

    // Pairs each question id of a result with its parsed slide and the bank files of its images.
    function drawn(result) {
        const files = Object.fromEntries(result.media.map((entry) => [`/media/${entry.name}`, entry.file]));
        return questionSlides(result.markdown).map((slide, index) => {
            const [template, item] = result.questions[index].split(':');
            const correct = slide.answers.find((answer) => answer.letter === slide.correct);
            return { template, item, slide, correct, image: slide.image && files[slide.image.url], files };
        });
    }

    it('fills the placeholders and asks the text field', () => {
        const questions = drawn(generateQuiz(countries(), { seed: 1, length: 'all' })).filter((question) => question.template === 'name-to-capital');
        expect(questions.map((question) => question.item).sort()).toEqual(['be', 'cn', 'fr', 'jp', 'kr', 'nl']);
        for (const { item, slide, correct } of questions) {
            expect(slide.text).toBe(`What is the capital of ${NAMES[item]}?`);
            expect(slide.answers).toHaveLength(3);
            expect(correct.text).toBe(CAPITALS[item]);
            expect(slide.source).toBe(`https://en.wikipedia.org/wiki/${NAMES[item].replace(' ', '_')}`);
            expect(slide.image).toBeNull();
        }
    });

    it('shows the media field with the neutral alt text of the template', () => {
        const questions = drawn(generateQuiz(countries(), { seed: 1, length: 'all' })).filter((question) => question.template === 'flag-to-name');
        expect(questions).toHaveLength(6);
        for (const { item, slide, correct, image } of questions) {
            expect(slide.text).toBe('Which country has this flag?');
            expect(image).toBe(`flags/${item}.svg`);
            expect(slide.image.alt).toBe('Flag');
            expect(slide.answers).toHaveLength(4);
            expect(correct.text).toBe(NAMES[item]);
        }
    });

    it('gives image answers for a media ask field', () => {
        const questions = drawn(generateQuiz(countries(), { seed: 1, length: 'all' })).filter((question) => question.template === 'name-to-flag');
        expect(questions).toHaveLength(6);
        for (const { item, slide, correct, files } of questions) {
            expect(slide.text).toBe(`Which flag belongs to ${NAMES[item]}?`);
            expect(slide.answers).toHaveLength(3);
            expect(slide.answers.every((answer) => answer.text === '' && answer.image.alt === 'Flag')).toBe(true);
            expect(files[correct.image.url]).toBe(`flags/${item}.svg`);
            const shown = slide.answers.map((answer) => files[answer.image.url]);
            expect(new Set(shown).size).toBe(3);
        }
    });

    it('takes the wrong answers from items with the same distractors value first', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            for (const { template, item, slide } of drawn(generateQuiz(countries(), { seed, length: 'all' }))) {
                const texts = slide.answers.map((answer) => answer.text);
                if (template === 'name-to-capital' && item === 'be') {
                    expect(texts.sort()).toEqual(['Amsterdam', 'Brussels', 'Paris']);
                }
                if (template === 'name-to-capital' && item === 'kr') {
                    expect(texts.sort()).toEqual(['Beijing', 'Seoul', 'Tokyo']);
                }
                if (template === 'flag-to-name' && item === 'jp') {
                    expect(texts).toEqual(expect.arrayContaining(['Japan', 'South Korea', 'China']));
                }
            }
        }
    });

    it('never repeats a wrong answer and never repeats the correct answer', () => {
        const bank = countries();
        bank.items[1].fields.capital = 'Brussels';
        bank.items[4].fields.capital = 'Tokyo';
        for (let seed = 1; seed <= 20; seed++) {
            for (const { template, slide, correct } of drawn(generateQuiz(bank, { seed, templates: ['name-to-capital'], length: 'all' }))) {
                expect(template).toBe('name-to-capital');
                const texts = slide.answers.map((answer) => answer.text);
                expect(new Set(texts).size, `seed ${seed}: ${texts}`).toBe(texts.length);
                expect(texts.filter((text) => text === correct.text)).toHaveLength(1);
            }
        }
    });

    it('skips an item without the asked field and never offers its value', () => {
        const bank = countries();
        delete bank.items[3].fields.capital;
        const result = generateQuiz(bank, { seed: 4, length: 'all' });
        expect(result.questions).toHaveLength(17);
        expect(result.questions).not.toContain('name-to-capital:jp');
        expect(result.questions.filter((id) => id.endsWith(':aq'))).toEqual([]);
        expect(result.markdown).not.toContain('Tokyo');
    });

    it('gives the same quiz for a seed, and another quiz for another seed', () => {
        const first = generateQuiz(countries(), { seed: 21, length: 8 });
        expect(generateQuiz(countries(), { seed: 21, length: 8 }).markdown).toBe(first.markdown);
        expect(generateQuiz(countries(), { seed: 22, length: 8 }).markdown).not.toBe(first.markdown);
    });

    it('asks each item once while the pool has enough items', () => {
        for (let seed = 1; seed <= 10; seed++) {
            const items = generateQuiz(countries(), { seed, length: 6 }).questions.map((id) => id.split(':')[1]);
            expect(new Set(items).size, `seed ${seed}`).toBe(6);
            const longer = generateQuiz(countries(), { seed, length: 7 }).questions.map((id) => id.split(':')[1]);
            expect(new Set(longer).size, `seed ${seed}`).toBe(6);
        }
    });

    it('limits the pairs to the templates and matches the tags of the item and the template', () => {
        const capitals = generateQuiz(countries(), { seed: 2, length: 'all', templates: ['name-to-capital'] });
        expect(capitals.questions).toHaveLength(6);
        expect(capitals.templates).toEqual(['name-to-capital']);
        expect(capitals.questions.every((id) => id.startsWith('name-to-capital:'))).toBe(true);
        const benelux = generateQuiz(countries(), { seed: 2, length: 'all', tags: ['benelux'] });
        expect([...benelux.questions].sort()).toEqual(['flag-to-name:be', 'flag-to-name:nl', 'name-to-capital:be', 'name-to-capital:nl', 'name-to-flag:be', 'name-to-flag:nl']);
        const flags = generateQuiz(countries(), { seed: 2, length: 'all', tags: ['flag'] });
        expect(flags.questions).toHaveLength(12);
        const both = generateQuiz(countries(), { seed: 2, length: 'all', tags: ['asia'], templates: ['flag-to-name'] });
        expect([...both.questions].sort()).toEqual(['flag-to-name:cn', 'flag-to-name:jp', 'flag-to-name:kr']);
    });

    it('names the templates on the info slide', () => {
        const result = generateQuiz(countries(), { seed: 2, length: 2, templates: ['name-to-capital', 'flag-to-name'] });
        expect(JSON.stringify(parseQuiz(result.markdown).slides[0].blocks)).toContain('name-to-capital, flag-to-name');
        expect(generateQuiz(countries(), { seed: 2, length: 2 }).markdown).not.toContain('Templates');
    });

    it('refuses an unknown template and too few pairs, and names the templates', () => {
        const unknown = () => generateQuiz(countries(), { seed: 1, templates: ['anthem'] });
        expect(unknown).toThrow(/no template "anthem".*flag-to-name, name-to-capital, name-to-flag/);
        expect(() => generateQuiz(plainBank(3), { seed: 1, templates: ['anthem'] })).toThrow(/no template "anthem"; it has no templates/);
        const few = () => generateQuiz(countries(), { seed: 1, length: 7, templates: ['name-to-capital'] });
        expect(few).toThrow(/7 questions.*only 6 questions from the templates name-to-capital/);
        for (const draw of [unknown, few]) {
            try {
                draw();
            }
            catch (error) {
                expect(error.usage).toBe(true);
            }
        }
    });

    it('draws a translation and skips the items that it leaves out', () => {
        const result = generateQuiz(countries(), { seed: 3, length: 'all', language: 'nl' });
        expect(result.questions).toHaveLength(15);
        expect(result.questions.filter((id) => id.endsWith(':cn'))).toEqual([]);
        expect(result.markdown).not.toMatch(/China|Beijing|Brussels/);
        for (const { template, item, slide, correct } of drawn(result)) {
            if (template === 'name-to-capital' && item === 'be') {
                expect(slide.text).toBe('Wat is de hoofdstad van België?');
                expect(correct.text).toBe('Brussel');
            }
            if (template === 'flag-to-name') {
                expect(slide.image.alt).toBe('Vlag');
            }
        }
    });

    it('draws written questions and pairs from a bank that holds both', () => {
        const bank = countries();
        bank.questions = plainBank(2, 'en').questions;
        const result = generateQuiz(bank, { seed: 6, length: 'all' });
        expect(result.questions).toHaveLength(20);
        expect(result.questions).toEqual(expect.arrayContaining(['q-1', 'q-2', 'name-to-flag:kr']));
    });
});

describe('generate-quiz.js', () => {
    let directory;
    let data;
    let quizzes;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-generate-'));
        data = path.join(directory, 'data');
        quizzes = path.join(directory, 'quizzes');
        await cp(fixtureBanks, data, { recursive: true });
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    async function generate(...args) {
        try {
            const { stdout, stderr } = await run(process.execPath, [script, ...args, '--data', data, '--quizzes', quizzes]);
            return { code: 0, stdout, stderr };
        }
        catch (error) {
            return { code: error.code, stdout: error.stdout, stderr: error.stderr };
        }
    }

    it('writes the quiz file and its media, which loadQuiz accepts', async () => {
        const result = await generate('sample-bank', '--length', 'all', '--seed', '5');
        expect(result.stderr).toBe('');
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('seed 5');
        expect(result.stdout).toContain('sample-bank.md');
        const loaded = loadQuiz(quizzes, 'sample-bank');
        expect(loaded.quiz.title).toBe('Sample bank');
        expect(loaded.quiz.slides.filter((slide) => slide.kind === 'question')).toHaveLength(3);
        const files = (await readdir(path.join(quizzes, 'sample-bank'))).sort();
        expect(files).toHaveLength(3);
        for (const file of files) {
            expect(file).toMatch(/^q\d{2}(?:-[a-f])?\.svg$/);
        }
        const again = await generate('sample-bank', '--length', 'all', '--seed', '5', '--name', 'copy');
        expect(again.code).toBe(0);
        const first = await readFile(path.join(quizzes, 'sample-bank.md'), 'utf8');
        expect(await readFile(path.join(quizzes, 'copy.md'), 'utf8')).toBe(first);
    });

    it('draws from the templates that --templates names and writes a quiz that loadQuiz accepts', async () => {
        await cp(fixtureItemBanks, data, { recursive: true });
        const result = await generate('sample-countries', '--templates', 'flag-to-name,name-to-flag', '--length', 'all', '--seed', '3', '--format', 'json');
        expect(result.stderr).toBe('');
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report).toMatchObject({ bank: 'sample-countries', templates: ['flag-to-name', 'name-to-flag'], seed: 3, language: 'en' });
        expect(report.questions).toHaveLength(12);
        expect(report.questions.every((id) => /^(?:flag-to-name|name-to-flag):[a-z]{2}$/.test(id))).toBe(true);
        const loaded = loadQuiz(quizzes, 'sample-countries');
        expect(loaded.quiz.slides.filter((slide) => slide.kind === 'question')).toHaveLength(12);
        expect(await readdir(path.join(quizzes, 'sample-countries'))).toHaveLength(6 + 6 * 3);
        const text = await generate('sample-countries', '--templates', 'name-to-capital', '--length', '2', '--seed', '3', '--name', 'capitals', '--dry-run');
        expect(text.stdout).toContain('templates name-to-capital');
        const unknown = await generate('sample-countries', '--templates', 'anthem');
        expect(unknown.code).toBe(2);
        expect(unknown.stderr).toContain('no template "anthem"');
    });

    it('refuses an existing quiz without --force and replaces it with --force', async () => {
        expect((await generate('sample-bank', '--length', '2', '--seed', '1')).code).toBe(0);
        const refused = await generate('sample-bank', '--length', '3', '--seed', '2');
        expect(refused.code).toBe(1);
        expect(refused.stderr).toContain('--force');
        expect(questionSlides(await readFile(path.join(quizzes, 'sample-bank.md'), 'utf8'))).toHaveLength(2);
        const forced = await generate('sample-bank', '--length', '3', '--seed', '2', '--force');
        expect(forced.code).toBe(0);
        expect(questionSlides(await readFile(path.join(quizzes, 'sample-bank.md'), 'utf8'))).toHaveLength(3);
        loadQuiz(quizzes, 'sample-bank');
    });

    it('reports the draw with --dry-run and writes nothing', async () => {
        const result = await generate('sample-bank', '--length', 'all', '--seed', '4', '--dry-run');
        expect(result.code).toBe(0);
        for (const id of ['rec-a1a', 'pick-sign', 'speed-1']) {
            expect(result.stdout).toContain(id);
        }
        expect(result.stdout).toContain('seed 4');
        expect(result.stdout).toMatch(/Nothing was written/);
        expect(existsSync(quizzes)).toBe(false);
    });

    it('prints one JSON document with --format json', async () => {
        const result = await generate('sample-bank', '--length', '2', '--seed', '6', '--tags', 'recognize', '--format', 'json', '--dry-run');
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report).toMatchObject({ bank: 'sample-bank', quiz: 'sample-bank', seed: 6, tags: ['recognize'], language: 'nl', dryRun: true });
        expect([...report.questions].sort()).toEqual(['pick-sign', 'rec-a1a']);
        expect(report.files[0]).toMatch(/sample-bank\.md$/);
    });

    it('prints the seed it picked when none is given', async () => {
        const result = await generate('sample-bank', '--length', '1', '--dry-run');
        expect(result.code).toBe(0);
        expect(result.stdout).toMatch(/seed \d+/);
    });

    it('exits 2 for an unknown bank and lists the banks', async () => {
        const result = await generate('no-such-bank');
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('Available banks: sample-bank');
    });

    it('exits 2 for invalid options', async () => {
        for (const args of [
            ['--length', '3'],
            ['sample-bank', '--length', 'zero'],
            ['sample-bank', '--length', '0'],
            ['sample-bank', '--seed', '-1'],
            ['sample-bank', '--points', '101'],
            ['sample-bank', '--name', 'Not Kebab'],
            ['sample-bank', '--format', 'xml'],
            ['sample-bank', '--language', 'de'],
            ['sample-bank', '--unknown'],
        ]) {
            const result = await generate(...args);
            expect(result.code, args.join(' ')).toBe(2);
            expect(result.stderr, args.join(' ')).toMatch(/^Error: /);
        }
        expect(existsSync(quizzes)).toBe(false);
    });

    it('exits 2 when fewer questions qualify than asked and states both numbers', async () => {
        const result = await generate('sample-bank', '--tags', 'danger', '--length', '2');
        expect(result.code).toBe(2);
        expect(result.stderr).toMatch(/2 questions.*1 question/);
    });
});
