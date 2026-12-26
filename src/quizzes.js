// The quiz catalog: every markdown file in the quizzes directory is one quiz, named after its file.

import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { MEDIA_URL_PREFIX, parseQuiz, QuizFormatError } from './questions.js';

const QUIZ_EXTENSION = '.md';

export class QuizNotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = 'QuizNotFoundError';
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
