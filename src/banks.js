// The question banks: every folder in the data directory is one bank, a pool of questions to draw quizzes from.
// See docs/specs/question-bank-format.md for the format that this module checks.

import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const BANK_FILE = 'bank.json';
const SOURCES_FILE = 'SOURCES.md';
const MEDIA_FOLDER = 'media';
const TRANSLATION_FILE = /^translations\.(.*)\.json$/;
const FORMAT = 1;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const SHOWN_PROBLEMS = 3;

const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QUESTION_ID = /^[a-z0-9-]+$/;
const LANGUAGE_CODE = /^[a-z]{2,3}$/;

const BANK_KEYS = ['format', 'title', 'language', 'questions'];
const QUESTION_KEYS = ['id', 'tags', 'question', 'media', 'options', 'correct', 'explanation', 'source'];
const MEDIA_KEYS = ['file', 'alt'];
const TRANSLATION_KEYS = ['questions'];
const TRANSLATED_KEYS = ['question', 'options', 'explanation'];

export class BankNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'BankNotFoundError';
    }
}

export class BankFormatError extends Error {
    /**
     * @param {string} name the bank
     * @param {string[]} problems every problem that checkBank found
     */
    constructor(name, problems) {
        super(`Bank "${name}" has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}: ${summarize(problems)}`);
        this.name = 'BankFormatError';
        this.problems = problems;
    }
}

// Joins the first problems into one line and counts the rest.
function summarize(problems) {
    const shown = problems.slice(0, SHOWN_PROBLEMS).join(' ');
    const rest = problems.length - SHOWN_PROBLEMS;
    return rest > 0 ? `${shown} (and ${rest} more)` : shown;
}

function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value) {
    return typeof value === 'string' && value.trim() !== '';
}

function isWebAddress(value) {
    if (typeof value !== 'string') {
        return false;
    }
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}

// A media path is relative to the media folder, uses forward slashes, and never climbs out of it.
function isMediaPath(value) {
    if (!isText(value) || value.includes('\\') || value.includes(':')) {
        return false;
    }
    return value.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

function isFile(file) {
    return lstatSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

function unknownKeys(value, allowed) {
    return Object.keys(value).filter((key) => !allowed.includes(key));
}

function bankNames(directory) {
    if (!existsSync(directory)) {
        return [];
    }
    return readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .sort();
}

// Reads a JSON file, or adds a problem and returns undefined.
function readJson(file, label, problems) {
    if (!isFile(file)) {
        problems.push(`${label} is missing.`);
        return undefined;
    }
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    }
    catch (error) {
        problems.push(`${label} is not valid JSON: ${error.message}`);
        return undefined;
    }
}

// Checks a media object of a question or an option; owner starts each message.
function checkMedia(media, owner, mediaDirectory, problems) {
    if (!isObject(media)) {
        problems.push(`${owner} "media" must be an object with a "file".`);
        return;
    }
    for (const key of unknownKeys(media, MEDIA_KEYS)) {
        problems.push(`${owner} media has an unknown key "${key}".`);
    }
    if (media.alt !== undefined && typeof media.alt !== 'string') {
        problems.push(`${owner} media "alt" must be a string.`);
    }
    if (!isMediaPath(media.file)) {
        problems.push(`${owner} media file "${media.file}" must be a path below ${MEDIA_FOLDER}/ with forward slashes.`);
    }
    else if (!isFile(path.join(mediaDirectory, ...media.file.split('/')))) {
        problems.push(`${owner} media file "${media.file}" is missing from ${MEDIA_FOLDER}/.`);
    }
}

function isImageOption(option) {
    return isObject(option) && unknownKeys(option, ['media']).length === 0 && option.media !== undefined;
}

function checkOptions(question, owner, mediaDirectory, problems) {
    const { options } = question;
    if (!Array.isArray(options) || options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
        problems.push(`${owner} "options" must hold two to six options.`);
        return;
    }
    options.forEach((option, index) => {
        if (isImageOption(option)) {
            checkMedia(option.media, `${owner} option ${index + 1}`, mediaDirectory, problems);
        }
        else if (!isText(option)) {
            problems.push(`${owner} option ${index + 1} must be a non-empty string or an image, { "media": { "file": "..." } }.`);
        }
    });
    if (!Number.isInteger(question.correct) || question.correct < 0 || question.correct >= options.length) {
        problems.push(`${owner} "correct" must be the index of an option, 0 to ${options.length - 1}.`);
    }
}

function checkQuestion(question, owner, mediaDirectory, problems) {
    for (const key of unknownKeys(question, QUESTION_KEYS)) {
        problems.push(`${owner} has an unknown key "${key}".`);
    }
    if (!Array.isArray(question.tags)) {
        problems.push(`${owner} "tags" must be a list, which may be empty.`);
    }
    else {
        for (const tag of question.tags) {
            if (typeof tag !== 'string' || !KEBAB_CASE.test(tag)) {
                problems.push(`${owner} tag "${tag}" must be lowercase kebab-case.`);
            }
        }
    }
    if (!isText(question.question)) {
        problems.push(`${owner} "question" must be a non-empty string.`);
    }
    if (question.media !== undefined) {
        checkMedia(question.media, owner, mediaDirectory, problems);
    }
    checkOptions(question, owner, mediaDirectory, problems);
    if (question.explanation !== undefined && !isText(question.explanation)) {
        problems.push(`${owner} "explanation" must be a non-empty string.`);
    }
    if (!isWebAddress(question.source)) {
        problems.push(`${owner} "source" must be an http or https URL.`);
    }
}

// Checks bank.json and returns its questions that have a valid, unique id, by id.
function checkBankFile(bank, mediaDirectory, problems) {
    const questions = new Map();
    if (!isObject(bank)) {
        problems.push(`${BANK_FILE} must hold a JSON object.`);
        return questions;
    }
    for (const key of unknownKeys(bank, BANK_KEYS)) {
        problems.push(`${BANK_FILE} has an unknown key "${key}".`);
    }
    if (bank.format !== FORMAT) {
        problems.push(`${BANK_FILE} "format" must be ${FORMAT}.`);
    }
    if (!isText(bank.title)) {
        problems.push(`${BANK_FILE} "title" must be a non-empty string.`);
    }
    if (typeof bank.language !== 'string' || !LANGUAGE_CODE.test(bank.language)) {
        problems.push(`${BANK_FILE} "language" must be a language code of two or three lowercase letters.`);
    }
    if (!Array.isArray(bank.questions) || bank.questions.length === 0) {
        problems.push(`${BANK_FILE} "questions" must be a list of at least one question.`);
        return questions;
    }
    bank.questions.forEach((question, index) => {
        if (!isObject(question)) {
            problems.push(`Question ${index + 1} must be an object.`);
            return;
        }
        let owner = `Question ${index + 1}`;
        if (typeof question.id !== 'string' || !QUESTION_ID.test(question.id)) {
            problems.push(`${owner} has an invalid id "${question.id}"; use lowercase letters, digits, and dashes.`);
        }
        else if (questions.has(question.id)) {
            problems.push(`Question "${question.id}" appears more than once.`);
        }
        else {
            owner = `Question "${question.id}"`;
            questions.set(question.id, question);
        }
        checkQuestion(question, owner, mediaDirectory, problems);
    });
    return questions;
}

function checkTranslatedQuestion(entry, question, owner, problems) {
    if (!isObject(entry)) {
        problems.push(`${owner} must be an object.`);
        return;
    }
    for (const key of unknownKeys(entry, TRANSLATED_KEYS)) {
        problems.push(`${owner} has an unknown key "${key}".`);
    }
    if (!isText(entry.question)) {
        problems.push(`${owner} "question" must be a non-empty string.`);
    }
    const count = Array.isArray(question.options) ? question.options.length : 0;
    if (!Array.isArray(entry.options) || entry.options.length !== count || !entry.options.every(isText)) {
        problems.push(`${owner} "options" must hold ${count} non-empty strings, the alt text for an image answer.`);
    }
    if (question.explanation !== undefined && !isText(entry.explanation)) {
        problems.push(`${owner} must have an "explanation", a non-empty string, as the bank question has one.`);
    }
    if (question.explanation === undefined && entry.explanation !== undefined) {
        problems.push(`${owner} must not have an "explanation", as the bank question has none.`);
    }
}

// Checks one translation file against the questions of the bank and returns its questions by id.
function checkTranslation(translation, label, questions, problems) {
    if (!isObject(translation)) {
        problems.push(`${label} must hold a JSON object.`);
        return undefined;
    }
    for (const key of unknownKeys(translation, TRANSLATION_KEYS)) {
        problems.push(`${label} has an unknown key "${key}".`);
    }
    if (!isObject(translation.questions)) {
        problems.push(`${label} "questions" must be an object of questions by id.`);
        return undefined;
    }
    for (const [id, question] of questions) {
        const owner = `${label}: question "${id}"`;
        if (!Object.hasOwn(translation.questions, id)) {
            problems.push(`${owner} is missing.`);
        }
        else {
            checkTranslatedQuestion(translation.questions[id], question, owner, problems);
        }
    }
    for (const id of Object.keys(translation.questions)) {
        if (!questions.has(id)) {
            problems.push(`${label}: question "${id}" is not in the bank.`);
        }
    }
    return translation.questions;
}

// Reads and checks a bank folder; problems is empty when the bank is valid.
function readBank(bankDirectory, name) {
    const problems = [];
    if (!KEBAB_CASE.test(name)) {
        problems.push(`The bank name "${name}" must be lowercase kebab-case.`);
        return { problems };
    }
    const mediaDirectory = path.join(bankDirectory, MEDIA_FOLDER);
    const bank = readJson(path.join(bankDirectory, BANK_FILE), BANK_FILE, problems);
    const questions = bank === undefined ? new Map() : checkBankFile(bank, mediaDirectory, problems);
    const translations = {};
    const translationFiles = readdirSync(bankDirectory).filter((file) => file.startsWith('translations.')).sort();
    for (const file of translationFiles) {
        const language = TRANSLATION_FILE.exec(file)?.[1];
        if (!language || !LANGUAGE_CODE.test(language)) {
            problems.push(`${file} must be named translations.{{language}}.json, with a language code of two or three lowercase letters.`);
            continue;
        }
        if (isObject(bank) && language === bank.language) {
            problems.push(`${file} translates into "${language}", the language of ${BANK_FILE}.`);
            continue;
        }
        const translation = readJson(path.join(bankDirectory, file), file, problems);
        if (translation !== undefined && isObject(bank)) {
            const translated = checkTranslation(translation, file, questions, problems);
            if (translated) {
                translations[language] = translated;
            }
        }
    }
    if (!isFile(path.join(bankDirectory, SOURCES_FILE))) {
        problems.push(`${SOURCES_FILE} is missing; it states where the data and the media come from, with their licenses.`);
    }
    return { problems, bank, translations, mediaDirectory };
}

function findBank(directory, name) {
    return bankNames(directory).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
}

function tagCounts(questions) {
    const counts = {};
    for (const question of questions) {
        for (const tag of question.tags) {
            counts[tag] = (counts[tag] ?? 0) + 1;
        }
    }
    return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Describes every bank in the directory; a bank with problems is listed with its error.
 * @param {string} directory the data directory
 * @returns {{ name: string, title: string | null, language: string | null, translations: string[], questions: number, tags: Record<string, number>, error: string | null }[]}
 */
export function listBanks(directory) {
    return bankNames(directory).map((name) => {
        const { problems, bank, translations } = readBank(path.join(directory, name), name);
        if (problems.length > 0) {
            return { name, title: null, language: null, translations: [], questions: 0, tags: {}, error: summarize(problems) };
        }
        return {
            name,
            title: bank.title,
            language: bank.language,
            translations: Object.keys(translations),
            questions: bank.questions.length,
            tags: tagCounts(bank.questions),
            error: null,
        };
    });
}

/**
 * Checks a bank and returns every problem; each problem about a question names its id.
 * @param {string} directory the data directory
 * @param {string} name the bank, which is its folder name
 * @returns {string[]} the problems, empty for a valid bank
 */
export function checkBank(directory, name) {
    const found = findBank(directory, name);
    if (!found) {
        return [`Bank "${name}" not found in ${directory}.`];
    }
    return readBank(path.join(directory, found), found).problems;
}

/**
 * Loads a valid bank with its translations.
 * @param {string} directory the data directory
 * @param {string} name the bank, which is its folder name
 * @returns {{ name: string, path: string, mediaDirectory: string, title: string, language: string, questions: object[], translations: Record<string, Record<string, object>> }}
 * @throws {BankNotFoundError} when the bank does not exist
 * @throws {BankFormatError} when the bank has problems
 */
export function loadBank(directory, name) {
    const found = findBank(directory, name);
    if (!found) {
        const available = bankNames(directory);
        throw new BankNotFoundError(`Bank "${name}" not found. Available banks: ${available.length > 0 ? available.join(', ') : 'none'}.`);
    }
    const bankDirectory = path.join(directory, found);
    const { problems, bank, translations, mediaDirectory } = readBank(bankDirectory, found);
    if (problems.length > 0) {
        throw new BankFormatError(found, problems);
    }
    return {
        name: found,
        path: bankDirectory,
        mediaDirectory,
        title: bank.title,
        language: bank.language,
        questions: bank.questions,
        translations,
    };
}
