import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadBank } from '../src/banks.js';
import { loadQuiz } from '../src/quizzes.js';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const devops = path.join(root, 'scripts', 'devops.py');
const script = path.join(root, 'scripts', 'generate-quiz.js');
const BANK = 'belgian-traffic-rules';

let directory;

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-generate-slow-'));
});

afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
});

async function capture(command, args) {
    try {
        const { stdout, stderr } = await run(command, args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
        return { code: 0, stdout, stderr };
    }
    catch (error) {
        return { code: error.code, stdout: error.stdout, stderr: error.stderr };
    }
}

describe('devops generate', () => {
    it('writes a seeded draw from the traffic bank that loadQuiz accepts', async () => {
        const result = await capture('python', [devops, 'generate', BANK, '--quizzes', directory, '--seed', '2026', '--name', 'traffic']);
        expect(result.stderr).toBe('');
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('seed 2026');
        const loaded = loadQuiz(directory, 'traffic');
        expect(loaded.quiz.language).toBe('nl');
        expect(loaded.quiz.slides.filter((slide) => slide.kind === 'question')).toHaveLength(20);
    });

    it('passes --format json through as one JSON document', async () => {
        const result = await capture('python', [devops, 'generate', BANK, '--quizzes', directory, '--seed', '1', '--tags', 'identify', '--length', '3', '--dry-run', '--format', 'json']);
        expect(result.code).toBe(0);
        expect(JSON.parse(result.stdout)).toMatchObject({ bank: BANK, seed: 1, tags: ['identify'], dryRun: true });
        expect(await readdir(directory)).toEqual([]);
    });

    it('passes --templates through to the generator', async () => {
        const result = await capture('python', [devops, 'generate', BANK, '--quizzes', directory, '--templates', 'flag-to-name', '--dry-run']);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('no template "flag-to-name"; it has no templates');
    });

    it('exits 2 for an unknown bank and lists the banks', async () => {
        const result = await capture('python', [devops, 'generate', 'no-such-bank', '--quizzes', directory]);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain(`Available banks: ${BANK}`);
    });
});

describe('the traffic bank', () => {
    const bank = loadBank(path.join(root, 'data'), BANK);

    // generateQuiz checks that each question parses back to the bank text, so a written quiz proves the round trip.
    it.each([bank.language, ...Object.keys(bank.translations)])('round-trips every question in %s', async (language) => {
        const result = await capture(process.execPath, [script, BANK, '--length', 'all', '--language', language, '--seed', '3', '--quizzes', directory]);
        expect(result.stderr).toBe('');
        expect(result.code).toBe(0);
        const loaded = loadQuiz(directory, BANK);
        expect(loaded.quiz.slides.filter((slide) => slide.kind === 'question')).toHaveLength(bank.questions.length);
    });
});
