// Scratch script for the T0010 visual check: serves a generated quiz with the real CLI and plays it on the three screens.
// Usage: node shots.mjs <source-root> <playwright-core-dir> <quiz-file> <out-dir> <label>
// The CLI runs on a free port with its state file in a temporary folder, and stops when it reads "q" on stdin.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [sourceRoot, playwrightDir, quizFile, outDir, label] = process.argv.slice(2);
const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');
const PIN = '4321';
// The generated quiz with seed 10: question 1 has image answers, 2 a sign, and 4 a photo with three answers.
const TARGETS = { 1: 'image-answers', 2: 'sign', 4: 'photo' };

function freePort() {
    return new Promise((resolve) => {
        const probe = createServer().listen(0, '127.0.0.1', () => {
            const { port } = probe.address();
            probe.close(() => resolve(port));
        });
    });
}

const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0010-state-'));
let port = await freePort();
while (port === 2512) {
    port = await freePort();
}
const args = [path.join(sourceRoot, 'src', 'cli.js'), 'serve', quizFile, '--port', String(port), '--state-file', path.join(directory, 'state.json'), '--moderator-pin', PIN, '--new-game'];
console.log(`$ node ${args.join(' ')}`);
const cli = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
console.log(`CLI PID: ${cli.pid}`);
let output = '';
cli.stdout.on('data', (chunk) => {
    output += chunk;
});
cli.stderr.on('data', (chunk) => {
    output += chunk;
});
let closed = false;
const exited = new Promise((resolve) => cli.on('close', (status) => {
    closed = true;
    resolve(status);
}));
while (!/code (\w+)\)/.test(output)) {
    if (closed) {
        console.log(`The CLI exited before it served the quiz:\n${output}`);
        process.exit(1);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
}
const code = output.match(/code (\w+)\)/)[1];
const base = `http://localhost:${port}`;
const post = async (pathname, body) => {
    const response = await fetch(base + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
};
for (const pathname of ['/presenter', '/moderator', '/', '/media/q01-a.svg', '/media/q02.svg', '/media/q04.jpg']) {
    console.log(`GET ${pathname} -> ${(await fetch(base + pathname)).status}`);
}
const players = {};
for (const name of ['Anna', 'Bram']) {
    players[name] = (await post('/api/join', { code, name })).body;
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

async function capture(name, only = Object.keys(pages)) {
    for (const role of only) {
        const page = pages[role];
        await page.waitForTimeout(600);
        const result = await page.evaluate(() => ({
            title: document.querySelector('h1, h2')?.textContent?.trim() ?? null,
            boxes: document.querySelectorAll('.answer-box').length,
            images: [...document.querySelectorAll('img')].filter((image) => image.src.includes('/media/'))
                .map((image) => `${image.src.split('/media/')[1]}:${image.complete && image.naturalWidth > 0 ? 'loaded' : 'not loaded'}`),
            correct: [...document.querySelectorAll('.answer-box.correct, .answer-box.is-correct')].length,
        }));
        await page.screenshot({ path: path.join(outDir, `${label}-${name}-${role}.png`), fullPage: role !== 'presenter' });
        console.log(`${name}-${role}: ${JSON.stringify(result)}`);
    }
}

const next = () => post('/api/moderator', { pin: PIN, action: 'next' });
console.log(`start -> ${(await next()).status}`);
await capture('info', ['presenter']);
for (let question = 1; question <= 4; question += 1) {
    await next();
    await next();
    console.log(`Vraag ${question}: Anna A -> ${(await post('/api/answer', { token: players.Anna.token, answer: 'A' })).status}, Bram B -> ${(await post('/api/answer', { token: players.Bram.token, answer: 'B' })).status}`);
    if (TARGETS[question]) {
        await capture(`${TARGETS[question]}-open`);
    }
    await next();
    if (TARGETS[question]) {
        await capture(`${TARGETS[question]}-closed`);
    }
}

console.log(problems.length === 0 ? 'Browser problems: none' : `Browser problems:\n${problems.join('\n')}`);
await browser.close();
cli.stdin.write('q\n');
console.log(`CLI exit code: ${await exited}`);
await rm(directory, { recursive: true, force: true });
