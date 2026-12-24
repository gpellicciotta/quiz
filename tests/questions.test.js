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
