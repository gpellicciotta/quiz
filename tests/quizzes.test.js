import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QuizFormatError } from '../src/questions.js';
import { createLibrary, listQuizzes, loadQuiz, QuizNotFoundError, UploadError } from '../src/quizzes.js';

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
        expect(quizzes.map((quiz) => quiz.name)).toEqual([
            'kerstquiz-2026', 'landen-hoofdsteden', 'landen-kaarten', 'landen-mix', 'landen-vlaggen', 'sport-2026', 'verkeersregels',
        ]);
        expect(quizzes.filter((quiz) => quiz.error !== null)).toEqual([]);
        expect(quizzes.every((quiz) => quiz.language === 'nl')).toBe(true);
    });
});

describe('local images', () => {
    const imageQuiz = '# Flags\n\n# Vraag 1 - Belgium\n\nWhich flag?\n\n![A flag](flag-be.svg)\n\nA. Belgium (Correct)\nB. Germany\n';

    beforeEach(async () => {
        await writeFile(path.join(directory, 'flags.md'), imageQuiz);
    });

    it('fail to load while the media folder lacks the file, naming the question and the file', async () => {
        expect(() => loadQuiz(directory, 'flags')).toThrow(QuizFormatError);
        expect(() => loadQuiz(directory, 'flags')).toThrow(/"Vraag 1 - Belgium".*"flag-be\.svg"/);
        await mkdir(path.join(directory, 'flags', 'flag-be.svg'), { recursive: true });
        expect(() => loadQuiz(directory, 'flags')).toThrow(/"flag-be\.svg"/);
    });

    it('load once the file exists in the media folder', async () => {
        await mkdir(path.join(directory, 'flags'));
        await writeFile(path.join(directory, 'flags', 'flag-be.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
        const loaded = loadQuiz(directory, 'flags');
        expect(loaded.mediaDirectory).toBe(path.join(directory, 'flags'));
        expect(loaded.quiz.slides[1].image).toEqual({ url: '/media/flag-be.svg', alt: 'A flag' });
    });

    it('make the quiz list show the same error', () => {
        const flags = listQuizzes(directory).find((quiz) => quiz.name === 'flags');
        expect(flags).toEqual({
            name: 'flags',
            title: null,
            questions: 0,
            points: 0,
            language: null,
            error: expect.stringMatching(/"Vraag 1 - Belgium".*"flag-be\.svg"/),
        });
    });
});

describe('local answer images', () => {
    const answerQuiz = '# Flags\n\n# Vraag 1 - Belgium\n\nWhich flag?\n\nA. ![A flag](flag-be.svg) (Correct)\nB. ![A flag](flag-de.svg)\n';

    beforeEach(async () => {
        await writeFile(path.join(directory, 'flags.md'), answerQuiz);
        await mkdir(path.join(directory, 'flags'));
        await writeFile(path.join(directory, 'flags', 'flag-be.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    });

    it('fail to load while the media folder lacks one, naming the question, the letter, and the file', () => {
        expect(() => loadQuiz(directory, 'flags')).toThrow(QuizFormatError);
        expect(() => loadQuiz(directory, 'flags')).toThrow(
            'Question "Vraag 1 - Belgium" answer B shows the image "flag-de.svg", which is missing from the media folder "flags/".');
    });

    it('load once every answer image exists', async () => {
        await writeFile(path.join(directory, 'flags', 'flag-de.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
        const answers = loadQuiz(directory, 'flags').quiz.slides[1].answers;
        expect(answers.map((answer) => answer.image.url)).toEqual(['/media/flag-be.svg', '/media/flag-de.svg']);
    });
});

describe('createLibrary', () => {
    const VALID = '# New\n\n# Vraag 1\n\nWhich?\n\nA. One (Correct)\nB. Two\n';

    function uploadCode(library, file, markdown) {
        try {
            library.add(file, markdown);
        }
        catch (error) {
            expect(error).toBeInstanceOf(UploadError);
            return error.code;
        }
        return null;
    }

    it('lists the valid quizzes by name, title, and nothing that reveals an answer', () => {
        expect(createLibrary(directory).list()).toEqual([
            { name: 'another-one', title: 'Test Quiz' },
            { name: 'sample', title: 'Test Quiz' },
        ]);
    });

    it('keeps a quiz that was loaded from another folder', async () => {
        const elsewhere = path.join(directory, 'elsewhere');
        await mkdir(elsewhere);
        await writeFile(path.join(elsewhere, 'mine.md'), VALID);
        const library = createLibrary(directory, loadQuiz(directory, path.join(elsewhere, 'mine.md')));
        expect(library.list().map((quiz) => quiz.name)).toEqual(['another-one', 'mine', 'sample']);
        expect(library.load('mine').quiz.title).toBe('New');
    });

    it('loads by exact name only, never by path', () => {
        const library = createLibrary(directory);
        expect(library.load('sample').quiz.title).toBe('Test Quiz');
        for (const name of ['nope', path.join(directory, 'sample.md'), '../sample', '', null, 5]) {
            expect(() => library.load(name), String(name)).toThrow(QuizNotFoundError);
        }
        expect(() => library.load('broken')).toThrow(QuizFormatError);
    });

    it('stores a valid upload under its file name', async () => {
        const library = createLibrary(directory);
        expect(library.add('my-quiz-2.md', VALID)).toEqual({ name: 'my-quiz-2', title: 'New' });
        expect(await readFile(path.join(directory, 'my-quiz-2.md'), 'utf8')).toBe(VALID);
        expect(library.list().map((quiz) => quiz.name)).toContain('my-quiz-2');
    });

    it('refuses a bad name, an existing name, a broken quiz, local images, and a large file, and writes nothing', async () => {
        const library = createLibrary(directory);
        const before = await readdir(directory);
        for (const file of ['../evil.md', 'a/b.md', 'a\\b.md', 'C:x.md', 'My Quiz.md', '.md', 'quiz.txt', 'con.md', '-a.md', `${'a'.repeat(80)}.md`, null]) {
            expect(uploadCode(library, file, VALID), String(file)).toBe('invalid-quiz-name');
        }
        expect(uploadCode(library, 'sample.md', VALID)).toBe('quiz-exists');
        expect(uploadCode(library, 'new.md', '# New\n\nNo questions.\n')).toBe('invalid-quiz');
        expect(uploadCode(library, 'new.md', null)).toBe('invalid-quiz');
        expect(uploadCode(library, 'new.md', VALID.replace('B. Two', 'B. ![x](two.png)'))).toBe('quiz-local-images');
        expect(uploadCode(library, 'new.md', VALID + 'é'.repeat(500_000))).toBe('quiz-too-large');
        expect(await readdir(directory)).toEqual(before);
        expect(await readFile(path.join(directory, 'sample.md'), 'utf8')).toBe(await readFile(fixturePath, 'utf8'));
    });

    it('explains what is wrong with a broken quiz', () => {
        expect(() => createLibrary(directory).add('new.md', '# New\n\n# Vraag 1 - Sum\n\nWhich?\n\nA. One\nB. Two\n'))
            .toThrow(expect.objectContaining({ code: 'invalid-quiz', detail: expect.stringContaining('"Vraag 1 - Sum" needs exactly one answer marked') }));
    });
});
