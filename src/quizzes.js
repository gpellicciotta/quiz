// The quiz catalog: every markdown file in the quizzes directory is one quiz, named after its file.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseQuiz, QuizFormatError } from './questions.js';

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
 * Describes every quiz in the directory; a quiz that does not parse is listed with its error.
 * @param {string} directory
 * @returns {{ name: string, title: string | null, questions: number, points: number, language: string | null, error: string | null }[]}
 */
export function listQuizzes(directory) {
    return quizNames(directory).map((name) => {
        try {
            const quiz = parseQuiz(readFileSync(path.join(directory, name + QUIZ_EXTENSION), 'utf8'));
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
 * @param {string} directory the quizzes directory
 * @param {string} reference a quiz name or a file path
 * @returns {{ name: string, path: string, quiz: { title: string, language: string | null, slides: object[] } }}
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
    let quiz;
    try {
        quiz = parseQuiz(readFileSync(quizPath, 'utf8'));
    }
    catch (error) {
        // The caller names the file at fault, which it cannot know before loadQuiz returns.
        if (error instanceof QuizFormatError) {
            error.quizPath = quizPath;
        }
        throw error;
    }
    return { name: name ?? path.basename(quizPath, path.extname(quizPath)), path: quizPath, quiz };
}
