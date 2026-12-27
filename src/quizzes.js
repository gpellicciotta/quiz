// The quiz catalog: every markdown file in the quizzes directory is one quiz, named after its file.

import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MEDIA_URL_PREFIX, parseQuiz, QuizFormatError } from './questions.js';

const QUIZ_EXTENSION = '.md';
const MAX_UPLOAD_BYTES = 1_000_000;
const MAX_NAME_LENGTH = 64;
// The name of an uploaded file: kebab-case, so it can never name another folder.
const UPLOAD_NAME_RE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
// Windows opens a device instead of a file for these names.
const RESERVED_NAME_RE = /^(?:con|prn|aux|nul|com\d|lpt\d)$/;

export class QuizNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'QuizNotFoundError';
    }
}

/** An uploaded quiz that the library refuses, with a code and sometimes an explanation. */
export class UploadError extends Error {
    constructor(code, detail = null) {
        super(detail ?? code);
        this.name = 'UploadError';
        this.code = code;
        this.detail = detail;
    }
}

function quizNames(directory) {
    if (!existsSync(directory)) {
        return [];
    }
    return readdirSync(directory)
        .filter((file) => file.toLowerCase().endsWith(QUIZ_EXTENSION))
        .map((file) => file.slice(0, -QUIZ_EXTENSION.length))
        .sort();
}

/**
 * Finds the media folder of a quiz, which sits beside its file and carries the same name without the extension.
 * @param {string} quizPath
 * @returns {string | null} the folder, or null when it does not exist
 */
export function mediaDirectoryOf(quizPath) {
    const directory = path.join(path.dirname(quizPath), path.basename(quizPath, path.extname(quizPath)));
    return existsSync(directory) && statSync(directory).isDirectory() ? directory : null;
}

// Lists every image of a quiz with the question, or the question and answer, that shows it.
function imagesOf(quiz) {
    const images = [];
    for (const slide of quiz.slides) {
        if (slide.image) {
            images.push({ image: slide.image, owner: `Question "${slide.title}"` });
        }
        for (const answer of slide.answers ?? []) {
            if (answer.image) {
                images.push({ image: answer.image, owner: `Question "${slide.title}" answer ${answer.letter}` });
            }
        }
    }
    return images;
}

// Parses a quiz file and checks that every local image exists in its media folder.
function readQuiz(quizPath) {
    const quiz = parseQuiz(readFileSync(quizPath, 'utf8'));
    const mediaDirectory = mediaDirectoryOf(quizPath);
    for (const { image, owner } of imagesOf(quiz)) {
        if (!image.url.startsWith(MEDIA_URL_PREFIX)) {
            continue;
        }
        const file = image.url.slice(MEDIA_URL_PREFIX.length);
        const stats = mediaDirectory ? lstatSync(path.join(mediaDirectory, file), { throwIfNoEntry: false }) : undefined;
        if (!stats?.isFile()) {
            const folder = path.basename(quizPath, path.extname(quizPath));
            throw new QuizFormatError(`${owner} shows the image "${file}", which is missing from the media folder "${folder}/".`);
        }
    }
    return { quiz, mediaDirectory };
}

/**
 * Describes every quiz in the directory; a quiz that does not parse or lacks an image is listed with its error.
 * @param {string} directory
 * @returns {{ name: string, title: string | null, questions: number, points: number, language: string | null, error: string | null }[]}
 */
export function listQuizzes(directory) {
    return quizNames(directory).map((name) => {
        try {
            const { quiz } = readQuiz(path.join(directory, name + QUIZ_EXTENSION));
            const questions = quiz.slides.filter((slide) => slide.kind === 'question');
            return {
                name,
                title: quiz.title,
                questions: questions.length,
                points: questions.reduce((sum, slide) => sum + slide.points, 0),
                language: quiz.language,
                error: null,
            };
        }
        catch (error) {
            return { name, title: null, questions: 0, points: 0, language: null, error: error.message };
        }
    });
}

/**
 * Loads a quiz by its name in the directory, or from a path to a markdown file.
 * Fails when the quiz does not parse or names an image that its media folder lacks.
 * @param {string} directory the quizzes directory
 * @param {string} reference a quiz name or a file path
 * @returns {{ name: string, path: string, mediaDirectory: string | null, quiz: { title: string, language: string | null, slides: object[] } }}
 */
export function loadQuiz(directory, reference) {
    const names = quizNames(directory);
    const name = names.find((candidate) => candidate.toLowerCase() === reference.toLowerCase());
    let quizPath;
    if (name) {
        quizPath = path.join(directory, name + QUIZ_EXTENSION);
    }
    else if (reference.toLowerCase().endsWith(QUIZ_EXTENSION) && existsSync(reference)) {
        quizPath = path.resolve(reference);
    }
    else {
        const available = names.length > 0 ? names.join(', ') : 'none';
        throw new QuizNotFoundError(`Quiz "${reference}" not found. Available quizzes: ${available}.`);
    }
    let read;
    try {
        read = readQuiz(quizPath);
    }
    catch (error) {
        // The caller names the file at fault, which it cannot know before loadQuiz returns.
        if (error instanceof QuizFormatError) {
            error.quizPath = quizPath;
        }
        throw error;
    }
    const { quiz, mediaDirectory } = read;
    return { name: name ?? path.basename(quizPath, path.extname(quizPath)), path: quizPath, mediaDirectory, quiz };
}

function parseUpload(markdown) {
    let quiz;
    try {
        quiz = parseQuiz(markdown);
    }
    catch (error) {
        throw error instanceof QuizFormatError ? new UploadError('invalid-quiz', error.message) : error;
    }
    if (imagesOf(quiz).some(({ image }) => image.url.startsWith(MEDIA_URL_PREFIX))) {
        throw new UploadError('quiz-local-images');
    }
    return quiz;
}

/**
 * The quizzes that a moderator can choose from, and add to while the server runs.
 * @param {string} directory the quizzes directory
 * @param {{ name: string, path: string } | null} [served] the quiz from the command line, which can lie in another folder
 */
export function createLibrary(directory, served = null) {
    function list() {
        const quizzes = listQuizzes(directory)
            .filter((quiz) => quiz.error === null && quiz.name !== served?.name)
            .map(({ name, title }) => ({ name, title }));
        if (served) {
            quizzes.push({ name: served.name, title: served.quiz.title });
        }
        return quizzes.sort((a, b) => (a.name < b.name ? -1 : 1));
    }

    /** Loads a quiz by its exact name; a path is no name. */
    function load(name) {
        if (served && name === served.name) {
            return loadQuiz(directory, served.path);
        }
        if (!quizNames(directory).includes(name)) {
            throw new QuizNotFoundError(`Quiz "${name}" not found.`);
        }
        return loadQuiz(directory, name);
    }

    /** Checks an uploaded quiz and stores it as a new file; it never replaces a quiz. */
    function add(file, markdown) {
        const name = typeof file === 'string' ? file.match(UPLOAD_NAME_RE)?.[1] : null;
        if (!name || name.length > MAX_NAME_LENGTH || RESERVED_NAME_RE.test(name)) {
            throw new UploadError('invalid-quiz-name');
        }
        if (typeof markdown !== 'string') {
            throw new UploadError('invalid-quiz');
        }
        if (Buffer.byteLength(markdown) > MAX_UPLOAD_BYTES) {
            throw new UploadError('quiz-too-large');
        }
        if ([...quizNames(directory), served?.name].some((other) => other?.toLowerCase() === name)) {
            throw new UploadError('quiz-exists');
        }
        const quiz = parseUpload(markdown);
        mkdirSync(directory, { recursive: true });
        try {
            writeFileSync(path.join(directory, name + QUIZ_EXTENSION), markdown, { flag: 'wx' });
        }
        catch (error) {
            throw error.code === 'EEXIST' ? new UploadError('quiz-exists') : error;
        }
        return { name, title: quiz.title };
    }

    return { list, load, add };
}
