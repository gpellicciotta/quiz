// Draws a quiz from a question bank and writes it as quiz markdown, as docs/specs/quiz-format.md describes.
// The functions are pure: the caller loads the bank, writes the markdown, and copies the listed media files.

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
    en: { bank: 'Question bank', tags: 'Tags', allTags: 'all', seed: 'Seed' },
    nl: { bank: 'Vragenbank', tags: 'Tags', allTags: 'alle', seed: 'Seed' },
    fr: { bank: 'Banque de questions', tags: 'Tags', allTags: 'tous', seed: 'Graine' },
    it: { bank: 'Banca di domande', tags: 'Tag', allTags: 'tutti', seed: 'Seme' },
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

function checkOptions(bank, { tags, length, language, seed, points }) {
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
    const languages = [bank.language, ...Object.keys(bank.translations)];
    if (!languages.includes(language)) {
        throw new GenerateError(`The bank "${bank.name}" has no language "${language}"; use one of ${languages.join(', ')}.`, { usage: true });
    }
}

function draw(bank, { tags, length }, random) {
    const qualifying = tags.length === 0 ? bank.questions : bank.questions.filter((question) => question.tags.some((tag) => tags.includes(tag)));
    const count = length === 'all' ? qualifying.length : length;
    if (qualifying.length < count || qualifying.length === 0) {
        const asked = length === 'all' ? 'at least 1 question' : plural(count, 'question');
        const verb = qualifying.length === 1 ? 'is' : 'are';
        const where = tags.length === 0 ? `in the bank "${bank.name}"` : `with any of the tags ${tags.join(', ')}`;
        throw new GenerateError(`The quiz needs ${asked}, but there ${verb} only ${plural(qualifying.length, 'question')} ${where}.`, { usage: true });
    }
    return shuffle(qualifying, random).slice(0, count);
}

// Returns the texts of a question in the language, with the alt text of each image answer.
function localize(bank, question, language) {
    const translated = language === bank.language ? null : bank.translations[language][question.id];
    const texts = translated ?? { question: question.question, explanation: question.explanation };
    return {
        question: texts.question,
        explanation: texts.explanation,
        options: question.options.map((option, index) => {
            if (typeof option === 'string') {
                return { text: translated ? translated.options[index] : option };
            }
            return { media: option.media, alt: translated ? translated.options[index] : option.media.alt };
        }),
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

// Writes one question as markdown and returns the lines, the media copies, and the slide that the lines must parse to.
function writeQuestion(bank, question, { number, width, language, random }) {
    const texts = localize(bank, question, language);
    const prefix = `q${String(number).padStart(width, '0')}`;
    const media = [];
    const lines = [`# ${QUESTION_WORDS[language] ?? DEFAULT_QUESTION_WORD} ${number}`, '', questionLine(oneLine(texts.question)), ''];
    let image = null;
    if (question.media) {
        const name = mediaName(question, question.media.file, prefix);
        media.push({ file: question.media.file, name });
        image = { url: MEDIA_PREFIX + name, alt: altText(question.media.alt) };
        lines.push(`![${image.alt}](${name})`, '');
    }
    const order = shuffle(texts.options.map((option, index) => ({ ...option, index })), random);
    const source = encodeSource(question.source);
    const extra = texts.explanation === undefined ? null : oneLine(texts.explanation);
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
    return { lines, media, expected: { text: oneLine(texts.question), image, answers, correct, source } };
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

function infoLines(bank, { tags, seed, language }) {
    const labels = INFO_LABELS[language] ?? INFO_LABELS.en;
    return [
        `# ${oneLine(bank.title)}`,
        '',
        `- ${labels.bank}: ${bank.name}`,
        `- ${labels.tags}: ${tags.length === 0 ? labels.allTags : tags.join(', ')}`,
        `- ${labels.seed}: ${seed}`,
    ];
}

/**
 * Draws questions from a bank at random and writes them as a quiz file.
 * Every question is parsed back, so the file holds the bank text unchanged, apart from whitespace and encoded parentheses in sources.
 * @param {{ name: string, title: string, language: string, questions: object[], translations: Record<string, Record<string, object>> }} bank a bank from loadBank
 * @param {{ seed: number, tags?: string[], length?: number | 'all', language?: string, points?: number }} options
 * @returns {{ markdown: string, media: { file: string, name: string }[], questions: string[], seed: number, tags: string[], language: string, title: string }}
 *   media lists each file below the media folder of the bank with its neutral name in the media folder of the quiz
 * @throws {GenerateError} when the options do not fit the bank, with usage set, or when a question cannot be written
 */
export function generateQuiz(bank, { seed, tags = [], length = DEFAULT_LENGTH, language = bank.language, points = DEFAULT_POINTS }) {
    checkOptions(bank, { tags, length, language, seed, points });
    const random = createRandom(seed);
    const questions = draw(bank, { tags, length }, random);
    const width = Math.max(2, String(questions.length).length);
    const lines = ['---'];
    if (LANGUAGES.includes(language)) {
        lines.push(`language: ${language}`);
    }
    lines.push(`points: ${points}`, '---', '', ...infoLines(bank, { tags, seed, language }));
    const media = [];
    questions.forEach((question, index) => {
        const written = writeQuestion(bank, question, { number: index + 1, width, language, random });
        checkRoundTrip(question, written.lines, written.expected);
        lines.push('', ...written.lines);
        media.push(...written.media);
    });
    const markdown = `${lines.join('\n')}\n`;
    try {
        const quiz = parseQuiz(markdown);
        if (quiz.slides.length !== questions.length + 1 || quiz.slides[0].kind !== 'info') {
            throw new QuizFormatError('the title of the bank starts a question slide');
        }
    }
    catch (error) {
        if (error instanceof QuizFormatError) {
            throw new GenerateError(`The quiz drawn from bank "${bank.name}" does not parse: ${error.message}`);
        }
        throw error;
    }
    return { markdown, media, questions: questions.map((question) => question.id), seed, tags, language, title: oneLine(bank.title) };
}
