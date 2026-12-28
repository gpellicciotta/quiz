// Parses the quiz markdown file into an ordered list of slides.

import { LANGUAGES } from './languages.js';
import { isTheme, THEME_NAMES } from './web/assets/themes.js';

const HEADING_RE = /^#{1,6}\s+(.*?)\s*$/;
const ANSWER_RE = /^\s*([A-F])\.\s+(.+?)\s*$/;
// After the first answer, any capital letter starts an answer line, so a seventh answer "G." is caught, not dropped.
const LATER_ANSWER_RE = /^\s*([A-Z])\.\s+(.+?)\s*$/;
const BULLET_RE = /^\s*[-*]\s+(.+?)\s*$/;
const IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/;
const IMAGES_RE = new RegExp(IMAGE_RE.source, 'g');
const LINK_RE = /\[([^\]]+)\]\([^)]+\)/g;
const EXTRA_RE = /\s*\(Extra:\s*(.+)\)\s*$/;
const CORRECT_RE = /\s*\(Correct(?::\s*([^)]*))?\)/;
// A question heading starts with the word for "question" in one of the interface languages.
const QUESTION_TITLE_RE = /^(Vraag|Question|Domanda)\b/i;
const FRONT_MATTER_FENCE = '---';
const FRONT_MATTER_ENTRY_RE = /^\s*([A-Za-z][\w-]*)\s*:\s*(.*)$/;
const FRONT_MATTER_KEYS = ['language', 'theme', 'points', 'time-limit'];
const POINTS_RE = /\s*\(Points:\s*([^)]*)\)\s*$/i;
const MAX_POINTS = 100;
/** The bounds of the time limit per question, in seconds. */
export const MIN_TIME_LIMIT = 5;
export const MAX_TIME_LIMIT = 600;
const REMOTE_IMAGE_RE = /^https?:\/\//i;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

/** A media file name: lowercase letters, digits, dots, dashes and underscores, with an image extension. */
export const MEDIA_NAME_RE = /^[a-z0-9][a-z0-9._-]*\.(?:svg|png|jpg|jpeg|webp|gif)$/;
/** The address at which the server serves the media folder of a quiz. */
export const MEDIA_URL_PREFIX = '/media/';

const ANSWER_LETTERS = 'ABCDEF';
const MIN_ANSWERS = 2;
const DEFAULT_POINTS = 1;

export class QuizFormatError extends Error {
    constructor(message) {
        super(message);
        this.name = 'QuizFormatError';
    }
}

function plainText(text) {
    return text.replace(LINK_RE, '$1').trim();
}

// Keeps an http or https address; any other reference names a file in the media folder of the quiz.
// The owner names where the image appears, such as 'Question "Vraag 1"' or 'Question "Vraag 1" answer B'.
function imageUrl(reference, owner) {
    if (REMOTE_IMAGE_RE.test(reference)) {
        return reference;
    }
    let problem = null;
    if (/[/\\]/.test(reference)) {
        problem = 'names a folder; put the file directly in the media folder and give its file name only';
    }
    else if (SCHEME_RE.test(reference)) {
        problem = 'uses a scheme other than http or https';
    }
    else if (!MEDIA_NAME_RE.test(reference)) {
        problem = 'is not a valid file name; use lowercase letters, digits, dots, dashes and underscores, and an svg, png, jpg, jpeg, webp, or gif extension';
    }
    if (problem) {
        throw new QuizFormatError(`${owner} has an image reference "${reference}" that ${problem}.`);
    }
    return MEDIA_URL_PREFIX + reference;
}

// Splits "text (Extra: note)" into the text and the note.
function splitExtra(text) {
    const match = text.match(EXTRA_RE);
    if (!match) {
        return { text, extra: null };
    }
    return { text: text.slice(0, match.index), extra: match[1].trim() };
}

function splitSections(markdown) {
    const sections = [];
    let current = null;
    for (const line of markdown.split(/\r?\n/)) {
        const heading = line.match(HEADING_RE);
        if (heading) {
            current = { title: heading[1], lines: [] };
            sections.push(current);
        }
        else if (current) {
            current.lines.push(line);
        }
    }
    return sections;
}

function parseInfoSlide(section) {
    const blocks = [];
    let paragraph = [];
    let list = null;

    const flushParagraph = () => {
        if (paragraph.length > 0) {
            blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
            paragraph = [];
        }
    };

    for (const line of section.lines) {
        const bullet = line.match(BULLET_RE);
        if (bullet) {
            flushParagraph();
            if (!list) {
                list = { type: 'list', items: [] };
                blocks.push(list);
            }
            list.items.push(plainText(bullet[1]));
        }
        else if (line.trim() === '') {
            flushParagraph();
            list = null;
        }
        else {
            list = null;
            paragraph.push(plainText(line));
        }
    }
    flushParagraph();
    return { kind: 'info', title: section.title, blocks };
}

// An answer holds text, one image, or both; text answers get no image key.
function parseAnswer(line, title) {
    const match = line.match(LATER_ANSWER_RE);
    const letter = match[1];
    const withExtra = splitExtra(match[2]);
    const correct = withExtra.text.match(CORRECT_RE);
    const content = withExtra.text.replace(CORRECT_RE, '');
    const images = [...content.matchAll(IMAGES_RE)];
    if (images.length > 1) {
        throw new QuizFormatError(`Question "${title}" answer ${letter} has ${images.length} images; an answer can show one image.`);
    }
    const text = plainText(content.replace(IMAGE_RE, ' ').replace(/\s+/g, ' '));
    if (text === '' && images.length === 0) {
        throw new QuizFormatError(`Question "${title}" has an empty answer ${letter}.`);
    }
    const answer = { letter, text, extra: withExtra.extra };
    if (images.length === 1) {
        const [, alt, reference] = images[0];
        answer.image = { url: imageUrl(reference.trim(), `Question "${title}" answer ${letter}`), alt: alt.trim() };
    }
    return {
        answer,
        isCorrect: Boolean(correct),
        source: correct?.[1]?.trim() || null,
    };
}

// Reads points from the front matter or from a heading marker: a whole number from 1 to MAX_POINTS.
function parsePoints(value, where) {
    const points = Number(value);
    if (!/^\d+$/.test(String(value).trim()) || points < 1 || points > MAX_POINTS) {
        throw new QuizFormatError(`Invalid points "${value}" ${where}; expected a whole number from 1 to ${MAX_POINTS}.`);
    }
    return points;
}

function parseQuestionSlide(section, defaultPoints) {
    const { lines } = section;
    const marker = section.title.match(POINTS_RE);
    const title = marker ? section.title.slice(0, marker.index) : section.title;
    const ownPoints = marker ? parsePoints(marker[1], `in the heading of "${title}"`) : null;
    const first = lines.findIndex((line) => ANSWER_RE.test(line));
    const answerLines = first < 0 ? [] : lines.slice(first).filter((line) => LATER_ANSWER_RE.test(line));
    const letters = answerLines.map((line) => line.match(LATER_ANSWER_RE)[1]).join('');
    if (letters.length < MIN_ANSWERS || letters !== ANSWER_LETTERS.slice(0, letters.length)) {
        const found = letters === '' ? 'none' : letters.split('').join(', ');
        throw new QuizFormatError(`Question "${title}" needs two to six answers, A to F in order from A without gaps; found ${found}.`);
    }

    const parsed = answerLines.map((line) => parseAnswer(line, title));
    const correct = parsed.filter((entry) => entry.isCorrect);
    if (correct.length !== 1) {
        throw new QuizFormatError(`Question "${title}" needs exactly one answer marked (Correct), found ${correct.length}.`);
    }

    let image = null;
    const textLines = [];
    for (const line of lines.slice(0, lines.indexOf(answerLines[0]))) {
        const imageMatch = line.match(IMAGE_RE);
        if (imageMatch) {
            image = { url: imageUrl(imageMatch[2].trim(), `Question "${title}"`), alt: imageMatch[1].trim() };
        }
        else if (line.trim() !== '') {
            textLines.push(line.trim());
        }
    }
    const question = splitExtra(textLines.join(' '));
    if (question.text.trim() === '') {
        throw new QuizFormatError(`Question "${title}" has no question text.`);
    }

    return {
        kind: 'question',
        title,
        text: plainText(question.text),
        extra: question.extra,
        image,
        answers: parsed.map((entry) => entry.answer),
        correct: correct[0].answer.letter,
        source: correct[0].source,
        points: ownPoints ?? defaultPoints,
    };
}

// Splits off the YAML front matter: "key: value" lines between two "---" lines at the very top of the file.
function splitFrontMatter(markdown) {
    const lines = markdown.split(/\r?\n/);
    if (lines[0].trim() !== FRONT_MATTER_FENCE) {
        return { metadata: {}, body: markdown };
    }
    const end = lines.findIndex((line, index) => index > 0 && line.trim() === FRONT_MATTER_FENCE);
    if (end < 0) {
        throw new QuizFormatError('The front matter is not closed; end it with a "---" line.');
    }
    const metadata = {};
    lines.slice(1, end).forEach((line, index) => {
        if (line.trim() === '' || line.trim().startsWith('#')) {
            return;
        }
        const entry = line.match(FRONT_MATTER_ENTRY_RE);
        if (!entry) {
            throw new QuizFormatError(`Front matter line ${index + 2} is not "key: value": ${line.trim()}`);
        }
        const key = entry[1].toLowerCase();
        if (!FRONT_MATTER_KEYS.includes(key)) {
            throw new QuizFormatError(`Unknown front matter key "${entry[1]}"; expected one of ${FRONT_MATTER_KEYS.join(', ')}.`);
        }
        metadata[key] = entry[2].trim().replace(/^(["'])(.*)\1$/, '$2');
    });
    return { metadata, body: lines.slice(end + 1).join('\n') };
}

function languageOf(metadata) {
    if (!metadata.language) {
        return null;
    }
    const language = metadata.language.toLowerCase();
    if (!LANGUAGES.includes(language)) {
        throw new QuizFormatError(`Unknown language "${metadata.language}"; expected one of ${LANGUAGES.join(', ')}.`);
    }
    return language;
}

function themeOf(metadata) {
    if (!metadata.theme) {
        return null;
    }
    const theme = metadata.theme.toLowerCase();
    if (!isTheme(theme)) {
        throw new QuizFormatError(`Unknown theme "${metadata.theme}"; expected one of ${THEME_NAMES.join(', ')}.`);
    }
    return theme;
}

/** Reads a time limit in whole seconds; returns null when the text is none from MIN_TIME_LIMIT to MAX_TIME_LIMIT. */
export function parseTimeLimit(text) {
    const seconds = Number(text);
    return /^\d+$/.test(text) && seconds >= MIN_TIME_LIMIT && seconds <= MAX_TIME_LIMIT ? seconds : null;
}

function timeLimitOf(metadata) {
    const text = metadata['time-limit'];
    if (text === undefined) {
        return null;
    }
    const seconds = parseTimeLimit(text);
    if (seconds === null) {
        throw new QuizFormatError(`Invalid time limit "${text}" in the front matter; expected whole seconds from ${MIN_TIME_LIMIT} to ${MAX_TIME_LIMIT}.`);
    }
    return seconds;
}

/**
 * Parses the quiz markdown.
 * Front matter at the top holds the metadata, such as the interface language and the visual theme.
 * Every heading starts a slide; a heading such as "Vraag 1" or "Question 1" starts a question slide.
 * @param {string} markdown
 * @returns {{ title: string, language: string | null, theme: string | null, timeLimit: number | null, slides: object[] }}
 */
export function parseQuiz(markdown) {
    const { metadata, body } = splitFrontMatter(markdown);
    const language = languageOf(metadata);
    const theme = themeOf(metadata);
    const timeLimit = timeLimitOf(metadata);
    const defaultPoints = metadata.points === undefined ? DEFAULT_POINTS : parsePoints(metadata.points, 'in the front matter');
    const sections = splitSections(body);
    const slides = sections.map((section) => {
        return QUESTION_TITLE_RE.test(section.title) ? parseQuestionSlide(section, defaultPoints) : parseInfoSlide(section);
    });
    if (!slides.some((slide) => slide.kind === 'question')) {
        throw new QuizFormatError('The quiz file contains no questions; a question heading starts with "Vraag", "Question" or "Domanda".');
    }
    return { title: sections[0].title, language, theme, timeLimit, slides };
}
