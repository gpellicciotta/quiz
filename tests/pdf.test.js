import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BrowserError, findBrowser, ImageError, loadImages } from '../src/pdf.js';
import { renderDocument } from '../src/pdf-document.js';
import { parseQuiz } from '../src/questions.js';

const fixture = await readFile(fileURLToPath(new URL('./fixtures/sample-quiz.md', import.meta.url)), 'utf8');
const quiz = parseQuiz(fixture);
const images = new Map([['https://example.com/bucket.png', 'data:image/png;base64,QUJD']]);
const render = (kind, extra = {}) => renderDocument({ quiz, kind, language: 'nl', images, ...extra });

describe('renderDocument', () => {
    it('gives every question one page in the questions document and leaves out the info slides', () => {
        const html = render('questions');
        expect(html.match(/<section class="page"/g)).toHaveLength(2);
        expect(html).toContain('Which chain is it?');
        expect(html).toContain('5 punten');
        expect(html).not.toContain('First rule');
    });

    it('reveals nothing about the answers in the questions document', () => {
        const html = render('questions');
        expect(html).toContain('Burger King');
        for (const secret of ['since the seventies', 'Kentucky for Christmas', 'not this one', 'example.com/kfc', 'Antwoorden']) {
            expect(html, secret).not.toContain(secret);
        }
    });

    it('does not change the questions document when another answer is correct', () => {
        const other = structuredClone(quiz);
        for (const slide of other.slides.filter((candidate) => candidate.kind === 'question')) {
            slide.correct = 'A';
        }
        expect(render('questions', { quiz: other })).toBe(render('questions'));
    });

    it('lists only the correct answer and its explanation per question in the answers document', () => {
        const html = render('answers');
        expect(html).not.toContain('class="page"');
        expect(html.match(/<tr>/g)).toHaveLength(2);
        for (const detail of ['Antwoorden', 'Vraag 1 - Japan', '5 punten', '>C<', 'KFC', '– Kentucky for Christmas · since the seventies', '>D<', 'Four']) {
            expect(html, detail).toContain(detail);
        }
        for (const clutter of ['Which chain is it?', 'Burger King', 'not this one', 'https://example.com/kfc', 'data:image', 'First rule']) {
            expect(html, clutter).not.toContain(clutter);
        }
    });

    it('shows the picture of a correct image answer in the answers document', () => {
        const flags = parseQuiz('# Q\n\n# Vraag 1\n\nWhich?\n\nA. ![x](https://example.com/bucket.png) (Correct)\nB. No\n');
        expect(render('answers', { quiz: flags })).toContain('src="data:image/png;base64,QUJD"');
    });

    it('embeds the images and escapes the text of the quiz', () => {
        expect(render('questions')).toContain('src="data:image/png;base64,QUJD" alt="Bucket"');
        const hostile = parseQuiz('# <b>Quiz</b>\n\n# Vraag 1\n\nIs 1 < 2 & "so"?\n\nA. <script>x</script> (Correct)\nB. No\n');
        expect(render('questions', { quiz: hostile })).toContain('Is 1 &lt; 2 &amp; &quot;so&quot;?');
        for (const kind of ['questions', 'answers']) {
            const html = render(kind, { quiz: hostile });
            expect(html, kind).not.toContain('<script>x');
            expect(html, kind).not.toContain('<b>Quiz');
        }
    });
});

describe('loadImages', () => {
    let directory;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-pdf-'));
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    const questionWith = (reference) => parseQuiz(`# Q\n\n# Vraag 1\n\nWhich?\n\n![x](${reference})\n\nA. ![y](${reference}) (Correct)\nB. No\n`);

    it('reads local images of questions and answers from the media folder', async () => {
        await writeFile(path.join(directory, 'be.svg'), '<svg/>');
        const loaded = await loadImages(questionWith('be.svg'), directory);
        expect([...loaded]).toEqual([['/media/be.svg', `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`]]);
    });

    it('downloads a remote image once', async () => {
        const requests = [];
        const fetchImage = async (url) => {
            requests.push(url);
            return new Response('png', { headers: { 'Content-Type': 'image/png; charset=binary' } });
        };
        const loaded = await loadImages(questionWith('https://example.com/a.png'), null, fetchImage);
        expect(requests).toEqual(['https://example.com/a.png']);
        expect(loaded.get('https://example.com/a.png')).toBe('data:image/png;base64,cG5n');
    });

    it('names a remote image that cannot be used', async () => {
        const answers = [
            async () => new Response('gone', { status: 404 }),
            async () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
            async () => {
                throw new TypeError('fetch failed');
            },
        ];
        for (const fetchImage of answers) {
            const loading = loadImages(questionWith('https://example.com/a.png'), null, fetchImage);
            await expect(loading).rejects.toThrow(ImageError);
            await expect(loading).rejects.toThrow('https://example.com/a.png');
        }
    });
});

describe('findBrowser', () => {
    it('takes the first installed browser', () => {
        expect(findBrowser(null, { candidates: ['/no', '/chrome', '/edge'], exists: (file) => file !== '/no' })).toBe('/chrome');
    });

    it('prefers the browser that the user names, and fails when it is missing', () => {
        expect(findBrowser('/mine', { candidates: ['/chrome'], exists: () => true })).toBe('/mine');
        expect(() => findBrowser('/mine', { candidates: ['/chrome'], exists: (file) => file === '/chrome' })).toThrow(BrowserError);
    });

    it('explains the --browser option when no browser is installed', () => {
        expect(() => findBrowser(null, { candidates: ['/chrome'], exists: () => false })).toThrow('--browser');
    });
});
