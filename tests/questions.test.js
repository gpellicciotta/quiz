import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { parseQuiz, QuizFormatError } from '../src/questions.js';

const sample = await readFile(new URL('./fixtures/sample-quiz.md', import.meta.url), 'utf8');

function question(body) {
    return `# Vraag 1 - Test\n\nWhat?\n\n${body}\n`;
}

describe('parseQuiz', () => {
    it('uses the first heading as the quiz title', () => {
        expect(parseQuiz(sample).title).toBe('Test Quiz');
    });

    it('turns every heading into a slide, in order', () => {
        const kinds = parseQuiz(sample).slides.map((slide) => [slide.kind, slide.title]);
        expect(kinds).toEqual([
            ['info', 'Test Quiz'],
            ['info', 'Rules'],
            ['question', 'Vraag 1 - Japan'],
            ['question', 'Vraag 2 - Bonusvraag'],
        ]);
    });

    it('parses paragraphs and lists on info slides and drops link targets', () => {
        const rules = parseQuiz(sample).slides[1];
        expect(rules.blocks).toEqual([
            { type: 'paragraph', text: 'Intro line one continues here.' },
            { type: 'list', items: ['First rule', 'Second rule'] },
        ]);
    });

    it('parses the question text, image, answers, correct answer and extras', () => {
        const slide = parseQuiz(sample).slides[2];
        expect(slide.text).toBe('Which chain is it?');
        expect(slide.extra).toBe('since the seventies');
        expect(slide.image).toEqual({ url: 'https://example.com/bucket.png', alt: 'Bucket' });
        expect(slide.answers).toEqual([
            { letter: 'A', text: 'McDonald\'s', extra: null },
            { letter: 'B', text: 'Burger King', extra: null },
            { letter: 'C', text: 'KFC', extra: 'Kentucky for Christmas' },
            { letter: 'D', text: 'Pizza Hut', extra: null },
        ]);
        expect(slide.correct).toBe('C');
        expect(slide.source).toBe('https://example.com/kfc');
        expect(slide.points).toBe(1);
    });

    it('gives the bonus question 5 points and accepts a correct marker without a source', () => {
        const slide = parseQuiz(sample).slides[3];
        expect(slide.points).toBe(5);
        expect(slide.correct).toBe('D');
        expect(slide.source).toBeNull();
        expect(slide.image).toBeNull();
        expect(slide.answers[0].extra).toBe('not this one');
    });

    it('rejects a question without a correct answer', () => {
        expect(() => parseQuiz(question('A. a\nB. b\nC. c\nD. d'))).toThrow(QuizFormatError);
        expect(() => parseQuiz(question('A. a\nB. b\nC. c\nD. d'))).toThrow(/Vraag 1 - Test/);
    });

    it('rejects a question with two correct answers', () => {
        expect(() => parseQuiz(question('A. a (Correct)\nB. b (Correct)\nC. c\nD. d'))).toThrow(QuizFormatError);
    });

    it('rejects a question without four answers', () => {
        expect(() => parseQuiz(question('A. a (Correct)\nB. b\nC. c'))).toThrow(QuizFormatError);
    });

    it('rejects a file without questions', () => {
        expect(() => parseQuiz('# Title\n\nJust text.\n')).toThrow(QuizFormatError);
    });
});

describe('the real quiz file', () => {
    it('parses into 25 questions worth 29 points', async () => {
        const markdown = await readFile(new URL('../quizzes/kerstquiz-2026.md', import.meta.url), 'utf8');
        const questions = parseQuiz(markdown).slides.filter((slide) => slide.kind === 'question');
        expect(questions).toHaveLength(25);
        expect(questions.reduce((sum, slide) => sum + slide.points, 0)).toBe(29);
        expect(questions.at(-1).points).toBe(5);
    });
});

describe('the interface language of a quiz', () => {
    const answers = 'A. One\nB. Two (Correct)\nC. Three\nD. Four';

    it('reads a "Language:" line below the title and keeps it off the title slide', () => {
        const quiz = parseQuiz(`# Title\n\nLanguage: nl\n\nWelcome.\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`);
        expect(quiz.language).toBe('nl');
        expect(quiz.slides[0].blocks).toEqual([{ type: 'paragraph', text: 'Welcome.' }]);
    });

    it('accepts the language in any case and leaves it null when the quiz names none', () => {
        expect(parseQuiz(`# Title\nlanguage: FR\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`).language).toBe('fr');
        expect(parseQuiz(sample).language).toBeNull();
    });

    it('rejects a language the interface does not have', () => {
        const markdown = `# Title\n\nLanguage: de\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`;
        expect(() => parseQuiz(markdown)).toThrow(QuizFormatError);
        expect(() => parseQuiz(markdown)).toThrow(/en, nl, fr, it/);
    });

    it('recognizes a question heading in Dutch, English, French and Italian', () => {
        for (const heading of ['Vraag 1', 'Question 1 - Sport', 'question 2', 'Domanda 3']) {
            const quiz = parseQuiz(`# Title\n\n# ${heading}\n\nWhat?\n\n${answers}\n`);
            expect(quiz.slides[1].kind, heading).toBe('question');
        }
        expect(parseQuiz(`# Title\n\n# Questions and rules\n\nText.\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`).slides[1].kind).toBe('info');
    });
});
