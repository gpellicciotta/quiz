// Scratch script for the T0005 visual check: questions with image answers, built in code.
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

function svg(width, height, body) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`);
}

// Pictures in the shapes the bank questions use: 3:2 flags, round and triangular signs, and a tall sign.
const PICTURES = [
    { url: svg(300, 200, '<rect width="100" height="200" fill="#000"/><rect x="100" width="100" height="200" fill="#fdda24"/><rect x="200" width="100" height="200" fill="#ef3340"/>'), alt: 'Vlag van België' },
    { url: svg(300, 200, '<rect width="300" height="67" fill="#ae1c28"/><rect y="67" width="300" height="66" fill="#fff"/><rect y="133" width="300" height="67" fill="#21468b"/>'), alt: 'Vlag van Nederland' },
    { url: svg(120, 120, '<circle cx="60" cy="60" r="58" fill="#c1121f"/><circle cx="60" cy="60" r="44" fill="#fff"/><text x="60" y="74" font-size="40" text-anchor="middle" font-family="Arial" font-weight="bold">50</text>'), alt: '' },
    { url: svg(130, 115, '<polygon points="65,4 126,110 4,110" fill="#c1121f"/><polygon points="65,28 106,98 24,98" fill="#fff"/>'), alt: 'Gevaarsbord' },
    { url: svg(80, 160, '<rect width="80" height="160" rx="8" fill="#1d4ed8"/><text x="40" y="100" font-size="70" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="bold">P</text>'), alt: 'Parkeren' },
    { url: svg(240, 160, '<rect width="240" height="160" fill="#fff"/><circle cx="120" cy="80" r="48" fill="#bc002d"/>'), alt: 'Vlag van Japan' },
];
const TEXTS = ['Rendier', 'Sneeuwpop', 'Kerstman', 'Elfen', 'Piek', 'Arreslee'];
const QUESTION_IMAGE = svg(800, 600, '<rect width="800" height="600" fill="#2b6a4f"/><circle cx="400" cy="300" r="180" fill="#f4f1e8"/>');

// Kinds: 'image' = every answer has a picture, odd answers also a text; 'text' = text-only answers.
function questionSlide(count, withImage, kind) {
    const letters = 'ABCDEF'.slice(0, count).split('');
    const correct = letters[1];
    return {
        kind: 'question',
        title: `${count} ${kind === 'image' ? 'beeldantwoorden' : 'antwoorden'}${withImage ? ' met foto' : ''}`,
        text: 'Welk bord of welke vlag hoort bij deze vraag over het verkeer en de landen?',
        image: withImage ? { url: QUESTION_IMAGE, alt: 'Sneeuwbal' } : null,
        points: 1,
        correct,
        extra: 'Een opmerking bij de vraag.',
        answers: letters.map((letter, index) => {
            const answer = { letter, text: TEXTS[index], extra: letter === correct ? 'Een opmerking bij het juiste antwoord.' : null };
            if (kind === 'image') {
                answer.image = PICTURES[index];
                answer.text = index % 2 === 1 ? TEXTS[index] : '';
            }
            return answer;
        }),
    };
}

const SCENARIOS = [
    ...[false, true].flatMap((withImage) => [2, 3, 4, 5, 6].map((count) => [count, withImage, 'image'])),
    [4, false, 'text'],
    [4, true, 'text'],
];
const slides = SCENARIOS.map(([count, withImage, kind]) => questionSlide(count, withImage, kind));
const PIN = '4321';
const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0005-'));
const silent = { write: () => {} };
const server = createQuizServer({
    quiz: { title: 'Beeldantwoorden test', slides },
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

console.log(`Server on port ${port}; GET /presenter -> ${(await fetch(`${base}/presenter`)).status}`);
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

// Measures overflow, the size of the answer pictures, and the accessible names of the answer boxes.
function measure(page) {
    return page.evaluate(() => {
        const root = document.documentElement;
        const stage = document.querySelector('.stage');
        const boxes = [...document.querySelectorAll('.answer-box')];
        const images = [...document.querySelectorAll('.answer-box img')].map((image) => image.getBoundingClientRect());
        const zoom = Number(document.querySelector('.question-container')?.style.zoom || 1);
        return {
            boxes: boxes.length,
            images: images.length,
            minImagePx: images.length ? Math.round(Math.min(...images.map((box) => Math.min(box.width, box.height)))) : null,
            zoom,
            pageScrollsY: root.scrollHeight > root.clientHeight + 1,
            pageScrollsX: root.scrollWidth > root.clientWidth + 1,
            clippedBoxes: boxes.filter((box) => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1).length,
            contentOffScreen: stage
                ? [...stage.children].some((child) => {
                    const box = child.getBoundingClientRect();
                    return box.top < -1 || box.bottom > window.innerHeight + 1;
                })
                : false,
            picksShown: document.querySelectorAll('.answer-picks .pick').length,
            names: boxes.map((box) => box.innerText.replace(/\s+/g, ' ').trim().slice(0, 3)
                + '|' + [...box.querySelectorAll('img')].map((image) => image.alt).join(',')).join(' / '),
        };
    });
}

async function capture(page, name, fullPage) {
    await page.waitForTimeout(400);
    const result = await measure(page);
    await page.screenshot({ path: path.join(outDir, `${label}-${name}.png`), fullPage });
    console.log(`${name}: ${JSON.stringify(result)}`);
    if (name === 'player-6-image-open') {
        console.log(`${name} accessibility tree:\n${await page.locator('.answer-grid').ariaSnapshot()}`);
    }
}

await post('/api/moderator', { pin: PIN, action: 'next' });
for (const [index, [count, withImage, kind]] of SCENARIOS.entries()) {
    const slide = slides[index];
    const tag = `${count}-${kind}${withImage ? '-photo' : ''}`;
    if (index > 0) {
        await post('/api/moderator', { pin: PIN, action: 'next' });
    }
    await post('/api/moderator', { pin: PIN, action: 'next' });
    const picks = { Anna: slide.answers.at(-1).letter, Bram: slide.correct, Lisa: 'A' };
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
