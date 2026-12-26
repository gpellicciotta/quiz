// Scratch script for the T0006 visual check: a temporary quiz file with four image answers in its media folder.
// Usage: node shots.mjs <source-root> <playwright-core-dir> <out-dir> <label>
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [sourceRoot, playwrightDir, outDir, label] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(path.join(sourceRoot, 'src', file)));
const { createQuizServer } = await load('server.js');
const { createLogger } = await load('logger.js');
const { loadQuiz } = await load('quizzes.js');
const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">${body}</svg>`;
const bands = (colors, vertical) => colors.map((color, index) => (vertical
    ? `<rect x="${index * 100}" width="100" height="200" fill="${color}"/>`
    : `<rect y="${index * 67}" width="300" height="67" fill="${color}"/>`)).join('');
const FLAGS = {
    'flag-a.svg': svg(bands(['#000', '#fdda24', '#ef3340'], true)),
    'flag-b.svg': svg(bands(['#ae1c28', '#fff', '#21468b'], false)),
    'flag-c.svg': svg(bands(['#002395', '#fff', '#ed2939'], true)),
    'flag-d.svg': svg(bands(['#000', '#dd0000', '#ffce00'], false)),
};
const QUIZ = `---
language: nl
---

# Vlaggen

# Vraag 1 - Nederland

Welke vlag is de Nederlandse vlag? (Extra: rood, wit en blauw)

A. ![Vlag A](flag-a.svg)
B. ![Vlag B](flag-b.svg) (Correct) (Extra: sinds 1937 officieel)
C. ![Vlag C](flag-c.svg)
D. ![Vlag D](flag-d.svg)
`;

const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0006-'));
await writeFile(path.join(directory, 'flags.md'), QUIZ);
await mkdir(path.join(directory, 'flags'));
for (const [file, content] of Object.entries(FLAGS)) {
    await writeFile(path.join(directory, 'flags', file), content);
}
const loaded = loadQuiz(directory, 'flags');
console.log(`Parsed answers: ${JSON.stringify(loaded.quiz.slides[1].answers)}`);

const PIN = '4321';
const silent = { write: () => {} };
const server = createQuizServer({
    quiz: loaded.quiz,
    statePath: path.join(directory, 'state.json'),
    moderatorPin: PIN,
    newGame: true,
    language: 'nl',
    mediaDirectory: loaded.mediaDirectory,
    logger: createLogger({ stdout: silent, stderr: silent }),
});
const port = await server.start({ port: 0, host: '127.0.0.1', publicHost: '127.0.0.1' });
const base = `http://127.0.0.1:${port}`;
const post = async (pathname, body) => {
    const response = await fetch(base + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
};
for (const pathname of ['/presenter', '/moderator', '/', '/media/flag-a.svg']) {
    console.log(`GET ${pathname} -> ${(await fetch(base + pathname)).status}`);
}
const players = {};
for (const name of ['Anna', 'Bram']) {
    players[name] = (await post('/api/join', { code: server.game.code, name })).body;
}

const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];
async function openPage(pathname, viewport, init) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    if (init) {
        await context.addInitScript(init);
    }
    const page = await context.newPage();
    page.on('console', (message) => message.type() === 'error' && problems.push(`${pathname} console: ${message.text()}`));
    page.on('pageerror', (error) => problems.push(`${pathname} pageerror: ${error.message}`));
    page.on('requestfailed', (request) => {
        // The event stream is aborted when the page closes; that is not a failure.
        if (!request.url().includes('/api/events')) {
            problems.push(`${pathname} requestfailed: ${request.url()}`);
        }
    });
    page.on('response', (response) => response.status() >= 400 && problems.push(`${pathname} HTTP ${response.status()} ${response.url()}`));
    await page.goto(base + pathname);
    return page;
}

const pages = {
    presenter: await openPage('/presenter', { width: 1920, height: 1080 }),
    moderator: await openPage('/moderator', { width: 390, height: 844 }, `localStorage.setItem('quiz-moderator-pin', '${PIN}')`),
    player: await openPage('/', { width: 360, height: 800 }, `localStorage.setItem('quiz-player-token', ${JSON.stringify(players.Anna.token)})`),
};

async function captureAll(phase) {
    for (const [name, page] of Object.entries(pages)) {
        await page.waitForTimeout(500);
        const result = await page.evaluate(() => ({
            boxes: document.querySelectorAll('.answer-box').length,
            images: [...document.querySelectorAll('.answer-box img')].map((image) => `${image.alt}:${image.complete && image.naturalWidth > 0 ? 'loaded' : 'not loaded'}`),
            texts: [...document.querySelectorAll('.answer-box .answer-text')].map((text) => text.textContent),
        }));
        await page.screenshot({ path: path.join(outDir, `${label}-${name}-${phase}.png`), fullPage: name !== 'presenter' });
        console.log(`${name}-${phase}: ${JSON.stringify(result)}`);
    }
}

// From the lobby to the title slide, to the question shown, and then open for answers.
for (let step = 0; step < 3; step += 1) {
    await post('/api/moderator', { pin: PIN, action: 'next' });
}
console.log(`Anna answers D -> ${(await post('/api/answer', { token: players.Anna.token, answer: 'D' })).status}`);
console.log(`Bram answers B -> ${(await post('/api/answer', { token: players.Bram.token, answer: 'B' })).status}`);
await captureAll('open');
await post('/api/moderator', { pin: PIN, action: 'next' });
await captureAll('closed');

console.log(problems.length === 0 ? 'Browser problems: none' : `Browser problems:\n${problems.join('\n')}`);
await browser.close();
await server.stop();
await rm(directory, { recursive: true, force: true });
