// Draws a quiz from a question bank and writes it as quiz markdown, as docs/specs/quiz-format.md describes.
// The functions are pure: the caller loads the bank, writes the markdown, and copies the listed media files.
// The pool of a bank holds its written questions and every pair of an item and a template that fits it.

import { fillPlaceholders, pairTags, templateItems } from './banks.js';
import { LANGUAGES } from './languages.js';
import { MEDIA_NAME_RE, parseQuiz, QuizFormatError } from './questions.js';

export const DEFAULT_LENGTH = 20;
export const MAX_SEED = 2 ** 32 - 1;
const DEFAULT_POINTS = 1;
const MAX_POINTS = 100;
const LETTERS = 'ABCDEF';
const MEDIA_PREFIX = '/media/';

// The question heading starts with a word that the parser recognizes; other languages use "Question".
const QUESTION_WORDS = { nl: 'Vraag', it: 'Domanda' };
const DEFAULT_QUESTION_WORD = 'Question';

// The labels of the first info slide, which only the presenter screen shows.
const INFO_LABELS = {
    en: { bank: 'Question bank', templates: 'Templates', tags: 'Tags', allTags: 'all', seed: 'Seed' },
    nl: { bank: 'Vragenbank', templates: 'Sjablonen', tags: 'Tags', allTags: 'alle', seed: 'Seed' },
    fr: { bank: 'Banque de questions', templates: 'Modèles', tags: 'Tags', allTags: 'tous', seed: 'Graine' },
    it: { bank: 'Banca di domande', templates: 'Modelli', tags: 'Tag', allTags: 'tutti', seed: 'Seme' },
};

export class GenerateError extends Error {
    /**
     * @param {string} message
     * @param {{ usage?: boolean }} [options] usage marks an error in the options rather than in the bank
     */
    constructor(message, { usage = false } = {}) {
        super(message);
        this.name = 'GenerateError';
        this.usage = usage;
    }
}

/**
 * Creates a seeded random generator (mulberry32), so that a seed repeats a draw.
 * @param {number} seed a whole number from 0 to MAX_SEED
 * @returns {() => number} a function that returns numbers in [0, 1)
 */
export function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffle(items, random) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
}

function plural(count, word) {
    return `${count} ${count === 1 ? word : `${word}s`}`;
}

// The quiz format reads each answer, and the question text, from one line.
function oneLine(text) {
    return text.replace(/\s+/g, ' ').trim();
}

// The correct marker ends at the first ")", so a source keeps its parentheses percent-encoded.
function encodeSource(url) {
    return url.replaceAll('(', '%28').replaceAll(')', '%29');
}

// The alt text of an image ends at the first "]".
function altText(text) {
    return oneLine(text ?? '').replaceAll('[', '(').replaceAll(']', ')');
}

// A line that starts with "#" and a space would start a slide; the parser trims the leading space again.
function questionLine(text) {
    return text.startsWith('#') ? ` ${text}` : text;
}

function checkOptions(bank, { tags, templates, length, language, seed, points }) {
    if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
        throw new GenerateError(`The seed "${seed}" must be a whole number from 0 to ${MAX_SEED}.`, { usage: true });
    }
    if (length !== 'all' && (!Number.isInteger(length) || length < 1)) {
        throw new GenerateError(`The length "${length}" must be a whole number of at least 1, or "all".`, { usage: true });
    }
    if (!Number.isInteger(points) || points < 1 || points > MAX_POINTS) {
        throw new GenerateError(`The points "${points}" must be a whole number from 1 to ${MAX_POINTS}.`, { usage: true });
    }
    if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string' && tag !== '')) {
        throw new GenerateError('The tags must be a list of tag names.', { usage: true });
    }
    if (!Array.isArray(templates) || !templates.every((id) => typeof id === 'string' && id !== '')) {
        throw new GenerateError('The templates must be a list of template ids.', { usage: true });
    }
    const known = (bank.templates ?? []).map((template) => template.id);
    const unknown = templates.find((id) => !known.includes(id));
    if (unknown !== undefined) {
        const choice = known.length === 0 ? 'it has no templates' : `use one of ${known.join(', ')}`;
        throw new GenerateError(`The bank "${bank.name}" has no template "${unknown}"; ${choice}.`, { usage: true });
    }
    const languages = [bank.language, ...Object.keys(bank.translations)];
    if (!languages.includes(language)) {
        throw new GenerateError(`The bank "${bank.name}" has no language "${language}"; use one of ${languages.join(', ')}.`, { usage: true });
    }
}

// Returns the value of an item field in the language: a translated text, or the media object of the bank.
function fieldValue(item, field, translation) {
    const value = item.fields[field];
    return typeof value === 'string' && translation ? translation.items[item.id][field] : value;
}

// Two answers are the same when they have the same text, or show the same file.
function valueKey(value) {
    return typeof value === 'string' ? value : value.file;
}

// Lists the pool in the language: each written question, and each pair of an item and a template that has enough wrong answers.
// An item that a translation leaves out is no part of the pool in that language, not even as a wrong answer.
function buildPool(bank, language) {
    const translation = language === bank.language ? null : bank.translations[language];
    const pool = (bank.questions ?? []).map((question) => ({ id: question.id, tags: question.tags, question }));
    const items = (bank.items ?? []).filter((item) => translation === null || Object.hasOwn(translation.items, item.id));
    for (const template of bank.templates ?? []) {
        const texts = translation ? translation.templates[template.id] : template;
        const answers = items.filter((item) => Object.hasOwn(item.fields, template.ask));
        const values = new Set(answers.map((item) => valueKey(fieldValue(item, template.ask, translation))));
        for (const item of templateItems(template, items, texts.question)) {
            const others = values.size - (values.has(valueKey(fieldValue(item, template.ask, translation))) ? 1 : 0);
            if (others >= template.options - 1) {
                pool.push({ id: `${template.id}:${item.id}`, tags: pairTags(item, template), item, template, texts, answers });
            }
        }
    }
    return { pool, translation };
}

function describeSelection({ tags, templates }, bank) {
    const parts = [];
    if (templates.length > 0) {
        parts.push(`from the templates ${templates.join(', ')}`);
    }
    if (tags.length > 0) {
        parts.push(`with any of the tags ${tags.join(', ')}`);
    }
    return parts.length === 0 ? `in the bank "${bank.name}"` : parts.join(' ');
}

// Draws the questions; an item is asked once, unless the qualifying pool has too few items for the length.
function draw(bank, pool, { tags, templates, length }, random) {
    let qualifying = templates.length === 0 ? pool : pool.filter((entry) => entry.template && templates.includes(entry.template.id));
    if (tags.length > 0) {
        qualifying = qualifying.filter((entry) => entry.tags.some((tag) => tags.includes(tag)));
    }
    const count = length === 'all' ? qualifying.length : length;
    if (qualifying.length < count || qualifying.length === 0) {
        const asked = length === 'all' ? 'at least 1 question' : plural(count, 'question');
        const verb = qualifying.length === 1 ? 'is' : 'are';
        const where = describeSelection({ tags, templates }, bank);
        throw new GenerateError(`The quiz needs ${asked}, but there ${verb} only ${plural(qualifying.length, 'question')} ${where}.`, { usage: true });
    }
    const chosen = [];
    const repeats = [];
    const asked = new Set();
    for (const entry of shuffle(qualifying, random)) {
        if (chosen.length === count) {
            break;
        }
        if (entry.item && asked.has(entry.item.id)) {
            repeats.push(entry);
            continue;
        }
        if (entry.item) {
            asked.add(entry.item.id);
        }
        chosen.push(entry);
    }
    return [...chosen, ...repeats].slice(0, count);
}

// Returns a written question in the language, ready to write: its texts, its image, its options, and its correct index.
function resolveQuestion(question, translation) {
    const translated = translation ? translation.questions[question.id] : null;
    const texts = translated ?? { question: question.question, explanation: question.explanation };
    return {
        id: question.id,
        text: texts.question,
        explanation: texts.explanation,
        media: question.media ? { file: question.media.file, alt: question.media.alt } : null,
        options: question.options.map((option, index) => {
            if (typeof option === 'string') {
                return { text: translated ? translated.options[index] : option };
            }
            return { media: option.media, alt: translated ? translated.options[index] : option.media.alt };
        }),
        correct: question.correct,
        source: question.source,
    };
}

// Returns the question that a template asks about an item, with wrong answers from other items.
// Wrong answers come first from items with the same "distractors" value; no two answers have the same value.
function resolvePair({ id, item, template, texts, answers }, translation, random) {
    const value = (candidate, field) => fieldValue(candidate, field, translation);
    const correct = value(item, template.ask);
    const group = template.distractors === undefined ? undefined : item.fields[template.distractors];
    const others = answers.filter((candidate) => candidate !== item);
    const same = others.filter((candidate) => group !== undefined && candidate.fields[template.distractors] === group);
    const rest = others.filter((candidate) => !same.includes(candidate));
    const seen = new Set([valueKey(correct)]);
    const wrong = [];
    for (const candidate of [...shuffle(same, random), ...shuffle(rest, random)]) {
        if (wrong.length === template.options - 1) {
            break;
        }
        const answer = value(candidate, template.ask);
        if (!seen.has(valueKey(answer))) {
            seen.add(valueKey(answer));
            wrong.push(answer);
        }
    }
    // The alt text of the template names no item, so no image gives the answer away.
    const alt = texts.alt;
    return {
        id,
        text: fillPlaceholders(texts.question, (field) => value(item, field)),
        explanation: undefined,
        media: template.show === undefined ? null : { file: item.fields[template.show].file, alt },
        options: [correct, ...wrong].map((answer) => typeof answer === 'string' ? { text: answer } : { media: answer, alt }),
        correct: 0,
        source: item.source,
    };
}

function mediaName(question, file, name) {
    const extension = file.includes('.') ? file.slice(file.lastIndexOf('.') + 1).toLowerCase() : '';
    const neutral = `${name}.${extension}`;
    if (!MEDIA_NAME_RE.test(neutral)) {
        throw new GenerateError(`Question "${question.id}" shows the media file "${file}", which the quiz format cannot show; it needs an svg, png, jpg, jpeg, webp, or gif file.`);
    }
    return neutral;
}

// Writes one resolved question as markdown and returns the lines, the media copies, and the slide that the lines must parse to.
function writeQuestion(question, { number, width, language, random }) {
    const prefix = `q${String(number).padStart(width, '0')}`;
    const media = [];
    const lines = [`# ${QUESTION_WORDS[language] ?? DEFAULT_QUESTION_WORD} ${number}`, '', questionLine(oneLine(question.text)), ''];
    let image = null;
    if (question.media) {
        const name = mediaName(question, question.media.file, prefix);
        media.push({ file: question.media.file, name });
        image = { url: MEDIA_PREFIX + name, alt: altText(question.media.alt) };
        lines.push(`![${image.alt}](${name})`, '');
    }
    const order = shuffle(question.options.map((option, index) => ({ ...option, index })), random);
    const source = encodeSource(question.source);
    const extra = question.explanation === undefined ? null : oneLine(question.explanation);
    const answers = order.map((option, position) => {
        const letter = LETTERS[position];
        const answer = { letter, text: '', extra: null, image: null };
        let content;
        if (option.media) {
            const name = mediaName(question, option.media.file, `${prefix}-${letter.toLowerCase()}`);
            media.push({ file: option.media.file, name });
            answer.image = { url: MEDIA_PREFIX + name, alt: altText(option.alt) };
            content = `![${answer.image.alt}](${name})`;
        }
        else {
            answer.text = oneLine(option.text);
            content = answer.text;
        }
        if (option.index === question.correct) {
            content += ` (Correct: ${source})`;
            if (extra !== null) {
                content += ` (Extra: ${extra})`;
                answer.extra = extra;
            }
        }
        lines.push(`${letter}. ${content}`);
        return answer;
    });
    const correct = answers[order.findIndex((option) => option.index === question.correct)].letter;
    return { lines, media, expected: { text: oneLine(question.text), image, answers, correct, source } };
}

function sameImage(actual, expected) {
    return (actual ?? null) === null ? expected === null : expected !== null && actual.url === expected.url && actual.alt === expected.alt;
}

// Names the first part of a parsed slide that differs from what the generator wrote, or returns null.
function difference(slide, expected) {
    if (slide.text !== expected.text || slide.extra !== null) {
        return 'question text';
    }
    if (!sameImage(slide.image, expected.image)) {
        return 'image';
    }
    if (slide.answers.length !== expected.answers.length) {
        return 'number of answers';
    }
    for (const [index, answer] of slide.answers.entries()) {
        const wanted = expected.answers[index];
        if (answer.text !== wanted.text || !sameImage(answer.image, wanted.image)) {
            return `answer ${wanted.letter}`;
        }
        if (answer.extra !== wanted.extra) {
            return `explanation at answer ${wanted.letter}`;
        }
    }
    if (slide.correct !== expected.correct) {
        return 'correct answer';
    }
    if (slide.source !== expected.source) {
        return 'source';
    }
    return null;
}

// Parses the lines of one question back and fails when the bank text does not survive the quiz format.
function checkRoundTrip(question, lines, expected) {
    let slide;
    try {
        slide = parseQuiz(['# Check', '', ...lines].join('\n')).slides[1];
    }
    catch (error) {
        if (error instanceof QuizFormatError) {
            throw new GenerateError(`Question "${question.id}" cannot be written in the quiz format: ${error.message}`);
        }
        throw error;
    }
    const changed = slide?.kind === 'question' ? difference(slide, expected) : 'question heading';
    if (changed) {
        throw new GenerateError(`Question "${question.id}" does not read back as written: its ${changed} changes in the quiz format.`);
    }
}

function infoLines(bank, { tags, templates, seed, language }) {
    const labels = INFO_LABELS[language] ?? INFO_LABELS.en;
    const lines = [`# ${oneLine(bank.title)}`, '', `- ${labels.bank}: ${bank.name}`];
    if (templates.length > 0) {
        lines.push(`- ${labels.templates}: ${templates.join(', ')}`);
    }
    lines.push(`- ${labels.tags}: ${tags.length === 0 ? labels.allTags : tags.join(', ')}`, `- ${labels.seed}: ${seed}`);
    return lines;
}

/**
 * Draws questions from the pool of a bank at random and writes them as a quiz file.
 * Every question is parsed back, so the file holds the bank text unchanged, apart from whitespace and encoded parentheses in sources.
 * @param {{ name: string, title: string, language: string, questions: object[], items?: object[], templates?: object[], translations: Record<string, { questions: object, items: object, templates: object }> }} bank a bank from loadBank
 * @param {{ seed: number, tags?: string[], templates?: string[], length?: number | 'all', language?: string, points?: number }} options
 *   tags match a written question or the item or template of a pair; templates limits the pool to the pairs of those templates
 * @returns {{ markdown: string, media: { file: string, name: string }[], questions: string[], seed: number, tags: string[], templates: string[], language: string, title: string }}
 *   media lists each file below the media folder of the bank with its neutral name in the media folder of the quiz;
 *   questions holds the id of each written question and "{{template}}:{{item}}" for each pair
 * @throws {GenerateError} when the options do not fit the bank, with usage set, or when a question cannot be written
 */
export function generateQuiz(bank, { seed, tags = [], templates = [], length = DEFAULT_LENGTH, language = bank.language, points = DEFAULT_POINTS }) {
    checkOptions(bank, { tags, templates, length, language, seed, points });
    const random = createRandom(seed);
    const { pool, translation } = buildPool(bank, language);
    const entries = draw(bank, pool, { tags, templates, length }, random);
    const width = Math.max(2, String(entries.length).length);
    const lines = ['---'];
    if (LANGUAGES.includes(language)) {
        lines.push(`language: ${language}`);
    }
    lines.push(`points: ${points}`, '---', '', ...infoLines(bank, { tags, templates, seed, language }));
    const media = [];
    entries.forEach((entry, index) => {
        const question = entry.question ? resolveQuestion(entry.question, translation) : resolvePair(entry, translation, random);
        const written = writeQuestion(question, { number: index + 1, width, language, random });
        checkRoundTrip(question, written.lines, written.expected);
        lines.push('', ...written.lines);
        media.push(...written.media);
    });
    const markdown = `${lines.join('\n')}\n`;
    try {
        const quiz = parseQuiz(markdown);
        if (quiz.slides.length !== entries.length + 1 || quiz.slides[0].kind !== 'info') {
            throw new QuizFormatError('the title of the bank starts a question slide');
        }
    }
    catch (error) {
        if (error instanceof QuizFormatError) {
            throw new GenerateError(`The quiz drawn from bank "${bank.name}" does not parse: ${error.message}`);
        }
        throw error;
    }
    return { markdown, media, questions: entries.map((entry) => entry.id), seed, tags, templates, language, title: oneLine(bank.title) };
}
