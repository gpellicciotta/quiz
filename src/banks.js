// The question banks: every folder in the data directory is one bank, a pool of questions to draw quizzes from.
// A bank holds written questions, items with templates that turn them into questions, or both.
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

const BANK_KEYS = ['format', 'title', 'language', 'questions', 'items', 'templates'];
const QUESTION_KEYS = ['id', 'tags', 'question', 'media', 'options', 'correct', 'explanation', 'source'];
const ITEM_KEYS = ['id', 'tags', 'source', 'fields'];
const TEMPLATE_KEYS = ['id', 'tags', 'question', 'show', 'alt', 'ask', 'options', 'distractors'];
const MEDIA_KEYS = ['file', 'alt'];
const TRANSLATION_KEYS = ['questions', 'items', 'templates'];
const TRANSLATED_KEYS = ['question', 'options', 'explanation'];
const TRANSLATED_TEMPLATE_KEYS = ['question', 'alt'];

// A {{field}} placeholder in the question of a template; underscores in the name read as dashes.
const PLACEHOLDER = /\{\{\s*([a-z0-9_-]+)\s*\}\}/g;
const TEXT = 'text';
const MEDIA = 'media';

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

function checkTags(tags, owner, problems) {
    if (!Array.isArray(tags)) {
        problems.push(`${owner} "tags" must be a list, which may be empty.`);
        return;
    }
    for (const tag of tags) {
        if (typeof tag !== 'string' || !KEBAB_CASE.test(tag)) {
            problems.push(`${owner} tag "${tag}" must be lowercase kebab-case.`);
        }
    }
}

function fieldName(name) {
    return name.replaceAll('_', '-');
}

/**
 * Lists the fields that the {{field}} placeholders of a text name, once each; underscores read as dashes.
 * @param {string} text
 * @returns {string[]}
 */
export function placeholders(text) {
    return [...new Set([...text.matchAll(PLACEHOLDER)].map((match) => fieldName(match[1])))];
}

/**
 * Replaces each {{field}} placeholder of a text with the value of its field.
 * @param {string} text
 * @param {(field: string) => string} value returns the text of a field
 * @returns {string}
 */
export function fillPlaceholders(text, value) {
    return text.replace(PLACEHOLDER, (_match, name) => value(fieldName(name)));
}

/**
 * Returns the items that a template can ask: those with its "show" field, its "ask" field, and every placeholder field.
 * @param {object} template a template of a valid bank
 * @param {object[]} items the items to consider
 * @param {string} [question] the question text, which a translation may change
 * @returns {object[]}
 */
export function templateItems(template, items, question = template.question) {
    const needed = [template.ask, ...placeholders(question)];
    if (template.show !== undefined) {
        needed.push(template.show);
    }
    return items.filter((item) => needed.every((field) => Object.hasOwn(item.fields, field)));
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
    checkTags(question.tags, owner, problems);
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

// Checks each entry of a list that has an id, and returns the entries with a valid, unique id, by id.
function checkEntries(entries, noun, check, problems) {
    const valid = new Map();
    const Noun = noun[0].toUpperCase() + noun.slice(1);
    entries.forEach((entry, index) => {
        if (!isObject(entry)) {
            problems.push(`${Noun} ${index + 1} must be an object.`);
            return;
        }
        let owner = `${Noun} ${index + 1}`;
        if (typeof entry.id !== 'string' || !QUESTION_ID.test(entry.id)) {
            problems.push(`${owner} has an invalid id "${entry.id}"; use lowercase letters, digits, and dashes.`);
        }
        else if (valid.has(entry.id)) {
            problems.push(`${Noun} "${entry.id}" appears more than once.`);
        }
        else {
            owner = `${Noun} "${entry.id}"`;
            valid.set(entry.id, entry);
        }
        check(entry, owner);
    });
    return valid;
}

// Checks an item and records the kind of each of its fields in kinds, the first kind seen per field.
function checkItem(item, owner, mediaDirectory, kinds, problems) {
    for (const key of unknownKeys(item, ITEM_KEYS)) {
        problems.push(`${owner} has an unknown key "${key}".`);
    }
    checkTags(item.tags, owner, problems);
    if (!isWebAddress(item.source)) {
        problems.push(`${owner} "source" must be an http or https URL.`);
    }
    if (!isObject(item.fields) || Object.keys(item.fields).length === 0) {
        problems.push(`${owner} "fields" must be an object of at least one field.`);
        return;
    }
    for (const [name, value] of Object.entries(item.fields)) {
        const field = `${owner} field "${name}"`;
        if (!KEBAB_CASE.test(name)) {
            problems.push(`${field} must have a lowercase kebab-case name.`);
            continue;
        }
        let kind;
        if (isText(value)) {
            kind = TEXT;
        }
        else if (isObject(value)) {
            kind = MEDIA;
            checkMedia(value, field, mediaDirectory, problems);
        }
        else {
            problems.push(`${field} must be a non-empty string or a media object, { "file": "..." }.`);
            continue;
        }
        const known = kinds.get(name);
        if (known === undefined) {
            kinds.set(name, { kind, item: item.id });
        }
        else if (known.kind !== kind) {
            problems.push(`${field} is ${kind}, but it is ${known.kind} in item "${known.item}"; a field has one kind in every item.`);
        }
    }
}

// Checks that a template key names a field of the items, of the wanted kind when one is given.
function checkFieldName(template, key, wanted, owner, kinds, problems) {
    const name = template[key];
    if (typeof name !== 'string' || !kinds.has(name)) {
        problems.push(name === undefined ? `${owner} "${key}" must name a field of the items.` : `${owner} "${key}" names no field of the items: "${name}".`);
        return false;
    }
    const { kind } = kinds.get(name);
    if (wanted !== undefined && kind !== wanted) {
        problems.push(`${owner} "${key}" must name a ${wanted} field, not the ${kind} field "${name}".`);
        return false;
    }
    return true;
}

// Checks the placeholders of a question text: each names a text field, and none names the asked field.
function checkPlaceholders(text, template, owner, kinds, problems) {
    for (const name of placeholders(text)) {
        if (kinds.get(name)?.kind !== TEXT) {
            problems.push(`${owner} "question" placeholder "{{${name}}}" names no text field of the items.`);
        }
        else if (name === template.ask) {
            problems.push(`${owner} "question" placeholder "{{${name}}}" gives the answer away, as it is the "ask" field.`);
        }
    }
}

function valueKey(value) {
    return typeof value === 'string' ? value : value.file;
}

function checkTemplate(template, owner, items, kinds, problems) {
    const before = problems.length;
    for (const key of unknownKeys(template, TEMPLATE_KEYS)) {
        problems.push(`${owner} has an unknown key "${key}".`);
    }
    checkTags(template.tags, owner, problems);
    if (!isText(template.question)) {
        problems.push(`${owner} "question" must be a non-empty string.`);
    }
    else {
        checkPlaceholders(template.question, template, owner, kinds, problems);
    }
    const asks = checkFieldName(template, 'ask', undefined, owner, kinds, problems);
    const shows = template.show !== undefined && checkFieldName(template, 'show', MEDIA, owner, kinds, problems);
    if (shows && template.show === template.ask) {
        problems.push(`${owner} "show" and "ask" must name different fields.`);
    }
    if (template.alt !== undefined) {
        if (!isText(template.alt)) {
            problems.push(`${owner} "alt" must be a non-empty string.`);
        }
        else if (template.show === undefined && !(asks && kinds.get(template.ask).kind === MEDIA)) {
            problems.push(`${owner} "alt" needs an image: a "show" field, or an "ask" field with media.`);
        }
    }
    const { options } = template;
    if (!Number.isInteger(options) || options < MIN_OPTIONS || options > MAX_OPTIONS) {
        problems.push(`${owner} "options" must be a whole number from two to six.`);
    }
    if (template.distractors !== undefined) {
        checkFieldName(template, 'distractors', TEXT, owner, kinds, problems);
    }
    if (problems.length > before) {
        return;
    }
    const values = new Set(items.filter((item) => Object.hasOwn(item.fields, template.ask)).map((item) => valueKey(item.fields[template.ask])));
    if (values.size < options) {
        problems.push(`${owner} needs ${options} different values of "${template.ask}", but the items have ${values.size}.`);
    }
    else if (templateItems(template, items).length === 0) {
        problems.push(`${owner} fits no item: no item has every field that it shows, asks, or names.`);
    }
}

// Checks the items and the templates of bank.json and returns the valid ones by id, with the kind of each field.
function checkItemsAndTemplates(bank, mediaDirectory, problems) {
    const result = { items: new Map(), templates: new Map(), kinds: new Map() };
    const hasItems = bank.items !== undefined;
    const hasTemplates = bank.templates !== undefined;
    if (!hasItems && !hasTemplates) {
        return result;
    }
    const itemsValid = Array.isArray(bank.items) && bank.items.length > 0;
    const templatesValid = Array.isArray(bank.templates) && bank.templates.length > 0;
    if (!itemsValid) {
        problems.push(`${BANK_FILE} "items" must be a list of at least one item${hasItems ? '' : ', as the bank has templates'}.`);
    }
    if (!templatesValid) {
        problems.push(`${BANK_FILE} "templates" must be a list of at least one template${hasTemplates ? '' : ', as the bank has items'}.`);
    }
    if (itemsValid) {
        result.items = checkEntries(bank.items, 'item', (item, owner) => checkItem(item, owner, mediaDirectory, result.kinds, problems), problems);
    }
    if (itemsValid && templatesValid) {
        const items = [...result.items.values()].filter((item) => isObject(item.fields));
        result.templates = checkEntries(bank.templates, 'template', (template, owner) => checkTemplate(template, owner, items, result.kinds, problems), problems);
    }
    return result;
}

// Checks bank.json and returns its questions, items, and templates that have a valid, unique id, by id.
function checkBankFile(bank, mediaDirectory, problems) {
    const result = { questions: new Map(), items: new Map(), templates: new Map(), kinds: new Map() };
    if (!isObject(bank)) {
        problems.push(`${BANK_FILE} must hold a JSON object.`);
        return result;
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
    if (bank.questions === undefined && bank.items === undefined && bank.templates === undefined) {
        problems.push(`${BANK_FILE} needs "questions", or "items" with "templates".`);
        return result;
    }
    if (bank.questions !== undefined) {
        if (!Array.isArray(bank.questions) || bank.questions.length === 0) {
            problems.push(`${BANK_FILE} "questions" must be a list of at least one question.`);
        }
        else {
            result.questions = checkEntries(bank.questions, 'question', (question, owner) => checkQuestion(question, owner, mediaDirectory, problems), problems);
        }
    }
    return { ...result, ...checkItemsAndTemplates(bank, mediaDirectory, problems) };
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

function checkTranslatedItem(entry, item, owner, kinds, problems) {
    if (!isObject(entry)) {
        problems.push(`${owner} must be an object.`);
        return;
    }
    const fields = isObject(item.fields) ? item.fields : {};
    for (const [name, value] of Object.entries(entry)) {
        if (!Object.hasOwn(fields, name) || kinds.get(name)?.kind !== TEXT) {
            problems.push(`${owner} has no text field "${name}" to translate.`);
        }
        else if (!isText(value)) {
            problems.push(`${owner} field "${name}" must be a non-empty string.`);
        }
    }
    for (const name of Object.keys(fields)) {
        if (kinds.get(name)?.kind === TEXT && !Object.hasOwn(entry, name)) {
            problems.push(`${owner} field "${name}" is missing.`);
        }
    }
}

function checkTranslatedTemplate(entry, template, owner, kinds, problems) {
    if (!isObject(entry)) {
        problems.push(`${owner} must be an object.`);
        return;
    }
    for (const key of unknownKeys(entry, TRANSLATED_TEMPLATE_KEYS)) {
        problems.push(`${owner} has an unknown key "${key}".`);
    }
    if (!isText(entry.question)) {
        problems.push(`${owner} "question" must be a non-empty string.`);
    }
    else {
        checkPlaceholders(entry.question, template, owner, kinds, problems);
    }
    if (template.alt !== undefined && !isText(entry.alt)) {
        problems.push(`${owner} must have an "alt", a non-empty string, as the bank template has one.`);
    }
    if (template.alt === undefined && entry.alt !== undefined) {
        problems.push(`${owner} must not have an "alt", as the bank template has none.`);
    }
}

// The parts of a translation file: each translates one list of bank.json; only items may be left out.
const TRANSLATED_PARTS = [
    { key: 'questions', noun: 'question', complete: true, check: (entry, question, owner, _kinds, problems) => checkTranslatedQuestion(entry, question, owner, problems) },
    { key: 'items', noun: 'item', complete: false, check: checkTranslatedItem },
    { key: 'templates', noun: 'template', complete: true, check: checkTranslatedTemplate },
];

// Checks one translation file against the bank and returns its questions, items, and templates by id.
function checkTranslation(translation, label, bank, checked, problems) {
    if (!isObject(translation)) {
        problems.push(`${label} must hold a JSON object.`);
        return undefined;
    }
    for (const key of unknownKeys(translation, TRANSLATION_KEYS)) {
        problems.push(`${label} has an unknown key "${key}".`);
    }
    const result = {};
    let valid = true;
    for (const { key, noun, complete, check } of TRANSLATED_PARTS) {
        result[key] = {};
        const part = translation[key];
        if (bank[key] === undefined) {
            if (part !== undefined) {
                problems.push(`${label} "${key}" must be left out, as ${BANK_FILE} has none.`);
            }
            continue;
        }
        if (!isObject(part)) {
            problems.push(`${label} "${key}" must be an object of ${noun}s by id.`);
            valid = false;
            continue;
        }
        for (const [id, original] of checked[key]) {
            const owner = `${label}: ${noun} "${id}"`;
            if (Object.hasOwn(part, id)) {
                check(part[id], original, owner, checked.kinds, problems);
            }
            else if (complete) {
                problems.push(`${owner} is missing.`);
            }
        }
        for (const id of Object.keys(part)) {
            if (!checked[key].has(id)) {
                problems.push(`${label}: ${noun} "${id}" is not in the bank.`);
            }
        }
        result[key] = part;
    }
    return valid ? result : undefined;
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
    const checked = bank === undefined ? undefined : checkBankFile(bank, mediaDirectory, problems);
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
            const translated = checkTranslation(translation, file, bank, checked, problems);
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

/**
 * Returns the tags of the question that a template asks about an item: the tags of both, once each.
 * @param {{ tags: string[] }} item
 * @param {{ tags: string[] }} template
 * @returns {string[]}
 */
export function pairTags(item, template) {
    return [...new Set([...item.tags, ...template.tags])];
}

// Counts the questions of the pool per tag, sorted by tag.
function tagCounts(tagLists) {
    const counts = {};
    for (const tags of tagLists) {
        for (const tag of tags) {
            counts[tag] = (counts[tag] ?? 0) + 1;
        }
    }
    return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Describes every bank in the directory; a bank with problems is listed with its error.
 * The pool is the written questions plus every pair of an item and a template that fits it, in the bank language.
 * @param {string} directory the data directory
 * @returns {{ name: string, title: string | null, language: string | null, translations: string[], questions: number, items: number, templates: Record<string, number>, pool: number, tags: Record<string, number>, error: string | null }[]}
 *   templates gives the number of questions per template id
 */
export function listBanks(directory) {
    return bankNames(directory).map((name) => {
        const { problems, bank, translations } = readBank(path.join(directory, name), name);
        if (problems.length > 0) {
            return { name, title: null, language: null, translations: [], questions: 0, items: 0, templates: {}, pool: 0, tags: {}, error: summarize(problems) };
        }
        const questions = bank.questions ?? [];
        const items = bank.items ?? [];
        const tagLists = questions.map((question) => question.tags);
        const templates = {};
        for (const template of bank.templates ?? []) {
            const fitting = templateItems(template, items);
            templates[template.id] = fitting.length;
            tagLists.push(...fitting.map((item) => pairTags(item, template)));
        }
        return {
            name,
            title: bank.title,
            language: bank.language,
            translations: Object.keys(translations),
            questions: questions.length,
            items: items.length,
            templates,
            pool: tagLists.length,
            tags: tagCounts(tagLists),
            error: null,
        };
    });
}

/**
 * Checks a bank and returns every problem; each problem about a question, an item, or a template names its id.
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
 * Loads a valid bank with its translations; a bank without questions, items, or templates gets an empty list.
 * @param {string} directory the data directory
 * @param {string} name the bank, which is its folder name
 * @returns {{ name: string, path: string, mediaDirectory: string, title: string, language: string, questions: object[], items: object[], templates: object[], translations: Record<string, { questions: Record<string, object>, items: Record<string, object>, templates: Record<string, object> }> }}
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
        questions: bank.questions ?? [],
        items: bank.items ?? [],
        templates: bank.templates ?? [],
        translations,
    };
}
