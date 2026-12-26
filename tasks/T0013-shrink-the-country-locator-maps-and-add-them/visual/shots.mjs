// Scratch script for the T0013 visual check: serves each generated quiz with the real CLI and plays question 1 to closed.
// Usage: node shots.mjs <source-root> <playwright-core-dir> <out-dir> <label> <quiz-file>...
// The CLI runs on a free port other than 2512, with its state file in a temporary folder, and stops when it reads "q" on stdin.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [sourceRoot, playwrightDir, outDir, label, ...quizFiles] = process.argv.slice(2);
const { chromium } = createRequire(path.join(playwrightDir, 'package.json'))('playwright-core');
const PIN = '4321';

function freePort() {
    return new Promise((resolve) => {
        const probe = createServer().listen(0, '127.0.0.1', () => {
            const { port } = probe.address();
            probe.close(() => resolve(port));
        });
    });
}

async function play(browser, quizFile) {
    const name = path.basename(quizFile, '.md');
    const directory = await mkdtemp(path.join(tmpdir(), 'quiz-t0013-state-'));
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
            throw new Error(`The CLI exited before it served the quiz:\n${output}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const code = output.match(/code (\w+)\)/)[1];
    const base = `http://localhost:${port}`;
    const post = async (pathname, body) => {
        const response = await fetch(base + pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        return { status: response.status, body: await response.json() };
    };
    const players = {};
    for (const player of ['Anna', 'Bram']) {
        players[player] = (await post('/api/join', { code, name: player })).body;
    }
    const problems = [];
    const contexts = [];
    async function openPage(pathname, viewport, init) {
        const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
        contexts.push(context);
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
    async function capture(state) {
        for (const [role, page] of Object.entries(pages)) {
            await page.waitForTimeout(600);
            const result = await page.evaluate(() => ({
                question: document.querySelector('.question-text, .slide-question, main p')?.textContent?.trim() ?? null,
                boxes: document.querySelectorAll('.answer-box').length,
                images: [...document.querySelectorAll('img')].filter((image) => image.src.includes('/media/'))
                    .map((image) => `${image.src.split('/media/')[1]}:${image.alt}:${image.complete && image.naturalWidth > 0 ? 'loaded' : 'not loaded'}`),
                correct: [...document.querySelectorAll('.answer-box.correct, .answer-box.is-correct')].length,
            }));
            await page.screenshot({ path: path.join(outDir, `${label}-${name}-${state}-${role}.png`), fullPage: role !== 'presenter' });
            console.log(`${name} ${state} ${role}: ${JSON.stringify(result)}`);
        }
    }
    const next = () => post('/api/moderator', { pin: PIN, action: 'next' });
    console.log(`start -> ${(await next()).status}`);
    await next();
    await next();
    const anna = await post('/api/answer', { token: players.Anna.token, answer: 'A' });
    const bram = await post('/api/answer', { token: players.Bram.token, answer: 'B' });
    console.log(`Vraag 1: Anna A -> ${anna.status}, Bram B -> ${bram.status}`);
    await capture('open');
    await next();
    await capture('closed');
    console.log(problems.length === 0 ? 'Browser problems: none' : `Browser problems:\n${problems.join('\n')}`);
    await Promise.all(contexts.map((context) => context.close()));
    cli.stdin.write('q\n');
    console.log(`CLI exit code: ${await exited}`);
    await rm(directory, { recursive: true, force: true });
    return problems.length;
}

const browser = await chromium.launch({ channel: 'chrome' });
let total = 0;
try {
    for (const quizFile of quizFiles) {
        total += await play(browser, quizFile);
    }
}
finally {
    await browser.close();
}
process.exitCode = total === 0 ? 0 : 1;
