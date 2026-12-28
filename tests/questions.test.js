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

    it('rejects a file without questions', () => {
        expect(() => parseQuiz('# Title\n\nJust text.\n')).toThrow(QuizFormatError);
    });
});

describe('the number of answers', () => {
    const quizWith = (answers, frontMatter = '') => parseQuiz(`${frontMatter}# Title\n\n# Vraag 1 - Count\n\nWhat?\n\n${answers.join('\n')}\n`);
    const slideOf = (quiz) => quiz.slides[1];

    it('accepts two answers', () => {
        const slide = slideOf(quizWith(['A. Yes', 'B. No (Correct)']));
        expect(slide.answers.map((answer) => answer.letter)).toEqual(['A', 'B']);
        expect(slide.correct).toBe('B');
        expect(slide.points).toBe(1);
    });

    it('accepts three answers', () => {
        const slide = slideOf(quizWith(['A. One', 'B. Two (Correct: https://example.com/two)', 'C. Three'], '---\npoints: 2\n---\n'));
        expect(slide.answers).toEqual([
            { letter: 'A', text: 'One', extra: null },
            { letter: 'B', text: 'Two', extra: null },
            { letter: 'C', text: 'Three', extra: null },
        ]);
        expect(slide.correct).toBe('B');
        expect(slide.source).toBe('https://example.com/two');
        expect(slide.points).toBe(2);
    });

    it('accepts six answers, with the correct marker on F', () => {
        const slide = slideOf(quizWith(['A. a', 'B. b', 'C. c', 'D. d', 'E. e (Extra: almost)', 'F. f (Correct)']));
        expect(slide.answers.map((answer) => answer.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(slide.answers[4]).toEqual({ letter: 'E', text: 'e', extra: 'almost' });
        expect(slide.correct).toBe('F');
        expect(slide.points).toBe(1);
    });

    it('rejects one answer, seven answers, a gap and a wrong order, naming the question and the rule', () => {
        const wrongLists = {
            'one answer': ['A. a (Correct)'],
            'seven answers': ['A. a (Correct)', 'B. b', 'C. c', 'D. d', 'E. e', 'F. f', 'G. g'],
            'a gap': ['A. a (Correct)', 'B. b', 'D. d'],
            'a wrong order': ['A. a (Correct)', 'C. c', 'B. b'],
            'no answer A': ['B. b (Correct)', 'C. c'],
        };
        for (const [name, answers] of Object.entries(wrongLists)) {
            expect(() => quizWith(answers), name).toThrow(QuizFormatError);
            expect(() => quizWith(answers), name).toThrow(/"Vraag 1 - Count" needs two to six answers, A to F in order/);
        }
    });

    it('keeps a line that starts with "E." or "F." on an info slide as ordinary text', () => {
        const quiz = parseQuiz('# Title\n\nE. Begin here.\nF. Then this.\n\n# Vraag 1\n\nWhat?\n\nA. One (Correct)\nB. Two\n');
        expect(quiz.slides[0]).toEqual({
            kind: 'info',
            title: 'Title',
            blocks: [{ type: 'paragraph', text: 'E. Begin here. F. Then this.' }],
        });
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

    it('names the christmas theme, and the sport quiz names none', async () => {
        const read = (name) => readFile(new URL(`../quizzes/${name}.md`, import.meta.url), 'utf8');
        expect(parseQuiz(await read('kerstquiz-2026')).theme).toBe('christmas');
        expect(parseQuiz(await read('sport-2026')).theme).toBeNull();
    });

    it('keeps four answers per question in both quizzes', async () => {
        for (const name of ['kerstquiz-2026', 'sport-2026']) {
            const markdown = await readFile(new URL(`../quizzes/${name}.md`, import.meta.url), 'utf8');
            const questions = parseQuiz(markdown).slides.filter((slide) => slide.kind === 'question');
            expect(questions.length, name).toBe(25);
            expect(questions.every((slide) => slide.answers.map((answer) => answer.letter).join('') === 'ABCD'), name).toBe(true);
        }
    });
});

describe('the front matter of a quiz', () => {
    const answers = 'A. One\nB. Two (Correct)\nC. Three\nD. Four';
    const body = `# Title\n\nWelcome.\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`;

    it('reads the language from the front matter and keeps it off the slides', () => {
        const quiz = parseQuiz(`---\nlanguage: nl\n---\n\n${body}`);
        expect(quiz.language).toBe('nl');
        expect(quiz.title).toBe('Title');
        expect(quiz.slides).toHaveLength(2);
        expect(quiz.slides[0].blocks).toEqual([{ type: 'paragraph', text: 'Welcome.' }]);
    });

    it('accepts quotes, comments, blank lines, any case and Windows line endings', () => {
        expect(parseQuiz(`---\n# The screens\n\nLanguage: "FR"\n---\n${body}`).language).toBe('fr');
        expect(parseQuiz(`---\r\nlanguage: 'it'  \r\n---\r\n${body}`).language).toBe('it');
    });

    it('leaves the language null without front matter or without a language', () => {
        expect(parseQuiz(sample).language).toBeNull();
        expect(parseQuiz(`---\n---\n${body}`).language).toBeNull();
    });

    it('no longer reads a "Language:" line below the title', () => {
        const quiz = parseQuiz(`# Title\n\nLanguage: nl\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`);
        expect(quiz.language).toBeNull();
        expect(quiz.slides[0].blocks).toEqual([{ type: 'paragraph', text: 'Language: nl' }]);
    });

    it('rejects a language the interface does not have', () => {
        expect(() => parseQuiz(`---\nlanguage: de\n---\n${body}`)).toThrow(QuizFormatError);
        expect(() => parseQuiz(`---\nlanguage: de\n---\n${body}`)).toThrow(/en, nl, fr, it/);
    });

    it('reads the theme from the front matter, in any case, and keeps it off the slides', () => {
        const quiz = parseQuiz(`---\nlanguage: nl\ntheme: autumn\n---\n\n${body}`);
        expect(quiz.theme).toBe('autumn');
        expect(quiz.language).toBe('nl');
        expect(quiz.slides.map((slide) => slide.title)).toEqual(['Title', 'Vraag 1']);
        expect(JSON.stringify(quiz.slides)).not.toMatch(/autumn/);
        expect(parseQuiz(`---\nTheme: "SPRING"\n---\n${body}`).theme).toBe('spring');
        for (const theme of ['plain', 'christmas', 'autumn', 'spring', 'valentine', 'underwater']) {
            expect(parseQuiz(`---\ntheme: ${theme}\n---\n${body}`).theme).toBe(theme);
        }
    });

    it('leaves the theme null without front matter or without a theme', () => {
        expect(parseQuiz(sample).theme).toBeNull();
        expect(parseQuiz(`---\nlanguage: nl\n---\n${body}`).theme).toBeNull();
    });

    it('rejects a theme that does not exist, and lists the themes', () => {
        for (const theme of ['disco', 'toString', 'snow']) {
            expect(() => parseQuiz(`---\ntheme: ${theme}\n---\n${body}`), theme).toThrow(QuizFormatError);
        }
        expect(() => parseQuiz(`---\ntheme: disco\n---\n${body}`))
            .toThrow('Unknown theme "disco"; expected one of plain, christmas, autumn, spring, valentine, underwater.');
    });

    it('rejects unknown keys, malformed lines and front matter that never closes', () => {
        expect(() => parseQuiz(`---\nlangauge: nl\n---\n${body}`)).toThrow(/Unknown front matter key "langauge"/);
        expect(() => parseQuiz(`---\njust some text\n---\n${body}`)).toThrow(/line 2/);
        expect(() => parseQuiz(`---\nlanguage: nl\n${body}`)).toThrow(/never closes|not closed/);
    });

    it('treats a "---" line further down as ordinary content', () => {
        const quiz = parseQuiz(`# Title\n\n---\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`);
        expect(quiz.language).toBeNull();
        expect(quiz.slides).toHaveLength(2);
    });
});

describe('question headings', () => {
    const answers = 'A. One\nB. Two (Correct)\nC. Three\nD. Four';

    it('recognizes a question heading in Dutch, English, French and Italian', () => {
        for (const heading of ['Vraag 1', 'Question 1 - Sport', 'question 2', 'Domanda 3']) {
            const quiz = parseQuiz(`# Title\n\n# ${heading}\n\nWhat?\n\n${answers}\n`);
            expect(quiz.slides[1].kind, heading).toBe('question');
        }
        expect(parseQuiz(`# Title\n\n# Questions and rules\n\nText.\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`).slides[1].kind).toBe('info');
    });
});

describe('points per question', () => {
    const answers = 'A. One\nB. Two (Correct)\nC. Three\nD. Four';
    const quizWith = (frontMatter, headings) => {
        const questions = headings.map((heading) => `# ${heading}\n\nWhat?\n\n${answers}\n`).join('\n');
        return parseQuiz(`${frontMatter}# Title\n\n${questions}`);
    };
    const pointsOf = (quiz) => quiz.slides.filter((slide) => slide.kind === 'question').map((slide) => slide.points);

    it('gives every question 1 point by default', () => {
        expect(pointsOf(quizWith('', ['Vraag 1', 'Vraag 2']))).toEqual([1, 1]);
    });

    it('takes the points of every question from the front matter', () => {
        expect(pointsOf(quizWith('---\npoints: 2\n---\n', ['Vraag 1', 'Vraag 2']))).toEqual([2, 2]);
    });

    it('lets a question override the points in its heading and keeps the marker off the title', () => {
        const quiz = quizWith('---\npoints: 2\n---\n', ['Vraag 1', 'Vraag 2 - Final (Points: 10)', 'Question 3 (points:3)']);
        expect(pointsOf(quiz)).toEqual([2, 10, 3]);
        expect(quiz.slides.map((slide) => slide.title)).toEqual(['Title', 'Vraag 1', 'Vraag 2 - Final', 'Question 3']);
    });

    it('gives a heading with the word bonus no extra points', () => {
        expect(pointsOf(quizWith('---\npoints: 2\n---\n', ['Vraag 1 - Bonusvraag', 'Vraag 2 - Bonus (Points: 4)']))).toEqual([2, 4]);
    });

    it('rejects points that are not a whole number from 1 to 100', () => {
        for (const value of ['0', '-1', '1.5', 'many', '101']) {
            expect(() => quizWith(`---\npoints: ${value}\n---\n`, ['Vraag 1']), value).toThrow(/points/i);
            expect(() => quizWith('', [`Vraag 1 (Points: ${value})`]), value).toThrow(QuizFormatError);
        }
    });

    it('ignores a points marker on an info slide heading', () => {
        const quiz = parseQuiz(`# Title (Points: 3)\n\n# Vraag 1\n\nWhat?\n\n${answers}\n`);
        expect(quiz.title).toBe('Title (Points: 3)');
    });
});

describe('image references', () => {
    const answers = 'A. One\nB. Two (Correct)';
    const imageOf = (reference) => parseQuiz(`# Title\n\n# Vraag 1 - Flag\n\nWhat?\n\n![A flag](${reference})\n\n${answers}\n`).slides[1].image;

    it('turns a file name into the address of that file in the media folder', () => {
        expect(imageOf('flag-be.svg')).toEqual({ url: '/media/flag-be.svg', alt: 'A flag' });
        expect(imageOf(' sign_a1.jpeg ')).toEqual({ url: '/media/sign_a1.jpeg', alt: 'A flag' });
    });

    it('keeps an http or https address as it is', () => {
        expect(imageOf('https://example.com/a/flag.png')).toEqual({ url: 'https://example.com/a/flag.png', alt: 'A flag' });
        expect(imageOf('http://example.com/flag')).toEqual({ url: 'http://example.com/flag', alt: 'A flag' });
    });

    it('rejects a folder, another scheme, or a name outside the file name rule, naming the question', () => {
        const refused = ['img/flag.png', 'img\\flag.png', '../flag.png', '/media/flag.png', 'file:flag.png', 'file:///c:/flag.png',
            'data:image/png;base64,AAAA', 'C:\\flag.png', 'Flag.png', 'flag.txt', '.flag.png', 'my flag.png'];
        for (const reference of refused) {
            expect(() => imageOf(reference), reference).toThrow(QuizFormatError);
            expect(() => imageOf(reference), reference).toThrow(/Question "Vraag 1 - Flag"/);
        }
    });
});

describe('image answers', () => {
    const slideOf = (answers) => parseQuiz(`# Title\n\n# Vraag 1 - Flags\n\nWhich flag?\n\n${answers.join('\n')}\n`).slides[1];

    it('parse an answer that is one image into an empty text and the image', () => {
        const slide = slideOf(['A. ![Three vertical bands](flag-be.svg)', 'B. ![A red disc](https://example.com/jp.png) (Correct)']);
        expect(slide.answers).toEqual([
            { letter: 'A', text: '', image: { url: '/media/flag-be.svg', alt: 'Three vertical bands' }, extra: null },
            { letter: 'B', text: '', image: { url: 'https://example.com/jp.png', alt: 'A red disc' }, extra: null },
        ]);
        expect(slide.correct).toBe('B');
        expect(slide.source).toBeNull();
    });

    it('keep the correct marker, its source, and the extra text after an image', () => {
        const slide = slideOf(['A. ![A flag](flag-de.svg)', 'B. ![A flag](flag-be.svg) (Correct: https://example.com/be) (Extra: black, yellow, red)']);
        expect(slide.answers[1]).toEqual({ letter: 'B', text: '', image: { url: '/media/flag-be.svg', alt: 'A flag' }, extra: 'black, yellow, red' });
        expect(slide.correct).toBe('B');
        expect(slide.source).toBe('https://example.com/be');
    });

    it('keep text next to the image as the answer text', () => {
        const slide = slideOf(['A. ![A flag](flag-be.svg) Belgium (Correct)', 'B. Germany ![A flag](flag-de.svg)']);
        expect(slide.answers[0]).toEqual({ letter: 'A', text: 'Belgium', image: { url: '/media/flag-be.svg', alt: 'A flag' }, extra: null });
        expect(slide.answers[1]).toEqual({ letter: 'B', text: 'Germany', image: { url: '/media/flag-de.svg', alt: 'A flag' }, extra: null });
    });

    it('mix text answers and image answers, with no image key on a text answer', () => {
        const slide = slideOf(['A. Belgium (Correct)', 'B. ![A flag](flag-de.svg)', 'C. France']);
        expect(slide.answers[0]).toEqual({ letter: 'A', text: 'Belgium', extra: null });
        expect(slide.answers[1].image).toEqual({ url: '/media/flag-de.svg', alt: 'A flag' });
        expect(Object.hasOwn(slide.answers[2], 'image')).toBe(false);
    });

    it('reject an answer with neither text nor image, naming the question and the letter', () => {
        for (const answer of ['B. (Correct)', 'B. (Extra: nothing)', 'B. (Correct) (Extra: x)']) {
            const answers = answer.includes('Correct') ? ['A. One', answer] : ['A. One (Correct)', answer];
            expect(() => slideOf(answers), answer).toThrow(QuizFormatError);
            expect(() => slideOf(answers), answer).toThrow('Question "Vraag 1 - Flags" has an empty answer B.');
        }
    });

    it('reject an invalid image reference or two images, naming the question and the letter', () => {
        for (const answer of ['B. ![A flag](img/flag.png)', 'B. ![A flag](Flag.png)', 'B. ![A flag](a.svg) ![A flag](b.svg)']) {
            expect(() => slideOf(['A. One (Correct)', answer]), answer).toThrow(QuizFormatError);
            expect(() => slideOf(['A. One (Correct)', answer]), answer).toThrow(/Question "Vraag 1 - Flags" answer B /);
        }
    });
});

describe('the time limit of a quiz', () => {
    const withLimit = (value) => parseQuiz(`---\ntime-limit: ${value}\n---\n\n# Quiz\n\n# Vraag 1\n\nWhich?\n\nA. One (Correct)\nB. Two\n`);

    it('reads whole seconds from 5 to 600', () => {
        expect([5, 30, 600].map((value) => withLimit(value).timeLimit)).toEqual([5, 30, 600]);
    });

    it('is null without the key', () => {
        expect(parseQuiz('# Quiz\n\n# Vraag 1\n\nWhich?\n\nA. One (Correct)\nB. Two\n').timeLimit).toBeNull();
    });

    it('rejects any other value and names the range', () => {
        for (const value of ['0', '4', '601', '12.5', '-5', 'soon', '']) {
            expect(() => withLimit(value), value).toThrow(/time limit.*5 to 600/i);
        }
    });
});
