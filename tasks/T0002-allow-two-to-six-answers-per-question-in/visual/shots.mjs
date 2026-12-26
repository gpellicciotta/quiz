// Scratch script for the T0002 visual check: serves mixed-quiz.md through the real "quiz serve" command,
// then plays each question through to closed on the presenter, moderator, and player screens.
// Usage: node shots.mjs <tree> <playwright-core-dir> <out-dir> <label>
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [tree, playwrightDir, outDir, label] = process.argv.slice(2);
const quizPath = fileURLToPath(new URL('./mixed-quiz.md', import.meta.url));
const PIN = '4321';
const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0002-'));
const args = [path.join(tree, 'src/cli.js'), 'serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'state.json'),
    '--moderator-pin', PIN, '--address', '127.0.0.1'];
console.log(`$ node ${args.map((arg) => path.isAbsolute(arg) ? path.basename(arg) : arg).join(' ')}`);
const child = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
let stdout = '';
let stderr = '';
child.stdout.on('data', (chunk) => {
    stdout += chunk;
});
child.stderr.on('data', (chunk) => {
    stderr += chunk;
});
const exited = new Promise((resolve) => child.on('close', resolve));
const started = await Promise.race([
    exited.then(() => null),
    new Promise((resolve) => {
        const timer = setInterval(() => {
            const match = stdout.match(/Presenter screen:\s+(http:\/\/localhost:(\d+))\/presenter/);
            const code = stdout.match(/\(code (\w+)\)/);
            if (match && code) {
                clearInterval(timer);
                resolve({ base: match[1], code: code[1] });
            }
        }, 50);
    }),
]);
console.log(`Server PID: ${child.pid}`);

if (!started) {
    console.log(`quiz serve exited with code ${await exited} before serving:`);
    console.log(stderr.trim() || stdout.trim());
    await rm(directory, { recursive: true, force: true });
    process.exit(0);
}

const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');
const { base, code } = started;
async function post(pathname, body) {
    const response = await fetch(base + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
}

for (const page of ['/presenter', '/moderator', '/']) {
    console.log(`GET ${page} -> ${(await fetch(base + page)).status}`);
}
const players = {};
for (const name of ['Anna', 'Bram']) {
    players[name] = (await post('/api/join', { code, name })).body;
}

const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];
async function openPage(pathname, viewport, init) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    await context.addInitScript(init ?? '');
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

const screens = {
    presenter: await openPage('/presenter', { width: 1920, height: 1080 }),
    moderator: await openPage('/moderator', { width: 360, height: 800 }, `localStorage.setItem('quiz-moderator-pin', '${PIN}')`),
    player: await openPage('/', { width: 360, height: 800 }, `localStorage.setItem('quiz-player-token', ${JSON.stringify(players.Anna.token)})`),
};

async function capture(name) {
    await screens.presenter.waitForTimeout(400);
    const count = (page) => page.evaluate(() => document.querySelectorAll('.answer-box').length);
    console.log(`${name}: answer boxes on presenter ${await count(screens.presenter)}, player ${await count(screens.player)}, moderator ${await count(screens.moderator)}`);
    for (const [role, page] of Object.entries(screens)) {
        await page.screenshot({ path: path.join(outDir, `${label}-${name}-${role}.png`), fullPage: role !== 'presenter' });
    }
}

await post('/api/moderator', { pin: PIN, action: 'next' });
for (const [number, picks] of [[1, ['B', 'A']], [2, ['B', 'C']], [3, ['F', 'E']]]) {
    // Step from the previous slide to this question, then open it.
    await post('/api/moderator', { pin: PIN, action: 'next' });
    await post('/api/moderator', { pin: PIN, action: 'next' });
    const results = [];
    for (const [index, name] of ['Anna', 'Bram'].entries()) {
        results.push(`${name} ${picks[index]} -> ${(await post('/api/answer', { token: players[name].token, answer: picks[index] })).status}`);
    }
    console.log(`question ${number}: ${results.join(', ')}`);
    await capture(`q${number}-open`);
    await post('/api/moderator', { pin: PIN, action: 'next' });
    await capture(`q${number}-closed`);
}

console.log(problems.length === 0 ? 'Browser problems: none' : `Browser problems:\n${problems.join('\n')}`);
await browser.close();
child.stdin.write('q\n');
console.log(`quiz serve exited with code ${await exited}`);
await rm(directory, { recursive: true, force: true });
