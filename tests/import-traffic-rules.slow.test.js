import { execFile } from 'node:child_process';
import { mkdtemp, open, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkBank } from '../src/banks.js';
import { BANK_NAME } from '../scripts/import-traffic-rules.js';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/import-traffic-rules.js', import.meta.url));
const fixtureSource = fileURLToPath(new URL('./fixtures/traffic-rules-source/', import.meta.url));

// Only Windows refuses to move a folder that holds an open file.
describe.runIf(process.platform === 'win32')('the import script on Windows', () => {
    let data;
    let bank;

    beforeEach(async () => {
        data = await mkdtemp(path.join(tmpdir(), 'quiz-import-locked-'));
        bank = path.join(data, BANK_NAME);
    });

    afterEach(async () => {
        await rm(data, { recursive: true, force: true });
    });

    it('keeps the old bank while a program holds one of its files open, and replaces it afterwards', async () => {
        const args = [script, '--source', fixtureSource, '--data', data];
        await run(process.execPath, args);
        const old = await readdir(bank, { recursive: true });
        const held = await open(path.join(bank, 'media', 'signs', 'a1a.svg'), 'r');
        try {
            const error = await run(process.execPath, args).catch((failure) => failure);
            expect(error.code).toBe(1);
            expect(error.stderr).toMatch(/^Error: .*old folder is unchanged/);
            expect(error.stderr).not.toContain('    at ');
            expect(await readdir(bank, { recursive: true })).toEqual(old);
            expect(checkBank(data, BANK_NAME)).toEqual([]);
        }
        finally {
            await held.close();
        }
        await run(process.execPath, args);
        expect(await readdir(data)).toEqual([BANK_NAME]);
        expect(checkBank(data, BANK_NAME)).toEqual([]);
    });
});
