import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const cliPath = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const LONG = 'A very long sentence that keeps going to fill the page. '.repeat(40);

let directory;
let quizPath;

beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'quiz-export-'));
    quizPath = path.join(directory, 'flags.md');
    await mkdir(path.join(directory, 'flags'));
    await writeFile(path.join(directory, 'flags', 'be.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="900"><rect width="300" height="900" fill="red"/></svg>');
    await writeFile(quizPath, [
        '# Flags',
        '# Rules\n\nNot a question.',
        '# Vraag 1 - Plain\n\nWhich one?\n\nA. One\nB. Two (Correct)',
        '# Vraag 2 - Tall image\n\nWhich flag?\n\n![A flag](be.svg)\n\nA. ![x](be.svg)\nB. ![y](be.svg) (Correct)\nC. Three\nD. Four\nE. Five\nF. Six',
        `# Vraag 3 - Long\n\n${LONG}\n\nA. ${LONG}\nB. Short (Correct)`,
    ].join('\n\n'));
});

afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
});

function runExport(...args) {
    return new Promise((resolve) => {
        execFile(process.execPath, [cliPath, 'export', ...args], { cwd: directory }, (error, stdout, stderr) => {
            resolve({ code: error ? error.code : 0, stdout, stderr });
        });
    });
}

async function pageCount(file) {
    const content = await readFile(file, 'latin1');
    expect(content.startsWith('%PDF-')).toBe(true);
    return content.match(/\/Type\s*\/Page\b/g).length;
}

describe('quiz export', () => {
    it('writes a questions PDF with one page per question and a condensed answers PDF', async () => {
        const output = path.join(directory, 'out');
        const result = await runExport(quizPath, '--output', output, '--format', 'json');
        expect(result.stderr).toBe('');
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report.files.map((file) => [file.kind, path.basename(file.path), file.pages])).toEqual([
            ['questions', 'flags-questions.pdf', 3],
            ['answers', 'flags-answers.pdf', 1],
        ]);
        expect((await readdir(output)).sort()).toEqual(['flags-answers.pdf', 'flags-questions.pdf']);
        for (const file of report.files) {
            expect(await pageCount(file.path), file.kind).toBe(file.pages);
        }
    });

    it('writes nothing in a dry run', async () => {
        const output = path.join(directory, 'out');
        const result = await runExport(quizPath, '--output', output, '--dry-run');
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('flags-questions.pdf');
        await expect(access(output)).rejects.toThrow();
    });

    it('exits 2 without a quiz and 1 for an unknown quiz or browser', async () => {
        const missing = await runExport();
        expect(missing.code).toBe(2);
        expect(missing.stderr).toContain('sport-2026');
        expect((await runExport('no-such-quiz')).code).toBe(1);
        const browser = await runExport(quizPath, '--browser', path.join(directory, 'nope.exe'));
        expect(browser.code).toBe(1);
        expect(browser.stderr).toContain('nope.exe');
    });
});
