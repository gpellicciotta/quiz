import { spawn } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const cliPath = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const fixturePath = fileURLToPath(new URL('./fixtures/sample-quiz.md', import.meta.url));
const banksFixturePath = fileURLToPath(new URL('./fixtures/banks', import.meta.url));
const itemBanksFixturePath = fileURLToPath(new URL('./fixtures/item-banks', import.meta.url));

let directory;
let running;

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-cli-'));
    running = [];
});

afterEach(async () => {
    // A failed test must not leave a server behind: ask every CLI that is still running to stop.
    for (const cli of running) {
        if (cli.child.exitCode === null) {
            cli.child.stdin.write('q\n');
        }
        await cli.exited;
    }
    await rm(directory, { recursive: true, force: true });
});

// Starts the CLI and collects its output; the server is stopped by typing "q" on its standard input.
function startCli(args, env = {}) {
    const child = spawn(process.execPath, [cliPath, ...args], { cwd: directory, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    const output = { stdout: '', stderr: '' };
    const waiters = [];
    child.stdout.on('data', (chunk) => {
        output.stdout += chunk;
        for (const waiter of waiters) {
            waiter();
        }
    });
    child.stderr.on('data', (chunk) => {
        output.stderr += chunk;
    });
    const exited = new Promise((resolve) => {
        child.on('close', (code) => resolve({ code, ...output }));
    });

    function waitForOutput(pattern) {
        return new Promise((resolve, reject) => {
            const check = () => {
                const match = output.stdout.match(pattern);
                if (match) {
                    resolve(match);
                }
            };
            waiters.push(check);
            exited.then(() => reject(new Error(`CLI exited before printing ${pattern}:\n${output.stdout}\n${output.stderr}`)));
            check();
        });
    }

    const cli = { child, exited, waitForOutput };
    running.push(cli);
    return cli;
}

function runCli(args, env = {}) {
    const cli = startCli(args, env);
    cli.child.stdin.end();
    return cli.exited;
}

// Reads the first view that the presenter event stream sends, then closes the stream.
async function firstPresenterView(base) {
    const controller = new AbortController();
    const response = await fetch(new URL('/api/events?role=presenter', base), { signal: controller.signal });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    while (!/^data: .*\n/m.test(text)) {
        text += (await reader.read()).value;
    }
    controller.abort();
    return JSON.parse(text.match(/^data: (.*)$/m)[1]);
}

describe('quiz CLI', () => {
    it('prints a single version line', async () => {
        for (const args of [['version'], ['--version']]) {
            const result = await runCli(args);
            expect(result.code).toBe(0);
            expect(result.stdout).toMatch(/^quiz v\d+\.\d+\.\d+(-pre)? - Copyright \(c\) .+\n$/);
        }
    });

    it('prints help with usage, subcommands, options and exit codes', async () => {
        for (const args of [['help'], ['--help'], ['-h'], ['help', '--verbose']]) {
            const result = await runCli(args);
            expect(result.code, args.join(' ')).toBe(0);
            expect(result.stdout).toMatch(/^quiz v/);
            for (const part of ['Usage:', 'Subcommands:', 'serve', 'list', 'Options:', '--port', '--new-game', 'Exit codes:']) {
                expect(result.stdout, args.join(' ')).toContain(part);
            }
        }
    });

    it('exits with code 2 on invalid arguments', async () => {
        const invalid = [
            ['--bogus'],
            ['dance'],
            ['export'],
            ['serve', fixturePath, 'extra'],
            ['serve', fixturePath, '--port', 'abc'],
            ['serve', fixturePath, '--log-level', 'LOUD'],
            ['list', '--format', 'xml'],
            ['serve', fixturePath, '--language', 'de'],
            ['serve', fixturePath, '--time-limit', '4'],
            ['serve', fixturePath, '--time-limit', 'soon'],
            ['serve', fixturePath, '--theme', 'disco'],
        ];
        for (const args of invalid) {
            const result = await runCli(args);
            expect(result.code, args.join(' ')).toBe(2);
            expect(result.stderr, args.join(' ')).toContain('**[ERROR]**');
        }
    });

    it('names the available quizzes when export gets no quiz', async () => {
        const result = await runCli(['export']);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('kerstquiz-2026');
    });

    it('serves without a quiz until the moderator chooses one', async () => {
        const quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        await copyFile(fixturePath, path.join(quizzes, 'first.md'));
        const cli = startCli(['serve', '--port', '0', '--state-file', path.join(directory, 'state.json'), '--moderator-pin', '1357', '--language', 'fr', '--time-limit', '60'],
            { QUIZ_QUIZZES_DIRECTORY: quizzes });
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const post = (pathname, body) => fetch(new URL(pathname, base), { method: 'POST', body: JSON.stringify({ pin: '1357', ...body }) });
        expect(await firstPresenterView(base)).toMatchObject({ stage: 'choosing', language: 'fr', theme: 'plain' });
        expect((await post('/api/moderator', { action: 'choose', quiz: 'first' })).status).toBe(200);
        const lobby = await firstPresenterView(base);
        expect(lobby).toMatchObject({ stage: 'lobby', quiz: 'first', language: 'fr' });
        expect((await post('/api/join', { code: lobby.code, name: 'Anna' })).status).toBe(200);
        for (const expected of ['start', 'next', 'next', 'open']) {
            expect((await post('/api/moderator', { action: 'next', expected })).status, expected).toBe(200);
        }
        expect((await firstPresenterView(base)).remainingMs).toBeGreaterThan(50_000);

        cli.child.stdin.write('q\n');
        const result = await cli.exited;
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('- Quiz: none yet; the moderator chooses one');
        expect(result.stdout).toContain('- Theme: plain (from the default, until the quiz names one)');
    });

    it('exits with code 1 when the quiz does not exist', async () => {
        for (const quiz of ['no-such-quiz', path.join(directory, 'missing.md')]) {
            const result = await runCli(['serve', quiz, '--port', '0']);
            expect(result.code, quiz).toBe(1);
            expect(result.stderr, quiz).toContain('**[ERROR]**');
        }
    });

    it('lists the quizzes as text and as JSON', async () => {
        const text = await runCli(['list']);
        expect(text.code).toBe(0);
        expect(text.stdout).toMatch(/kerstquiz-2026\s+2026 Kerstquiz\s+25 questions/);

        const json = await runCli(['list', '--format', 'json']);
        expect(json.code).toBe(0);
        const quizzes = JSON.parse(json.stdout);
        expect(quizzes.find((quiz) => quiz.name === 'kerstquiz-2026')).toMatchObject({ title: '2026 Kerstquiz', questions: 25 });
    });

    it('serves in English by default and in the language that --language names', async () => {
        for (const [extra, language] of [[[], 'en'], [['--language', 'IT'], 'it']]) {
            const cli = startCli(['serve', fixturePath, '--port', '0', '--state-file', path.join(directory, `${language}.json`), ...extra]);
            const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
            expect(await (await fetch(presenterUrl)).text(), language).toContain(`<html lang="${language}"`);
            cli.child.stdin.write('q\n');
            const result = await cli.exited;
            expect(result.stdout, language).toContain(`- Language: ${language}`);
        }
    });

    it('serves in the plain theme by default and in the theme that --theme names', async () => {
        for (const [extra, theme, source] of [[[], 'plain', 'the default'], [['--theme', 'Autumn'], 'autumn', '--theme']]) {
            const cli = startCli(['serve', fixturePath, '--port', '0', '--state-file', path.join(directory, `${theme}.json`), ...extra]);
            const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
            expect(await (await fetch(presenterUrl)).text(), theme).toContain(`data-theme="${theme}"`);
            expect((await firstPresenterView(new URL('/', presenterUrl))).theme, theme).toBe(theme);
            cli.child.stdin.write('q\n');
            const result = await cli.exited;
            expect(result.code, theme).toBe(0);
            expect(result.stdout, theme).toContain(`- Theme: ${theme} (from ${source})`);
        }
    });

    it('serves a quiz in the theme of its front matter, unless --theme names another', async () => {
        const quizPath = path.join(directory, 'themed.md');
        await writeFile(quizPath, `---\ntheme: spring\n---\n\n${await readFile(fixturePath, 'utf8')}`);
        for (const [extra, theme, source] of [[[], 'spring', 'the quiz'], [['--theme', 'valentine'], 'valentine', '--theme']]) {
            const cli = startCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, `${theme}.json`), ...extra]);
            const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
            expect(await (await fetch(presenterUrl)).text(), theme).toContain(`data-theme="${theme}"`);
            expect((await firstPresenterView(new URL('/', presenterUrl))).theme, theme).toBe(theme);
            cli.child.stdin.write('q\n');
            const result = await cli.exited;
            expect(result.code, theme).toBe(0);
            expect(result.stdout, theme).toContain(`- Theme: ${theme} (from ${source})`);
        }
    });

    it('lets the moderator pick a theme on a running server, and drops the pick for another quiz', async () => {
        const quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        const themed = `---\ntheme: spring\n---\n\n${await readFile(fixturePath, 'utf8')}`;
        await writeFile(path.join(quizzes, 'themed.md'), themed);
        await copyFile(fixturePath, path.join(quizzes, 'bare.md'));
        const cli = startCli(['serve', 'themed', '--port', '0', '--state-file', path.join(directory, 'state.json'), '--moderator-pin', '1357'],
            { QUIZ_QUIZZES_DIRECTORY: quizzes });
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const moderate = (body) => fetch(new URL('/api/moderator', base), { method: 'POST', body: JSON.stringify({ pin: '1357', ...body }) });
        const lobby = await firstPresenterView(base);
        expect(lobby.theme).toBe('spring');

        expect((await moderate({ action: 'theme', theme: 'valentine' })).status).toBe(200);
        expect(await firstPresenterView(base)).toMatchObject({ theme: 'valentine', code: lobby.code });
        expect(await (await fetch(presenterUrl)).text()).toContain('data-theme="valentine"');
        const refused = await moderate({ action: 'theme', theme: 'disco' });
        expect(refused.status).toBe(400);
        expect(await refused.json()).toEqual({ error: 'unknown-theme' });
        expect((await moderate({ pin: '0000', action: 'theme', theme: 'autumn' })).status).toBe(403);

        // A quiz without a theme is plain, so the pick and the theme of the first quiz are both gone.
        expect((await moderate({ action: 'reset', quiz: 'bare' })).status).toBe(200);
        expect(await firstPresenterView(base)).toMatchObject({ quiz: 'bare', theme: 'plain' });
        expect((await moderate({ action: 'reset', quiz: 'themed' })).status).toBe(200);
        expect(await firstPresenterView(base)).toMatchObject({ quiz: 'themed', theme: 'spring' });

        cli.child.stdin.write('q\n');
        expect((await cli.exited).code).toBe(0);
    });

    it('rejects a quiz whose front matter names an unknown theme', async () => {
        const quizPath = path.join(directory, 'disco.md');
        await writeFile(quizPath, `---\ntheme: disco\n---\n\n${await readFile(fixturePath, 'utf8')}`);
        const result = await runCli(['serve', quizPath, '--port', '0']);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain('Unknown theme "disco"');
    });

    it('names the themes in the help and when --theme is unknown', async () => {
        const help = await runCli(['help']);
        expect(help.stdout).toContain('--theme <name>');
        expect(help.stdout).toContain('plain, christmas, autumn, spring, valentine, underwater');
        const result = await runCli(['serve', fixturePath, '--theme', 'disco']);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('Invalid theme "disco"; expected one of plain, christmas, autumn, spring, valentine, underwater.');
    });

    it('serves the quiz, writes a log file and stops cleanly on "q"', async () => {
        const logPath = path.join(directory, 'quiz.log');
        const cli = startCli([
            'serve', fixturePath,
            '--port', '0',
            '--state-file', path.join(directory, 'state.json'),
            '--moderator-pin', '2468',
            '--log-file', logPath,
        ]);
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        await cli.waitForOutput(/PIN 2468/);

        const response = await fetch(presenterUrl);
        expect(response.status).toBe(200);
        const check = await fetch(new URL('/api/moderator', presenterUrl), {
            method: 'POST',
            body: JSON.stringify({ pin: '2468', action: 'check' }),
        });
        expect(check.status).toBe(200);

        cli.child.stdin.write('q\n');
        const result = await cli.exited;
        expect(result.code).toBe(0);
        expect(result.stdout).toMatch(/Starting quiz v/);
        expect(result.stdout).toMatch(/- Media folder: none\n/);
        expect(result.stdout).toMatch(/Stopped quiz after .+ with status: ok/);

        const log = await readFile(logPath, 'utf8');
        expect(log).toMatch(/^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] \*\*\[INFO\]\*\* {2}Starting quiz v/);
        expect(log).not.toContain('2468');
    });

    it('serves the media folder beside the quiz file and names it at startup', async () => {
        const quizPath = path.join(directory, 'flags.md');
        await copyFile(fixturePath, quizPath);
        await mkdir(path.join(directory, 'flags'));
        await writeFile(path.join(directory, 'flags', 'be.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
        await writeFile(path.join(directory, 'flags', 'nl.png'), 'png');
        await writeFile(path.join(directory, 'flags', 'README.md'), 'not media');
        const cli = startCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'flags.json')]);
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);

        const svg = await fetch(new URL('/media/be.svg', presenterUrl));
        expect(svg.status).toBe(200);
        expect(svg.headers.get('content-type')).toBe('image/svg+xml');
        expect((await fetch(new URL('/media/README.md', presenterUrl))).status).toBe(404);

        cli.child.stdin.write('q\n');
        const result = await cli.exited;
        expect(result.code).toBe(0);
        expect(result.stdout).toMatch(/- Media folder: flags \(2 files\)\n/);
    });

    it('closes an opened question by itself after --time-limit seconds, which overrides the quiz', async () => {
        const quizPath = path.join(directory, 'timed.md');
        await writeFile(quizPath, '---\ntime-limit: 600\n---\n\n# Timed\n\n# Vraag 1\n\nWhich?\n\nA. One (Correct)\nB. Two\n');
        const cli = startCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'timed.json'), '--moderator-pin', '1357', '--time-limit', '5']);
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const post = (pathname, body) => fetch(new URL(pathname, base), { method: 'POST', body: JSON.stringify(body) });
        await post('/api/join', { code: (await firstPresenterView(base)).code, name: 'Anna' });
        for (const expected of ['start', 'next', 'open']) {
            expect((await post('/api/moderator', { pin: '1357', action: 'next', expected })).status, expected).toBe(200);
        }
        const open = await firstPresenterView(base);
        expect(open.slide.phase).toBe('open');
        expect(open.remainingMs).toBeGreaterThan(3000);
        await new Promise((resolve) => setTimeout(resolve, open.remainingMs + 500));
        expect((await firstPresenterView(base)).slide).toMatchObject({ phase: 'closed', correct: 'A' });

        cli.child.stdin.write('q\n');
        const result = await cli.exited;
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('- Time limit: 5 seconds per question (from --time-limit)');
    });

    it('uploads a quiz to a running server, starts it, and plays a question', async () => {
        const quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        await copyFile(fixturePath, path.join(quizzes, 'first.md'));
        const cli = startCli(['serve', 'first', '--port', '0', '--state-file', path.join(directory, 'state.json'), '--moderator-pin', '1357', '--time-limit', '60'],
            { QUIZ_QUIZZES_DIRECTORY: quizzes });
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const post = (pathname, body) => fetch(new URL(pathname, base), { method: 'POST', body: JSON.stringify({ pin: '1357', ...body }) });
        expect(await firstPresenterView(base)).toMatchObject({ quiz: 'first', theme: 'plain' });
        const markdown = '---\nlanguage: it\ntheme: underwater\n---\n\n# Second\n\n# Question 1\n\nWhich?\n\nA. One\nB. Two (Correct)\n';
        expect((await post('/api/quizzes', { file: 'second.md', markdown })).status).toBe(200);
        expect(await readFile(path.join(quizzes, 'second.md'), 'utf8')).toBe(markdown);
        expect((await post('/api/moderator', { action: 'reset', quiz: 'second' })).status).toBe(200);

        const lobby = await firstPresenterView(base);
        expect(lobby).toMatchObject({ quizTitle: 'Second', language: 'it', theme: 'underwater', stage: 'lobby' });
        const { token } = await (await post('/api/join', { code: lobby.code, name: 'Anna' })).json();
        for (const expected of ['start', 'next', 'open']) {
            expect((await post('/api/moderator', { action: 'next', expected })).status, expected).toBe(200);
        }
        expect((await firstPresenterView(base)).remainingMs).toBeGreaterThan(50_000);
        expect((await post('/api/answer', { token, answer: 'B' })).status).toBe(200);
        expect((await post('/api/moderator', { action: 'next', expected: 'close' })).status).toBe(200);
        expect((await firstPresenterView(base)).players[0]).toMatchObject({ name: 'Anna', score: 1 });

        cli.child.stdin.write('q\n');
        expect((await cli.exited).code).toBe(0);
    });

    it('keeps the language of --language and the theme of --theme when the moderator chooses another quiz', async () => {
        const quizzes = path.join(directory, 'quizzes');
        await mkdir(quizzes);
        await copyFile(fixturePath, path.join(quizzes, 'first.md'));
        await writeFile(path.join(quizzes, 'second.md'), '---\nlanguage: it\ntheme: spring\n---\n\n# Second\n\n# Question 1\n\nWhich?\n\nA. One\nB. Two (Correct)\n');
        const cli = startCli(['serve', 'first', '--port', '0', '--state-file', path.join(directory, 'state.json'), '--moderator-pin', '1357', '--language', 'fr', '--theme', 'autumn'],
            { QUIZ_QUIZZES_DIRECTORY: quizzes });
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const body = JSON.stringify({ pin: '1357', action: 'reset', quiz: 'second' });
        expect((await fetch(new URL('/api/moderator', base), { method: 'POST', body })).status).toBe(200);
        expect(await firstPresenterView(base)).toMatchObject({ quizTitle: 'Second', language: 'fr', theme: 'autumn' });
        cli.child.stdin.write('q\n');
        expect((await cli.exited).code).toBe(0);
    });

    it('serves a quiz that mixes two, four and six answers per question', async () => {
        const answers = (count, correct) => 'ABCDEF'.slice(0, count).split('')
            .map((letter) => `${letter}. Answer ${letter}${letter === correct ? ' (Correct)' : ''}`).join('\n');
        const quizPath = path.join(directory, 'mixed.md');
        await writeFile(quizPath, [
            '# Mixed',
            `# Vraag 1 - Two\n\nWhich one?\n\n${answers(2, 'B')}`,
            `# Vraag 2 - Four\n\nWhich one?\n\n${answers(4, 'C')}`,
            `# Vraag 3 - Six\n\nWhich one?\n\n${answers(6, 'F')}`,
        ].join('\n\n'));
        const cli = startCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'mixed.json'), '--moderator-pin', '1357']);
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const post = (pathname, body) => fetch(new URL(pathname, base), { method: 'POST', body: JSON.stringify(body) });
        const presenterView = () => firstPresenterView(base);

        const { token } = await (await post('/api/join', { code: (await presenterView()).code, name: 'Anna' })).json();
        const seen = [];
        while (seen.length < 3) {
            expect((await post('/api/moderator', { pin: '1357', action: 'next' })).status).toBe(200);
            const { slide } = await presenterView();
            if (slide?.kind === 'question' && slide.phase === 'open') {
                seen.push(slide.answers.map((answer) => answer.letter).join(''));
                const last = seen.at(-1).at(-1);
                expect((await post('/api/answer', { token, answer: last })).status, last).toBe(200);
            }
        }
        expect(seen).toEqual(['AB', 'ABCD', 'ABCDEF']);

        cli.child.stdin.write('q\n');
        expect((await cli.exited).code).toBe(0);
    });

    it('serves a quiz with four image answers and their files', async () => {
        const quizPath = path.join(directory, 'flags.md');
        await writeFile(quizPath, '# Flags\n\n# Vraag 1 - Belgium\n\nWhich flag is Belgian?\n\n'
            + 'A. ![Flag A](flag-a.svg)\nB. ![Flag B](flag-b.svg) (Correct)\nC. ![Flag C](flag-c.svg)\nD. ![Flag D](flag-d.svg)\n');
        await mkdir(path.join(directory, 'flags'));
        for (const letter of 'abcd') {
            await writeFile(path.join(directory, 'flags', `flag-${letter}.svg`), '<svg xmlns="http://www.w3.org/2000/svg"/>');
        }
        const cli = startCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'flags.json'), '--moderator-pin', '1357']);
        const [, presenterUrl] = await cli.waitForOutput(/Presenter screen:\s+(http:\/\/localhost:\d+\/presenter)/);
        const base = new URL('/', presenterUrl);
        const join = { code: (await firstPresenterView(base)).code, name: 'Anna' };
        expect((await fetch(new URL('/api/join', base), { method: 'POST', body: JSON.stringify(join) })).status).toBe(200);
        let slide = null;
        while (slide?.kind !== 'question') {
            const next = await fetch(new URL('/api/moderator', base), { method: 'POST', body: JSON.stringify({ pin: '1357', action: 'next' }) });
            expect(next.status).toBe(200);
            ({ slide } = await firstPresenterView(base));
        }
        expect(slide.answers).toEqual(['A', 'B', 'C', 'D'].map((letter) => ({
            letter,
            text: '',
            image: { url: `/media/flag-${letter.toLowerCase()}.svg`, alt: `Flag ${letter}` },
        })));
        for (const answer of slide.answers) {
            expect((await fetch(new URL(answer.image.url, base))).status, answer.letter).toBe(200);
        }

        cli.child.stdin.write('q\n');
        const result = await cli.exited;
        expect(result.code).toBe(0);
        expect(result.stdout).toMatch(/- Media folder: flags \(4 files\)\n/);
    });

    it('refuses a quiz with seven answers and names the question', async () => {
        const quizPath = path.join(directory, 'seven.md');
        await writeFile(quizPath, '# Seven\n\n# Vraag 1 - Too many\n\nWhich one?\n\nA. a (Correct)\nB. b\nC. c\nD. d\nE. e\nF. f\nG. g\n');
        const result = await runCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'seven.json')]);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain('"Vraag 1 - Too many" needs two to six answers');
    });

    it('refuses a quiz whose media folder lacks an image and names the question and the file', async () => {
        const quizPath = path.join(directory, 'flags.md');
        await writeFile(quizPath, '# Flags\n\n# Vraag 1 - Belgium\n\nWhich flag?\n\n![A flag](be.svg)\n\nA. Belgium (Correct)\nB. Germany\n');
        await mkdir(path.join(directory, 'flags'));
        const result = await runCli(['serve', quizPath, '--port', '0', '--state-file', path.join(directory, 'flags.json')]);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain('flags.md: Question "Vraag 1 - Belgium" shows the image "be.svg", which is missing from the media folder "flags/".');
    });

    describe('banks', () => {
        // A data folder with the valid fixture bank and, when asked, a bank whose bank.json breaks two rules.
        async function dataFolder({ broken = false } = {}) {
            const dataPath = path.join(directory, 'data');
            await cp(banksFixturePath, dataPath, { recursive: true });
            if (broken) {
                await mkdir(path.join(dataPath, 'broken-bank'));
                await writeFile(path.join(dataPath, 'broken-bank', 'bank.json'), JSON.stringify({ format: 1, title: 'Broken', language: 'nl', questions: [] }));
            }
            return { QUIZ_DATA_DIRECTORY: dataPath };
        }

        it('lists the banks as text, with the tags when verbose', async () => {
            const env = await dataFolder();
            const text = await runCli(['banks', 'list'], env);
            expect(text.code).toBe(0);
            expect(text.stdout).toMatch(/^sample-bank\s+Sample bank\s+3 questions, languages nl, fr, 2 tags\n$/);

            const verbose = await runCli(['banks', 'list', '--verbose'], env);
            expect(verbose.code).toBe(0);
            expect(verbose.stdout).toContain('    danger (1)\n    recognize (2)\n');
        });

        it('lists the items, the templates, and the pool of a bank with items', async () => {
            const env = await dataFolder();
            await cp(itemBanksFixturePath, env.QUIZ_DATA_DIRECTORY, { recursive: true });
            const text = await runCli(['banks', 'list'], env);
            expect(text.code).toBe(0);
            expect(text.stdout).toContain('3 questions, languages nl, fr, 2 tags\n');
            expect(text.stdout).toMatch(/sample-countries\s+Sample countries\s+0 questions, 7 items, 3 templates, a pool of 18 questions, languages en, nl, 5 tags\n/);

            const verbose = await runCli(['banks', 'list', '--verbose'], env);
            expect(verbose.stdout).toContain('    template flag-to-name (6 questions)\n    template name-to-capital (6 questions)\n    template name-to-flag (6 questions)\n');
        });

        it('lists the banks as one JSON document', async () => {
            const json = await runCli(['banks', 'list', '--format', 'json'], await dataFolder({ broken: true }));
            expect(json.code).toBe(0);
            const banks = JSON.parse(json.stdout);
            expect(banks.map((bank) => bank.name)).toEqual(['broken-bank', 'sample-bank']);
            expect(banks[1]).toEqual({
                name: 'sample-bank',
                title: 'Sample bank',
                language: 'nl',
                translations: ['fr'],
                questions: 3,
                items: 0,
                templates: {},
                pool: 3,
                tags: { danger: 1, recognize: 2 },
                error: null,
            });
            expect(banks[0].error).toContain('"questions" must be a list of at least one question.');
        });

        it('checks one bank or all banks and exits 1 on a problem', async () => {
            const env = await dataFolder({ broken: true });
            const valid = await runCli(['banks', 'check', 'sample-bank'], env);
            expect(valid.code).toBe(0);
            expect(valid.stdout).toBe('sample-bank: ok\n');

            const all = await runCli(['banks', 'check'], env);
            expect(all.code).toBe(1);
            expect(all.stdout).toContain('broken-bank: bank.json "questions" must be a list of at least one question.\n');
            expect(all.stdout).toContain('broken-bank: SOURCES.md is missing;');
            expect(all.stdout).toContain('sample-bank: ok\n');

            const json = await runCli(['banks', 'check', '--format', 'json'], env);
            expect(json.code).toBe(1);
            const results = JSON.parse(json.stdout);
            expect(results.map((result) => [result.name, result.problems.length])).toEqual([['broken-bank', 2], ['sample-bank', 0]]);
        });

        it('exits 2 for an unknown bank, a missing action, or extra arguments', async () => {
            const env = await dataFolder();
            const unknown = await runCli(['banks', 'check', 'nope'], env);
            expect(unknown.code).toBe(2);
            expect(unknown.stderr).toContain('Bank "nope" not found. Available banks: sample-bank.');
            for (const args of [['banks'], ['banks', 'dance'], ['banks', 'list', 'extra'], ['banks', 'check', 'a', 'b'], ['banks', 'list', '--format', 'xml']]) {
                const result = await runCli(args, env);
                expect(result.code, args.join(' ')).toBe(2);
                expect(result.stderr, args.join(' ')).toContain('**[ERROR]**');
            }
            expect((await runCli(['banks'], env)).stderr).toContain('quiz banks list');
        });

        it('names both bank commands in the help', async () => {
            const result = await runCli(['help']);
            expect(result.stdout).toContain('quiz banks list');
            expect(result.stdout).toContain('quiz banks check [<bank>]');
        });
    });
});
