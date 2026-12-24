import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const cliPath = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const fixturePath = fileURLToPath(new URL('./fixtures/sample-quiz.md', import.meta.url));

let directory;
let running;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'kerstquiz-cli-'));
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
function startCli(args) {
  const child = spawn(process.execPath, [cliPath, ...args], { cwd: directory, stdio: ['pipe', 'pipe', 'pipe'] });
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

function runCli(args) {
  const cli = startCli(args);
  cli.child.stdin.end();
  return cli.exited;
}

describe('kerstquiz CLI', () => {
  it('prints a single version line', async () => {
    for (const args of [['version'], ['--version']]) {
      const result = await runCli(args);
      expect(result.code).toBe(0);
      expect(result.stdout).toMatch(/^kerstquiz v\d+\.\d+\.\d+ - Copyright \(c\) \d{4} .+\n$/);
    }
  });

  it('prints help with usage, subcommands, options and exit codes', async () => {
    for (const args of [['help'], ['--help'], ['-h'], ['help', '--verbose']]) {
      const result = await runCli(args);
      expect(result.code, args.join(' ')).toBe(0);
      expect(result.stdout).toMatch(/^kerstquiz v/);
      for (const part of ['Usage:', 'Subcommands:', 'serve', 'Options:', '--port', '--new-game', 'Exit codes:']) {
        expect(result.stdout, args.join(' ')).toContain(part);
      }
    }
  });

  it('exits with code 2 on invalid arguments', async () => {
    for (const args of [['--bogus'], ['dance'], ['serve', '--port', 'abc'], ['serve', '--log-level', 'LOUD']]) {
      const result = await runCli(args);
      expect(result.code, args.join(' ')).toBe(2);
      expect(result.stderr, args.join(' ')).toContain('**[ERROR]**');
    }
  });

  it('exits with code 1 when the questions file is missing', async () => {
    const result = await runCli(['serve', '--port', '0', '--questions', path.join(directory, 'missing.md')]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('**[ERROR]**');
  });

  it('serves the quiz, writes a log file and stops cleanly on "q"', async () => {
    const logPath = path.join(directory, 'quiz.log');
    const cli = startCli([
      'serve',
      '--port', '0',
      '--questions', fixturePath,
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
    expect(result.stdout).toMatch(/Starting kerstquiz v/);
    expect(result.stdout).toMatch(/Stopped kerstquiz after .+ with status: ok/);

    const log = await readFile(logPath, 'utf8');
    expect(log).toMatch(/^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] \*\*\[INFO\]\*\* {2}Starting kerstquiz v/);
    expect(log).not.toContain('2468');
  });
});
