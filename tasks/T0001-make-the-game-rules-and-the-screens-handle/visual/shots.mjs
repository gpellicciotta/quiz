// Scratch script for the T0001 visual check: questions with two to six answers, built in code.
// Usage: node shots.mjs <worktree> <playwright-core-dir> <out-dir> <label>
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [worktree, playwrightDir, outDir, label] = process.argv.slice(2);
const { createQuizServer } = await import(pathToFileURL(path.join(worktree, 'src/server.js')));
const { createLogger } = await import(pathToFileURL(path.join(worktree, 'src/logger.js')));
const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');

const TEXTS = [
    'Rendier',
    'Een sneeuwpop met een wortel als neus',
    'Kerstman',
    'De elfen uit de werkplaats op de Noordpool',
    'Piek',
    'Arreslee',
];
// The longest answer in the current quizzes has 69 characters; the long variant has 66.
const LONG = 'De elfen uit de werkplaats op de Noordpool, samen met de rendieren';
const IMAGE = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#2b6a4f"/>'
    + '<circle cx="400" cy="300" r="180" fill="#f4f1e8"/></svg>');

function questionSlide(count, withImage, long) {
    const letters = 'ABCDEF'.slice(0, count).split('');
    const correct = count === 6 ? 'E' : letters[count - 2];
    return {
        kind: 'question',
        title: `${count} antwoorden${withImage ? ' met foto' : ''}${long ? ' lang' : ''}`,
        text: 'Wie trekt volgens het verhaal de slee van de Kerstman door de nacht?',
        image: withImage ? { url: IMAGE, alt: 'Sneeuwbal' } : null,
        points: 1,
        correct,
        extra: 'Een opmerking bij de vraag.',
        answers: letters.map((letter, index) => ({
            letter,
            text: long && index === 3 ? LONG : TEXTS[index],
            extra: letter === correct ? 'Een opmerking bij het juiste antwoord.' : null,
        })),
    };
}

const SCENARIOS = [false, true].flatMap((withImage) => [true, false].flatMap((long) => [2, 3, 4, 5, 6].map((count) => [count, withImage, long])))
    .filter(([, withImage, long]) => withImage || long);
const slides = SCENARIOS.map(([count, withImage, long]) => questionSlide(count, withImage, long));
const PIN = '4321';
const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0001-'));
const silent = { write: () => {} };
const server = createQuizServer({
    quiz: { title: 'Antwoorden test', slides },
    statePath: path.join(directory, 'state.json'),
    moderatorPin: PIN,
    newGame: true,
    language: 'nl',
    logger: createLogger({ stdout: silent, stderr: silent }),
});
const port = await server.start({ port: 0, host: '127.0.0.1', publicHost: '127.0.0.1' });
const base = `http://127.0.0.1:${port}`;

async function post(pathname, body) {
    const response = await fetch(base + pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
}

const status = (await fetch(`${base}/presenter`)).status;
console.log(`GET /presenter -> ${status}`);
const players = {};
for (const name of ['Anna', 'Bram', 'Lisa']) {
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

const presenter = await openPage('/presenter', { width: 1920, height: 1080 });
const player = await openPage('/', { width: 360, height: 800 },
    `localStorage.setItem('quiz-player-token', ${JSON.stringify(players.Anna.token)})`);

// Measures overflow: the page must not scroll and no answer box may cut off its content.
function measure(page) {
    return page.evaluate(() => {
        const root = document.documentElement;
        const stage = document.querySelector('.stage')?.getBoundingClientRect();
        const boxes = [...document.querySelectorAll('.answer-box')];
        const lowest = Math.max(...boxes.map((box) => box.getBoundingClientRect().bottom));
        return {
            boxes: boxes.length,
            pageScrollsY: root.scrollHeight > root.clientHeight + 1,
            pageScrollsX: root.scrollWidth > root.clientWidth + 1,
            clippedBoxes: boxes.filter((box) => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1).length,
            gridBelowStage: stage ? lowest > stage.bottom + 1 : false,
            // The presenter body hides overflow, so content outside the viewport is lost.
            contentOffScreen: stage
                ? [...document.querySelector('.stage').children].some((child) => {
                    const box = child.getBoundingClientRect();
                    return box.top < -1 || box.bottom > window.innerHeight + 1;
                })
                : false,
            colors: [...new Set(boxes.map((box) => getComputedStyle(box).borderColor))].length,
        };
    });
}

async function capture(page, name, fullPage) {
    await page.waitForTimeout(400);
    const result = await measure(page);
    await page.screenshot({ path: path.join(outDir, `${label}-${name}.png`), fullPage });
    console.log(`${name}: ${JSON.stringify(result)}`);
}

await post('/api/moderator', { pin: PIN, action: 'next' });
for (const [index, [count, withImage, long]] of SCENARIOS.entries()) {
    const slide = slides[index];
    const tag = `${count}${withImage ? '-image' : ''}${long ? '-long' : ''}`;
    if (index > 0) {
        await post('/api/moderator', { pin: PIN, action: 'next' });
    }
    await post('/api/moderator', { pin: PIN, action: 'next' });
    const last = slide.answers.at(-1).letter;
    const picks = { Anna: last, Bram: slide.correct, Lisa: 'A' };
    for (const [name, letter] of Object.entries(picks)) {
        const result = await post('/api/answer', { token: players[name].token, answer: letter });
        if (result.status !== 200) {
            console.log(`${tag}: ${name} answer ${letter} -> ${result.status} ${result.body.error}`);
        }
    }
    await capture(presenter, `presenter-${tag}-open`, false);
    await capture(player, `player-${tag}-open`, true);
    await post('/api/moderator', { pin: PIN, action: 'next' });
    await capture(presenter, `presenter-${tag}-closed`, false);
    await capture(player, `player-${tag}-closed`, true);
}

console.log(problems.length === 0 ? 'Browser problems: none' : `Browser problems:\n${problems.join('\n')}`);
await browser.close();
await server.stop();
await rm(directory, { recursive: true, force: true });
