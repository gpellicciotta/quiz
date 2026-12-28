import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger.js';
import { parseQuiz } from '../src/questions.js';
import { createLibrary, loadQuiz } from '../src/quizzes.js';
import { createQuizServer } from '../src/server.js';

const sample = await readFile(new URL('./fixtures/sample-quiz.md', import.meta.url), 'utf8');
const quiz = parseQuiz(sample);
const PIN = '4321';
const silent = { write: () => {} };

let directory;
let statePath;
let quizServer;
let baseUrl;
let streams;

async function startServer(options = {}) {
    quizServer = createQuizServer({
        quiz,
        statePath,
        moderatorPin: PIN,
        logger: createLogger({ stdout: silent, stderr: silent }),
        ...options,
    });
    const port = await quizServer.start({ port: 0, host: '127.0.0.1', publicHost: '127.0.0.1' });
    baseUrl = `http://127.0.0.1:${port}`;
}

async function post(pathname, body) {
    const response = await fetch(baseUrl + pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
}

function moderate(action, extra = {}) {
    return post('/api/moderator', { pin: PIN, action, ...extra });
}

async function join(name) {
    const code = quizServer.game.code;
    const result = await post('/api/join', { code, name });
    expect(result.status).toBe(200);
    return result.body;
}

// Opens a server-sent event stream and returns a reader for its JSON messages.
async function openEvents(query) {
    const controller = new AbortController();
    const response = await fetch(`${baseUrl}/api/events?${query}`, { signal: controller.signal });
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    async function next() {
        for (;;) {
            const end = buffer.indexOf('\n\n');
            if (end >= 0) {
                const block = buffer.slice(0, end);
                buffer = buffer.slice(end + 2);
                const data = block.split('\n').filter((line) => line.startsWith('data: ')).map((line) => line.slice(6));
                if (data.length > 0) {
                    return JSON.parse(data.join('\n'));
                }
                continue;
            }
            const { value, done } = await reader.read();
            if (done) {
                throw new Error('Event stream ended');
            }
            buffer += decoder.decode(value, { stream: true });
        }
    }

    const stream = { next, close: () => controller.abort(), contentType: response.headers.get('content-type') };
    streams.push(stream);
    return stream;
}

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-test-'));
    statePath = path.join(directory, 'state.json');
    streams = [];
    await startServer();
});

afterEach(async () => {
    for (const stream of streams) {
        stream.close();
    }
    await quizServer.stop();
    await rm(directory, { recursive: true, force: true });
});

describe('static content', () => {
    it('serves the three pages and their assets', async () => {
        for (const pathname of ['/', '/presenter', '/moderator']) {
            const response = await fetch(baseUrl + pathname);
            expect(response.status, pathname).toBe(200);
            expect(response.headers.get('content-type'), pathname).toMatch(/^text\/html/);
        }
        const assets = {
            '/assets/app.css': /^text\/css/,
            '/assets/common.js': /javascript/,
            '/assets/player.js': /javascript/,
            '/assets/presenter.js': /javascript/,
            '/assets/moderator.js': /javascript/,
            '/assets/theme.css': /^text\/css/,
            '/assets/themes.js': /javascript/,
            '/assets/effects.js': /javascript/,
            '/assets/i18n.js': /javascript/,
            '/assets/lang-en.js': /javascript/,
            '/assets/lang-nl.js': /javascript/,
            '/assets/lang-fr.js': /javascript/,
            '/assets/lang-it.js': /javascript/,
        };
        for (const [pathname, type] of Object.entries(assets)) {
            const response = await fetch(baseUrl + pathname);
            expect(response.status, pathname).toBe(200);
            expect(response.headers.get('content-type'), pathname).toMatch(type);
        }
    });

    it('serves the pages and the views in English by default', async () => {
        for (const pathname of ['/', '/presenter', '/moderator']) {
            expect(await (await fetch(baseUrl + pathname)).text(), pathname).toContain('<html lang="en"');
        }
        const presenter = await openEvents('role=presenter');
        expect((await presenter.next()).language).toBe('en');
        const stranger = await openEvents('role=player&token=nope');
        expect(await stranger.next()).toEqual({ role: 'player', stage: 'unknown', language: 'en', theme: 'plain' });
    });

    it('serves the pages and the views in the language of the game', async () => {
        await quizServer.stop();
        await startServer({ language: 'fr' });
        for (const pathname of ['/', '/presenter', '/moderator']) {
            expect(await (await fetch(baseUrl + pathname)).text(), pathname).toContain('<html lang="fr"');
        }
        const moderator = await openEvents(`role=moderator&pin=${PIN}`);
        expect((await moderator.next()).language).toBe('fr');
        const intruder = await openEvents('role=moderator&pin=0000');
        expect(await intruder.next()).toEqual({ role: 'moderator', stage: 'unauthorized', language: 'fr', theme: 'plain' });
    });

    it('serves the pages and the views in the plain theme by default', async () => {
        for (const pathname of ['/', '/presenter', '/moderator']) {
            const page = await (await fetch(baseUrl + pathname)).text();
            expect(page, pathname).toContain('<html lang="en" data-theme="plain"');
            expect(page, pathname).not.toMatch(/snow|night-sky|\{\{/);
        }
        expect(quizServer.theme).toBe('plain');
        expect((await (await openEvents('role=presenter')).next()).theme).toBe('plain');
        expect((await (await openEvents(`role=moderator&pin=${PIN}`)).next()).theme).toBe('plain');
        const { token } = await join('Ann');
        expect((await (await openEvents(`role=player&token=${token}`)).next()).theme).toBe('plain');
    });

    it('serves the pages and the views in the theme of the game', async () => {
        await quizServer.stop();
        await startServer({ theme: 'autumn' });
        for (const pathname of ['/', '/presenter', '/moderator']) {
            expect(await (await fetch(baseUrl + pathname)).text(), pathname).toContain('<html lang="en" data-theme="autumn"');
        }
        expect(quizServer.theme).toBe('autumn');
        expect((await (await openEvents('role=presenter')).next()).theme).toBe('autumn');
        expect((await (await openEvents(`role=moderator&pin=${PIN}`)).next()).theme).toBe('autumn');
        expect(await (await openEvents('role=player&token=nope')).next()).toEqual({ role: 'player', stage: 'unknown', language: 'en', theme: 'autumn' });
        expect(await (await openEvents('role=moderator&pin=0000')).next()).toEqual({ role: 'moderator', stage: 'unauthorized', language: 'en', theme: 'autumn' });
    });

    it('shows the effect of a theme on the presenter and player pages only', async () => {
        expect(await (await fetch(`${baseUrl}/presenter`)).text()).toContain('<body data-effects>');
        expect(await (await fetch(`${baseUrl}/`)).text()).toContain('<body data-effects>');
        expect(await (await fetch(`${baseUrl}/moderator`)).text()).toContain('<body>');
    });

    it('serves the theme modules as plain JavaScript, and the snow script no longer', async () => {
        const themes = await (await fetch(`${baseUrl}/assets/themes.js`)).text();
        expect(themes).toContain('christmas');
        expect(themes).not.toMatch(/document\.|window\./);
        const effects = await (await fetch(`${baseUrl}/assets/effects.js`)).text();
        expect(effects).toContain('effect-layer');
        expect(effects).toContain('prefers-reduced-motion');
        expect(effects).not.toMatch(/<\/?script>/);
        expect((await fetch(`${baseUrl}/assets/snow.js`)).status).toBe(404);
    });

    it('serves a QR code for the join address', async () => {
        const response = await fetch(`${baseUrl}/qr.svg`);
        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toMatch(/^image\/svg\+xml/);
        expect(await response.text()).toContain('<svg');
    });

    it('answers 404 for unknown paths and for paths outside the asset directory', async () => {
        for (const pathname of ['/nope', '/assets/missing.js', '/assets/..%2Fserver.js', '/assets/%2e%2e/cli.js']) {
            const response = await fetch(baseUrl + pathname);
            expect(response.status, pathname).toBe(404);
        }
    });
});

describe('registration', () => {
    it('shows the join details and the registered players on the presenter screen', async () => {
        const presenter = await openEvents('role=presenter');
        expect(presenter.contentType).toMatch(/^text\/event-stream/);
        const lobby = await presenter.next();
        expect(lobby).toMatchObject({ role: 'presenter', stage: 'lobby', quizTitle: 'Test Quiz', players: [] });
        expect(lobby.code).toMatch(/^[A-Z]{4}$/);
        expect(lobby.joinUrl).toBe(`${baseUrl}/?code=${lobby.code}`);

        await join('Ann');
        expect((await presenter.next()).players.map((player) => player.name)).toEqual(['Ann']);
    });

    it('rejects a wrong code and a duplicate name', async () => {
        expect(await post('/api/join', { code: 'nope', name: 'Ann' })).toEqual({ status: 403, body: { error: 'wrong-code' } });
        await join('Ann');
        const duplicate = await post('/api/join', { code: quizServer.game.code, name: 'ANN' });
        expect(duplicate).toEqual({ status: 409, body: { error: 'name-taken' } });
    });

    it('closes when the moderator starts the quiz', async () => {
        await join('Ann');
        expect((await moderate('next', { expected: 'start' })).status).toBe(200);
        const late = await post('/api/join', { code: quizServer.game.code, name: 'Bob' });
        expect(late).toEqual({ status: 409, body: { error: 'registration-closed' } });
    });

    it('tells a player with an unknown token to register again', async () => {
        const player = await openEvents('role=player&token=unknown');
        expect(await player.next()).toEqual({ role: 'player', stage: 'unknown', language: 'en', theme: 'plain' });
    });
});

describe('media files', () => {
    const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1"><rect width="2" height="1"/></svg>';
    const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02]);
    let mediaDirectory;

    beforeEach(async () => {
        mediaDirectory = path.join(directory, 'media');
        await mkdir(path.join(mediaDirectory, 'nested'), { recursive: true });
        await mkdir(path.join(mediaDirectory, 'folder.png'));
        await writeFile(path.join(mediaDirectory, 'flag-be.svg'), SVG);
        await writeFile(path.join(mediaDirectory, 'sign_a1.png'), PNG);
        await writeFile(path.join(mediaDirectory, 'notes.txt'), 'notes');
        await writeFile(path.join(mediaDirectory, 'nested', 'deep.png'), PNG);
        await writeFile(path.join(directory, 'secret.png'), PNG);
        await quizServer.stop();
        await startServer({ mediaDirectory });
    });

    it('serves SVG and PNG files from the media folder with their content type', async () => {
        const svg = await fetch(`${baseUrl}/media/flag-be.svg`);
        expect(svg.status).toBe(200);
        expect(svg.headers.get('content-type')).toBe('image/svg+xml');
        expect(svg.headers.get('x-content-type-options')).toBe('nosniff');
        expect(svg.headers.get('content-security-policy')).toMatch(/default-src 'none'/);
        expect(svg.headers.get('content-security-policy')).toMatch(/sandbox/);
        expect(await svg.text()).toBe(SVG);

        const png = await fetch(`${baseUrl}/media/sign_a1.png`);
        expect(png.status).toBe(200);
        expect(png.headers.get('content-type')).toBe('image/png');
        expect(png.headers.get('x-content-type-options')).toBe('nosniff');
        expect(Buffer.from(await png.arrayBuffer())).toEqual(PNG);
    });

    it('serves nothing outside the folder, in a subfolder, or with another name or extension', async () => {
        const refused = [
            '/media/..%2Fsecret.png',
            '/media/..%5Csecret.png',
            '/media/%2E%2E%2Fsecret.png',
            '/media/nested/deep.png',
            '/media/nested%2Fdeep.png',
            '/media/notes.txt',
            '/media/folder.png',
            '/media/missing.png',
            '/media/Flag-BE.svg',
            '/media/.flag-be.svg',
            '/media/',
            '/media',
        ];
        for (const pathname of refused) {
            const response = await fetch(baseUrl + pathname);
            expect(response.status, pathname).toBe(404);
            expect(await response.json(), pathname).toEqual({ error: 'not-found' });
        }
    });
});

describe('a quiz without media', () => {
    it('returns 404 for every media file', async () => {
        await writeFile(path.join(directory, 'x.png'), 'png');
        const response = await fetch(`${baseUrl}/media/x.png`);
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: 'not-found' });
    });
});

describe('moderator', () => {
    it('needs the PIN for every action and for the event stream', async () => {
        await join('Ann');
        expect(await post('/api/moderator', { pin: '0000', action: 'next' })).toEqual({ status: 403, body: { error: 'wrong-pin' } });
        expect(quizServer.game.stage).toBe('lobby');
        expect((await moderate('check')).status).toBe(200);

        const intruder = await openEvents('role=moderator&pin=0000');
        expect(await intruder.next()).toEqual({ role: 'moderator', stage: 'unauthorized', language: 'en', theme: 'plain' });
    });

    it('cannot start without players or skip a phase by tapping twice', async () => {
        expect(await moderate('next')).toEqual({ status: 409, body: { error: 'no-players' } });
        await join('Ann');
        await moderate('next', { expected: 'start' });
        expect(await moderate('next', { expected: 'start' })).toEqual({ status: 409, body: { error: 'out-of-sync' } });
    });

    it('can remove a player before the start and reset the game', async () => {
        const ann = await join('Ann');
        await join('Bob');
        expect((await moderate('remove', { playerId: ann.playerId })).status).toBe(200);
        expect(quizServer.game.players.map((player) => player.name)).toEqual(['Bob']);

        const oldCode = quizServer.game.code;
        await moderate('next');
        expect((await moderate('reset')).status).toBe(200);
        expect(quizServer.game).toMatchObject({ stage: 'lobby', players: [] });
        expect(quizServer.game.code).not.toBe(oldCode);
    });

    it('rejects unknown actions and malformed requests', async () => {
        expect(await moderate('dance')).toEqual({ status: 400, body: { error: 'unknown-action' } });
        const response = await fetch(`${baseUrl}/api/join`, { method: 'POST', body: '{not json' });
        expect(response.status).toBe(400);
    });
});

describe('playing a question', () => {
    it('opens, collects answers, closes and grades without leaking the answer early', async () => {
        const ann = await join('Ann');
        const bob = await join('Bob');
        const presenter = await openEvents('role=presenter');
        const annEvents = await openEvents(`role=player&token=${ann.token}`);
        const moderator = await openEvents(`role=moderator&pin=${PIN}`);
        await presenter.next();
        await annEvents.next();
        expect(await moderator.next()).toMatchObject({ stage: 'lobby', nextAction: 'start' });

        // Start on the title slide, move to the rules slide, then show the first question.
        for (let i = 0; i < 2; i++) {
            await moderate('next');
            await presenter.next();
            await annEvents.next();
            await moderator.next();
        }
        await moderate('next');
        expect((await presenter.next()).slide).toMatchObject({ kind: 'question', phase: 'show' });
        expect((await annEvents.next()).slide.phase).toBe('show');
        expect(await moderator.next()).toMatchObject({ nextAction: 'open' });

        const early = await post('/api/answer', { token: ann.token, answer: 'C' });
        expect(early).toEqual({ status: 409, body: { error: 'answers-closed' } });

        await moderate('next', { expected: 'open' });
        expect((await presenter.next()).slide.phase).toBe('open');
        await annEvents.next();
        await moderator.next();

        expect((await post('/api/answer', { token: ann.token, answer: 'C' })).status).toBe(200);
        const open = await presenter.next();
        expect(open.players.find((player) => player.name === 'Ann').answered).toBe(true);
        expect(JSON.stringify(open)).not.toMatch(/correct/i);
        const annOpen = await annEvents.next();
        expect(annOpen.slide.myAnswer).toBe('C');
        expect(JSON.stringify(annOpen)).not.toMatch(/correct/i);
        expect(await moderator.next()).toMatchObject({ answeredCount: 1, nextAction: 'close' });

        expect((await post('/api/answer', { token: bob.token, answer: 'A' })).status).toBe(200);
        await presenter.next();
        await moderator.next();

        await moderate('next', { expected: 'close' });
        const closed = await presenter.next();
        expect(closed.slide).toMatchObject({ phase: 'closed', correct: 'C' });
        expect(closed.players.map((player) => [player.name, player.score])).toEqual([['Ann', 1], ['Bob', 0]]);
        expect(await annEvents.next()).toMatchObject({ me: { score: 1, rank: 1 }, slide: { correct: 'C', gained: 1 } });
        expect(JSON.stringify(await moderator.next())).not.toMatch(/"correct"/);
    });

    it('accepts letter F on a six-answer question and shows six answers to the player', async () => {
        const six = {
            kind: 'question',
            title: 'Six answers',
            text: 'Which one?',
            image: null,
            points: 1,
            correct: 'E',
            extra: null,
            answers: 'ABCDEF'.split('').map((letter) => ({ letter, text: `Answer ${letter}`, extra: null })),
        };
        await quizServer.stop();
        await startServer({ quiz: { ...quiz, slides: [six] }, newGame: true });
        const ann = await join('Ann');
        await moderate('next', { expected: 'start' });
        await moderate('next', { expected: 'open' });

        expect(await post('/api/answer', { token: ann.token, answer: 'F' })).toEqual({ status: 200, body: { ok: true } });
        const view = await (await openEvents(`role=player&token=${ann.token}`)).next();
        expect(view.slide.answers.map((answer) => answer.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(view.slide.myAnswer).toBe('F');
        expect(await post('/api/answer', { token: ann.token, answer: 'G' })).toEqual({ status: 400, body: { error: 'invalid-answer' } });
    });

    it('rejects answers from unknown players', async () => {
        expect(await post('/api/answer', { token: 'nope', answer: 'A' })).toEqual({ status: 403, body: { error: 'unknown-player' } });
    });
});

describe('persistence', () => {
    it('resumes the saved game after a restart', async () => {
        const ann = await join('Ann');
        for (let i = 0; i < 4; i++) {
            await moderate('next');
        }
        await post('/api/answer', { token: ann.token, answer: 'C' });
        await moderate('next');
        const code = quizServer.game.code;

        await quizServer.stop();
        await startServer();

        expect(quizServer.resumed).toBe(true);
        expect(quizServer.game).toMatchObject({ code, stage: 'running', slideIndex: 2, questionPhase: 'closed' });
        const player = await openEvents(`role=player&token=${ann.token}`);
        expect(await player.next()).toMatchObject({ stage: 'running', me: { name: 'Ann', score: 1 } });
    });

    it('starts fresh when asked for a new game or when the questions changed', async () => {
        await join('Ann');
        await quizServer.stop();
        await startServer({ newGame: true });
        expect(quizServer.resumed).toBe(false);
        expect(quizServer.game.players).toEqual([]);

        await join('Bob');
        await quizServer.stop();
        const changed = { ...quiz, slides: quiz.slides.slice(0, 3) };
        await startServer({ quiz: changed });
        expect(quizServer.resumed).toBe(false);
        expect(quizServer.game.players).toEqual([]);
    });
});

describe('a quiz with a local image', () => {
    it('sends the media address of the image in the views and serves the file there', async () => {
        const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2"/></svg>';
        await writeFile(path.join(directory, 'flags.md'), '# Flags\n\n# Vraag 1 - Belgium\n\nWhich flag?\n\n![A flag](flag-be.svg)\n\nA. Belgium (Correct)\nB. Germany\n');
        await mkdir(path.join(directory, 'flags'));
        await writeFile(path.join(directory, 'flags', 'flag-be.svg'), SVG);
        const loaded = loadQuiz(directory, 'flags');
        await quizServer.stop();
        await startServer({ quiz: loaded.quiz, mediaDirectory: loaded.mediaDirectory, newGame: true });
        const ann = await join('Ann');
        await moderate('next', { expected: 'start' });
        await moderate('next');

        const presenter = await (await openEvents('role=presenter')).next();
        const player = await (await openEvents(`role=player&token=${ann.token}`)).next();
        expect(presenter.slide).toMatchObject({ kind: 'question', image: { url: '/media/flag-be.svg', alt: 'A flag' } });
        expect(player.slide.image).toEqual({ url: '/media/flag-be.svg', alt: 'A flag' });

        const image = await fetch(baseUrl + presenter.slide.image.url);
        expect(image.status).toBe(200);
        expect(image.headers.get('content-type')).toBe('image/svg+xml');
        expect(await image.text()).toBe(SVG);
    });
});

describe('the time limit', () => {
    const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

    async function restart(options) {
        await quizServer.stop();
        await startServer(options);
    }

    // Reads presenter views until one has the phase, and returns it.
    async function viewInPhase(stream, phase) {
        for (;;) {
            const view = await stream.next();
            if (view.slide?.phase === phase) {
                return view;
            }
        }
    }

    async function openFirstQuestion() {
        const player = await join('Ann');
        for (const expected of ['start', 'next', 'next', 'open']) {
            expect((await moderate('next', { expected })).status, expected).toBe(200);
        }
        return player;
    }

    it('closes an open question by itself and tells the presenter how long it takes', async () => {
        await restart({ timeLimit: 0.4 });
        const presenter = await openEvents('role=presenter');
        const { token } = await openFirstQuestion();
        const open = await viewInPhase(presenter, 'open');
        expect(open.remainingMs).toBeGreaterThan(0);
        expect(open.remainingMs).toBeLessThanOrEqual(400);
        expect(open.slide).not.toHaveProperty('correct');
        expect((await post('/api/answer', { token, answer: 'C' })).status).toBe(200);

        const closed = await viewInPhase(presenter, 'closed');
        expect(closed.slide.correct).toBe('C');
        expect(closed.players[0].score).toBe(1);
        expect(closed).not.toHaveProperty('remainingMs');
        expect((await moderate('next', { expected: 'close' })).body.error).toBe('out-of-sync');
        expect((await post('/api/answer', { token, answer: 'A' })).body.error).toBe('answers-closed');
        expect(JSON.parse(await readFile(statePath, 'utf8')).game.questionPhase).toBe('closed');
    });

    it('leaves no timer behind after a manual close, a new game, or a stop', async () => {
        await restart({ timeLimit: 0.4 });
        await openFirstQuestion();
        await moderate('next', { expected: 'close' });
        await moderate('next', { expected: 'next' });
        await wait(500);
        expect(quizServer.game.questionPhase).toBe('show');

        await moderate('next', { expected: 'open' });
        await moderate('reset');
        await wait(500);
        expect(quizServer.game.stage).toBe('lobby');

        await openFirstQuestion();
        await quizServer.stop();
        await wait(500);
        expect(quizServer.game.questionPhase).toBe('open');
    });

    it('keeps the deadline over a restart and closes a question that expired meanwhile', async () => {
        await restart({ timeLimit: 60 });
        await openFirstQuestion();
        const { closesAt } = quizServer.game;
        await restart({ timeLimit: 60 });
        expect(quizServer.resumed).toBe(true);
        expect(quizServer.game).toMatchObject({ questionPhase: 'open', closesAt });
        const presenter = await openEvents('role=presenter');
        expect((await presenter.next()).remainingMs).toBeLessThanOrEqual(60_000);

        await quizServer.stop();
        const saved = JSON.parse(await readFile(statePath, 'utf8'));
        saved.game.closesAt = Date.now() - 1000;
        await writeFile(statePath, JSON.stringify(saved));
        await startServer({ timeLimit: 60 });
        expect(quizServer.game).toMatchObject({ questionPhase: 'closed', closesAt: null });
    });

    it('drops a saved deadline when the server restarts without a limit', async () => {
        await restart({ timeLimit: 60 });
        await openFirstQuestion();
        await restart({});
        expect(quizServer.game).toMatchObject({ questionPhase: 'open', closesAt: null });
    });
});

describe('going back to the previous question', () => {
    it('reopens it for every screen, resumes after a restart, and corrects the ranking', async () => {
        const ann = await join('Ann');
        const bob = await join('Bob');
        const answer = (player, letter) => post('/api/answer', { token: player.token, answer: letter });
        const steps = async (...actions) => {
            for (const expected of actions) {
                expect((await moderate('next', { expected })).status, expected).toBe(200);
            }
        };
        const firstView = async (query) => (await openEvents(query)).next();
        const scores = (view) => Object.fromEntries(view.players.map(({ name, score }) => [name, score]));

        expect(await moderate('back')).toEqual({ status: 409, body: { error: 'no-previous-question' } });
        await steps('start', 'next', 'next', 'open');
        await answer(ann, 'C');
        await steps('close', 'next', 'open');
        await answer(bob, 'D');
        await steps('close');
        expect(scores(await firstView('role=presenter'))).toEqual({ Ann: 1, Bob: 5 });
        const moderator = await firstView(`role=moderator&pin=${PIN}`);
        expect(moderator.previousQuestion.number).toBe(1);

        expect((await post('/api/moderator', { pin: '0', action: 'back' })).body.error).toBe('wrong-pin');
        expect((await moderate('back', { expected: 2 })).body.error).toBe('out-of-sync');
        expect(await moderate('back', { expected: 1 })).toEqual({ status: 200, body: { ok: true } });
        expect((await moderate('back')).body.error).toBe('already-reopened');
        const reopened = await firstView('role=presenter');
        expect(reopened.slide.phase).toBe('open');
        expect(scores(reopened)).toEqual({ Ann: 0, Bob: 5 });

        await answer(bob, 'C');
        await quizServer.stop();
        await startServer();
        expect(quizServer.resumed).toBe(true);
        await steps('close', 'return');
        const back = await firstView('role=presenter');
        expect(back.slide.phase).toBe('closed');
        expect(back.progress.question).toBe(2);
        expect(scores(back)).toEqual({ Ann: 0, Bob: 6 });
    });
});

describe('choosing another quiz', () => {
    const OTHER = '---\nlanguage: fr\n---\n\n# Other quiz\n\n# Question 1\n\nWhich?\n\n![x](q01.svg)\n\nA. One (Correct)\nB. Two\n';
    const UPLOAD = '# Uploaded\n\n# Question 1\n\nWhich?\n\nA. Secret one (Correct)\nB. Two\n';
    let quizzes;
    let library;
    const setup = (loaded) => ({
        ...loaded,
        language: loaded.quiz.language ?? 'en',
        theme: loaded.name === 'other' ? 'spring' : 'valentine',
        timeLimit: null,
        statePath: path.join(directory, `${loaded.name}.json`),
    });

    beforeEach(async () => {
        quizzes = path.join(directory, 'quizzes');
        await mkdir(path.join(quizzes, 'other'), { recursive: true });
        await writeFile(path.join(quizzes, 'sample.md'), sample);
        await writeFile(path.join(quizzes, 'other.md'), OTHER);
        await writeFile(path.join(quizzes, 'other', 'q01.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
        await writeFile(path.join(quizzes, 'broken.md'), '# Broken');
        library = createLibrary(quizzes);
        await quizServer.stop();
        await startServer({ ...setup(library.load('sample')), library, setup });
    });

    it('offers the valid quizzes and names the current one, for the moderator only', async () => {
        expect(await moderate('quizzes')).toEqual({ status: 200, body: {
            ok: true,
            current: 'sample',
            quizzes: [{ name: 'other', title: 'Other quiz' }, { name: 'sample', title: 'Test Quiz' }],
        } });
        expect((await post('/api/moderator', { pin: '0', action: 'quizzes' })).body).toEqual({ error: 'wrong-pin' });
    });

    it('starts the chosen quiz with its slides, media, language, and state file under a new code', async () => {
        const { token } = await join('Ann');
        const presenter = await openEvents('role=presenter');
        const before = await presenter.next();
        const oldCode = before.code;
        expect(before.theme).toBe('valentine');
        expect((await fetch(`${baseUrl}/media/q01.svg`)).status).toBe(404);

        expect(await moderate('reset', { quiz: 'other' })).toEqual({ status: 200, body: { ok: true } });
        const view = await presenter.next();
        expect(view).toMatchObject({ stage: 'lobby', quiz: 'other', quizTitle: 'Other quiz', language: 'fr', theme: 'spring', players: [] });
        expect(view.code).not.toBe(oldCode);
        expect((await fetch(`${baseUrl}/media/q01.svg`)).status).toBe(200);
        expect(await (await fetch(`${baseUrl}/`)).text()).toContain('<html lang="fr" data-theme="spring"');
        expect((await post('/api/answer', { token, answer: 'A' })).body.error).toBe('unknown-player');

        await join('Bob');
        expect(JSON.parse(await readFile(path.join(directory, 'other.json'), 'utf8')).game.players[0].name).toBe('Bob');

        expect((await moderate('reset')).status).toBe(200);
        expect((await moderate('quizzes')).body.current).toBe('other');
    });

    it('resumes the game of the chosen quiz after a restart, and never the game that the moderator left', async () => {
        await join('Ann');
        const oldCode = quizServer.game.code;
        expect((await moderate('reset', { quiz: 'other' })).status).toBe(200);
        await join('Bob');
        const { code } = quizServer.game;

        await quizServer.stop();
        await startServer({ ...setup(library.load('sample')), library, setup });
        expect(quizServer.resumed).toBe(false);
        expect(quizServer.game.code).not.toBe(oldCode);
        expect(quizServer.game.players).toEqual([]);

        await quizServer.stop();
        await startServer({ ...setup(library.load('other')), library, setup });
        expect(quizServer.resumed).toBe(true);
        expect(quizServer.game).toMatchObject({ code, players: [{ name: 'Bob' }] });
    });

    it('keeps the game when every quiz shares one state file', async () => {
        const statePath = path.join(directory, 'shared.json');
        const shared = (loaded) => ({ ...setup(loaded), statePath });
        await quizServer.stop();
        await startServer({ ...shared(library.load('sample')), library, setup: shared });
        expect((await moderate('reset', { quiz: 'other' })).status).toBe(200);
        expect(JSON.parse(await readFile(statePath, 'utf8')).game.code).toBe(quizServer.game.code);
    });

    it('keeps the running game when the chosen quiz is unknown or invalid', async () => {
        await join('Ann');
        const { code } = quizServer.game;
        expect(await moderate('reset', { quiz: 'nope' })).toEqual({ status: 404, body: { error: 'unknown-quiz' } });
        expect(await moderate('reset', { quiz: '../other' })).toEqual({ status: 404, body: { error: 'unknown-quiz' } });
        expect(await moderate('reset', { quiz: 'broken' })).toMatchObject({ status: 400, body: { error: 'invalid-quiz' } });
        expect(quizServer.game).toMatchObject({ code, players: [{ name: 'Ann' }] });
    });

    it('stores an upload, offers it, and leaves the running game alone', async () => {
        const { code } = quizServer.game;
        // Larger than a normal request body may be.
        const markdown = `${UPLOAD}\n# Notes\n\n${'Long text. '.repeat(3000)}\n`;
        expect(await post('/api/quizzes', { pin: PIN, file: 'new-quiz.md', markdown }))
            .toEqual({ status: 200, body: { ok: true, name: 'new-quiz', title: 'Uploaded' } });
        expect(quizServer.game.code).toBe(code);
        expect((await moderate('quizzes')).body.quizzes.map((entry) => entry.name)).toEqual(['new-quiz', 'other', 'sample']);
        expect((await moderate('reset', { quiz: 'new-quiz' })).status).toBe(200);
    });

    it('refuses an upload without the PIN or with a problem, without revealing an answer', async () => {
        const upload = (body) => post('/api/quizzes', { pin: PIN, file: 'new-quiz.md', markdown: UPLOAD, ...body });
        expect(await upload({ pin: '0000' })).toEqual({ status: 403, body: { error: 'wrong-pin' } });
        expect(await upload({ file: '../new-quiz.md' })).toEqual({ status: 400, body: { error: 'invalid-quiz-name' } });
        expect(await upload({ file: 'other.md' })).toEqual({ status: 409, body: { error: 'quiz-exists' } });
        expect(await upload({ markdown: UPLOAD + 'x'.repeat(1_000_000) })).toEqual({ status: 413, body: { error: 'quiz-too-large' } });
        // JSON writes each of these characters as six, so the request itself is too large.
        expect(await upload({ markdown: UPLOAD + '\u0001'.repeat(400_000) })).toEqual({ status: 413, body: { error: 'quiz-too-large' } });
        const invalid = await upload({ markdown: UPLOAD.replace('B. Two', 'B. Two (Correct)') });
        expect(invalid).toMatchObject({ status: 400, body: { error: 'invalid-quiz', detail: expect.stringContaining('Question 1') } });
        expect(JSON.stringify(invalid)).not.toContain('Secret');
        expect((await moderate('quizzes')).body.quizzes.map((entry) => entry.name)).toEqual(['other', 'sample']);
    });
});

describe('picking a theme', () => {
    const OTHER = '# Other quiz\n\n# Question 1\n\nWhich?\n\nA. One (Correct)\nB. Two\n';
    let quizzes;
    let library;
    const setup = (loaded) => ({
        ...loaded,
        language: 'en',
        theme: loaded.name === 'other' ? 'spring' : 'valentine',
        timeLimit: null,
        statePath: path.join(directory, `${loaded.name}.json`),
    });

    beforeEach(async () => {
        quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        await writeFile(path.join(quizzes, 'sample.md'), sample);
        await writeFile(path.join(quizzes, 'other.md'), OTHER);
        library = createLibrary(quizzes);
    });

    it('changes the theme of every screen at once and nothing else', async () => {
        const { token } = await join('Ann');
        const screens = [await openEvents('role=presenter'), await openEvents(`role=player&token=${token}`), await openEvents(`role=moderator&pin=${PIN}`)];
        const before = await Promise.all(screens.map((screen) => screen.next()));
        const saved = JSON.parse(await readFile(statePath, 'utf8'));
        expect(before.map((view) => view.theme)).toEqual(['plain', 'plain', 'plain']);

        expect(await moderate('theme', { theme: 'autumn' })).toEqual({ status: 200, body: { ok: true } });
        const after = await Promise.all(screens.map((screen) => screen.next()));
        expect(after).toEqual(before.map((view) => ({ ...view, theme: 'autumn' })));
        expect(quizServer.theme).toBe('autumn');
        expect(JSON.parse(await readFile(statePath, 'utf8'))).toEqual(saved);
        for (const pathname of ['/', '/presenter', '/moderator']) {
            expect(await (await fetch(baseUrl + pathname)).text(), pathname).toContain('data-theme="autumn"');
        }

        // A screen that connects later gets the picked theme too, also without a valid token or PIN.
        expect((await (await openEvents('role=player&token=nope')).next()).theme).toBe('autumn');
        expect((await (await openEvents('role=moderator&pin=0000')).next()).theme).toBe('autumn');
    });

    it('works at any moment of a game without touching the question', async () => {
        const { token } = await join('Ann');
        for (const expected of ['start', 'next', 'next', 'open']) {
            expect((await moderate('next', { expected })).status, expected).toBe(200);
        }
        expect((await post('/api/answer', { token, answer: 'B' })).status).toBe(200);
        const player = await openEvents(`role=player&token=${token}`);
        const before = await player.next();
        expect(before.slide.phase).toBe('open');

        expect((await moderate('theme', { theme: 'underwater' })).status).toBe(200);
        const after = await player.next();
        expect(after).toEqual({ ...before, theme: 'underwater' });
        expect(JSON.stringify(after)).not.toMatch(/"correct"/);
        expect((await moderate('next', { expected: 'close' })).status).toBe(200);
        expect((await player.next())).toMatchObject({ theme: 'underwater', slide: { phase: 'closed' } });
    });

    it('refuses an unknown theme, a missing theme, and a wrong PIN, and changes nothing', async () => {
        const presenter = await openEvents('role=presenter');
        await presenter.next();
        for (const theme of ['disco', 'Autumn', '', 'toString', null, 3, ['autumn'], undefined]) {
            expect(await moderate('theme', { theme }), String(theme)).toEqual({ status: 400, body: { error: 'unknown-theme' } });
        }
        expect(await post('/api/moderator', { pin: '0', action: 'theme', theme: 'autumn' })).toEqual({ status: 403, body: { error: 'wrong-pin' } });
        expect(quizServer.theme).toBe('plain');

        // The next message on the stream is the first accepted pick, so no refusal reached a screen.
        expect((await moderate('theme', { theme: 'spring' })).status).toBe(200);
        expect((await presenter.next()).theme).toBe('spring');
    });

    it('sends nothing when the moderator picks the current theme again', async () => {
        const presenter = await openEvents('role=presenter');
        await presenter.next();
        expect((await moderate('theme', { theme: 'plain' })).status).toBe(200);
        expect((await moderate('theme', { theme: 'christmas' })).status).toBe(200);
        expect((await presenter.next()).theme).toBe('christmas');
    });

    it('keeps the pick for a new game of the same quiz and drops it for another quiz', async () => {
        await quizServer.stop();
        await startServer({ ...setup(library.load('sample')), library, setup });
        const presenter = await openEvents('role=presenter');
        expect((await presenter.next()).theme).toBe('valentine');

        expect((await moderate('theme', { theme: 'autumn' })).status).toBe(200);
        expect((await presenter.next()).theme).toBe('autumn');
        expect((await moderate('reset', { quiz: 'sample' })).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'sample', stage: 'lobby', theme: 'autumn' });
        expect((await moderate('reset')).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'sample', theme: 'autumn' });

        expect((await moderate('reset', { quiz: 'other' })).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'other', theme: 'spring' });
        // The pick is gone for good: going back gives the theme of the first quiz, not the pick.
        expect((await moderate('reset', { quiz: 'sample' })).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'sample', theme: 'valentine' });
    });

    it('keeps the pick when the chosen quiz is unknown or invalid', async () => {
        await writeFile(path.join(quizzes, 'broken.md'), '# Broken');
        await quizServer.stop();
        await startServer({ ...setup(library.load('sample')), library, setup });
        expect((await moderate('theme', { theme: 'autumn' })).status).toBe(200);
        expect((await moderate('reset', { quiz: 'nope' })).body.error).toBe('unknown-quiz');
        expect((await moderate('reset', { quiz: 'broken' })).body.error).toBe('invalid-quiz');
        expect(quizServer.theme).toBe('autumn');
    });

    it('works before a quiz is chosen, and that pick holds for the first quiz', async () => {
        await quizServer.stop();
        await startServer({ quiz: null, statePath: null, library, setup });
        const presenter = await openEvents('role=presenter');
        expect(await presenter.next()).toEqual({ role: 'presenter', stage: 'choosing', language: 'en', theme: 'plain' });

        expect(await moderate('theme', { theme: 'underwater' })).toEqual({ status: 200, body: { ok: true } });
        expect(await presenter.next()).toEqual({ role: 'presenter', stage: 'choosing', language: 'en', theme: 'underwater' });
        expect(quizServer.game).toBeNull();

        expect((await moderate('choose', { quiz: 'sample' })).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'sample', stage: 'lobby', theme: 'underwater' });
        expect((await moderate('reset', { quiz: 'other' })).status).toBe(200);
        expect(await presenter.next()).toMatchObject({ quiz: 'other', theme: 'spring' });
    });

    it('takes the theme of the first quiz when the moderator picked none', async () => {
        await quizServer.stop();
        await startServer({ quiz: null, statePath: null, library, setup });
        expect((await moderate('choose', { quiz: 'other' })).status).toBe(200);
        expect(quizServer.theme).toBe('spring');
    });

    it('holds a pick of the current theme against the theme of the first quiz', async () => {
        await quizServer.stop();
        await startServer({ quiz: null, statePath: null, library, setup });
        expect((await moderate('theme', { theme: 'plain' })).status).toBe(200);
        expect((await moderate('choose', { quiz: 'other' })).status).toBe(200);
        expect(quizServer.theme).toBe('plain');
    });

    it('drops the pick for another quiz when the first quiz has no name', async () => {
        await quizServer.stop();
        const { name, ...unnamed } = setup(library.load('sample'));
        expect(name).toBe('sample');
        await startServer({ ...unnamed, library, setup });
        expect((await moderate('theme', { theme: 'autumn' })).status).toBe(200);
        expect((await moderate('reset', { quiz: 'other' })).status).toBe(200);
        expect(quizServer.theme).toBe('spring');
    });

    it('forgets the pick at a restart, while the saved game resumes', async () => {
        await join('Ann');
        expect((await moderate('theme', { theme: 'autumn' })).status).toBe(200);
        expect(await readFile(statePath, 'utf8')).not.toMatch(/autumn/);
        await quizServer.stop();
        await startServer();
        expect(quizServer.resumed).toBe(true);
        expect(quizServer.game.players).toHaveLength(1);
        expect(quizServer.theme).toBe('plain');
    });
});

describe('starting without a quiz', () => {
    let quizzes;
    let unchosen;

    beforeEach(async () => {
        quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        await writeFile(path.join(quizzes, 'sample.md'), sample);
        await writeFile(path.join(quizzes, 'broken.md'), '# Broken');
        const setup = (loaded) => ({ ...loaded, language: 'nl', timeLimit: null, statePath: path.join(directory, `${loaded.name}.json`) });
        unchosen = { quiz: null, statePath: null, library: createLibrary(quizzes), setup };
        await quizServer.stop();
        await startServer(unchosen);
    });

    it('tells every screen that no quiz is chosen yet and lets nobody join', async () => {
        const firstView = async (query) => (await openEvents(query)).next();
        expect(await firstView('role=presenter')).toEqual({ role: 'presenter', stage: 'choosing', language: 'en', theme: 'plain' });
        expect(await firstView('role=player&token=old')).toEqual({ role: 'player', stage: 'choosing', language: 'en', theme: 'plain' });
        expect(await firstView(`role=moderator&pin=${PIN}`)).toEqual({ role: 'moderator', stage: 'choosing', language: 'en', theme: 'plain' });
        expect((await firstView('role=moderator&pin=0')).stage).toBe('unauthorized');

        expect((await fetch(`${baseUrl}/presenter`)).status).toBe(200);
        expect((await fetch(`${baseUrl}/qr.svg`)).status).toBe(404);
        const refused = { status: 409, body: { error: 'no-quiz' } };
        expect(await post('/api/join', { code: 'ABCD', name: 'Ann' })).toEqual(refused);
        expect(await post('/api/answer', { token: 'old', answer: 'A' })).toEqual(refused);
        for (const action of ['next', 'back', 'remove', 'reset']) {
            expect(await moderate(action), action).toEqual(refused);
        }
        expect((await moderate('dance')).body.error).toBe('unknown-action');
        expect((await moderate('check')).status).toBe(200);
    });

    it('opens registration for the quiz that the moderator chooses, once', async () => {
        const presenter = await openEvents('role=presenter');
        await presenter.next();
        expect((await moderate('quizzes')).body).toEqual({ ok: true, current: null, quizzes: [{ name: 'sample', title: 'Test Quiz' }] });
        expect((await post('/api/moderator', { pin: '0', action: 'choose', quiz: 'sample' })).body.error).toBe('wrong-pin');
        expect((await moderate('choose')).body.error).toBe('unknown-quiz');
        expect((await moderate('choose', { quiz: 'nope' })).body.error).toBe('unknown-quiz');
        expect((await moderate('choose', { quiz: 'broken' })).body.error).toBe('invalid-quiz');
        expect(quizServer.game).toBeNull();

        expect(await moderate('choose', { quiz: 'sample' })).toEqual({ status: 200, body: { ok: true } });
        // This setup names no theme, so the first quiz keeps the theme the server started with.
        expect(await presenter.next()).toMatchObject({ stage: 'lobby', quiz: 'sample', quizTitle: 'Test Quiz', language: 'nl', theme: 'plain', players: [] });
        await join('Ann');
        expect((await moderate('choose', { quiz: 'sample' })).body.error).toBe('out-of-sync');
        expect(quizServer.game.players).toHaveLength(1);
        expect((await moderate('next', { expected: 'start' })).status).toBe(200);
    });

    it('plays an uploaded quiz when the folder holds no other', async () => {
        await rm(path.join(quizzes, 'sample.md'));
        expect((await moderate('quizzes')).body.quizzes).toEqual([]);
        expect((await post('/api/quizzes', { pin: PIN, file: 'new-quiz.md', markdown: sample })).status).toBe(200);
        expect((await moderate('choose', { quiz: 'new-quiz' })).status).toBe(200);
        expect(quizServer.game.stage).toBe('lobby');
    });

    it('resumes an unfinished game of the chosen quiz, but not a finished one or with newGame', async () => {
        const restart = async (options = {}) => {
            await quizServer.stop();
            await startServer({ ...unchosen, ...options });
            expect((await moderate('choose', { quiz: 'sample' })).status).toBe(200);
        };
        await moderate('choose', { quiz: 'sample' });
        const { token } = await join('Ann');
        await moderate('next', { expected: 'start' });
        const { code } = quizServer.game;

        await restart();
        expect(quizServer.game).toMatchObject({ code, stage: 'running', players: [{ name: 'Ann' }] });
        expect((await (await openEvents(`role=player&token=${token}`)).next()).me.name).toBe('Ann');

        while (quizServer.game.stage !== 'finished') {
            expect((await moderate('next')).status).toBe(200);
        }
        await restart();
        expect(quizServer.game).toMatchObject({ stage: 'lobby', players: [] });

        await join('Bob');
        await restart({ newGame: true });
        expect(quizServer.game.players).toEqual([]);
    });
});
