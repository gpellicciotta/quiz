import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listQuizzes, loadQuiz, QuizNotFoundError } from '../src/quizzes.js';

const fixturePath = fileURLToPath(new URL('./fixtures/sample-quiz.md', import.meta.url));
const realQuizzes = fileURLToPath(new URL('../quizzes/', import.meta.url));

let directory;

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-catalog-'));
    await copyFile(fixturePath, path.join(directory, 'sample.md'));
    await copyFile(fixturePath, path.join(directory, 'another-one.md'));
    await writeFile(path.join(directory, 'broken.md'), '# Broken\n\nNo questions here.\n');
    await writeFile(path.join(directory, 'notes.txt'), 'not a quiz');
});

afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
});

describe('listQuizzes', () => {
    it('lists every markdown file by name, with its title and question count', () => {
        expect(listQuizzes(directory)).toEqual([
            { name: 'another-one', title: 'Test Quiz', questions: 2, points: 6, language: null, error: null },
            { name: 'broken', title: null, questions: 0, points: 0, language: null, error: expect.stringContaining('no questions') },
            { name: 'sample', title: 'Test Quiz', questions: 2, points: 6, language: null, error: null },
        ]);
    });

    it('returns an empty list for a missing directory', () => {
        expect(listQuizzes(path.join(directory, 'missing'))).toEqual([]);
    });
});

describe('loadQuiz', () => {
    it('loads a quiz by name, ignoring case', () => {
        const loaded = loadQuiz(directory, 'Sample');
        expect(loaded.name).toBe('sample');
        expect(loaded.path).toBe(path.join(directory, 'sample.md'));
        expect(loaded.quiz.title).toBe('Test Quiz');
        expect(loaded.quiz.slides).toHaveLength(4);
    });

    it('loads a quiz from a file path and names it after the file', () => {
        const loaded = loadQuiz(path.join(directory, 'missing'), fixturePath);
        expect(loaded.name).toBe('sample-quiz');
        expect(loaded.path).toBe(fixturePath);
    });

    it('rejects an unknown name and names the quizzes that exist', () => {
        expect(() => loadQuiz(directory, 'nope')).toThrow(QuizNotFoundError);
        expect(() => loadQuiz(directory, 'nope')).toThrow(/another-one, broken, sample/);
    });
});

describe('the quizzes of this project', () => {
    it('all parse without errors', () => {
        const quizzes = listQuizzes(realQuizzes);
        expect(quizzes.map((quiz) => quiz.name)).toEqual(['kerstquiz-2026', 'sport-2026']);
        expect(quizzes.filter((quiz) => quiz.error !== null)).toEqual([]);
        expect(quizzes.map((quiz) => quiz.language)).toEqual(['nl', 'nl']);
    });
});
