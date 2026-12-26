import { existsSync, renameSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { replaceDirectory, ReplaceDirectoryError } from '../scripts/replace-directory.js';

describe('replaceDirectory', () => {
    let directory;
    let staged;
    let target;
    let backup;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-replace-directory-'));
        staged = path.join(directory, '.import', 'bank');
        target = path.join(directory, 'bank');
        backup = path.join(directory, '.bank-old');
        await mkdir(staged, { recursive: true });
        await mkdir(target);
        await writeFile(path.join(staged, 'new.txt'), 'new');
        await writeFile(path.join(target, 'old.txt'), 'old');
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    const refused = () => Object.assign(new Error('operation not permitted'), { code: 'EPERM' });

    // Refuses the first moves from the given folder, by default all of them.
    function refuse(folder, times = Infinity) {
        let refusals = 0;
        return (from, to) => {
            if (from === folder && refusals < times) {
                refusals += 1;
                throw refused();
            }
            renameSync(from, to);
        };
    }

    it('moves the staged folder into place and removes the old one', async () => {
        await replaceDirectory(staged, target);
        expect(await readdir(target)).toEqual(['new.txt']);
        expect((await readdir(directory)).sort()).toEqual(['.import', 'bank']);
    });

    it('moves the staged folder into place when there is no old folder', async () => {
        await rm(target, { recursive: true });
        await replaceDirectory(staged, target);
        expect(await readdir(target)).toEqual(['new.txt']);
    });

    it('retries a move that Windows refuses for a moment', async () => {
        await replaceDirectory(staged, target, { rename: refuse(staged, 2), wait: 1 });
        expect(await readdir(target)).toEqual(['new.txt']);
    });

    it('leaves the old folder alone when it cannot be moved away', async () => {
        const replaced = replaceDirectory(staged, target, { rename: refuse(target), wait: 1 });
        await expect(replaced).rejects.toThrow(ReplaceDirectoryError);
        await expect(replaced).rejects.toThrow(/old folder is unchanged.*operation not permitted/s);
        expect(await readdir(target)).toEqual(['old.txt']);
    });

    it('puts the old folder back when the staged folder cannot be moved into place', async () => {
        const replaced = replaceDirectory(staged, target, { rename: refuse(staged), wait: 1 });
        await expect(replaced).rejects.toThrow(/old folder is unchanged/);
        expect(await readdir(target)).toEqual(['old.txt']);
        expect(existsSync(backup)).toBe(false);
    });

    it('keeps the backup outside the staging folder and names it when the old folder cannot be put back', async () => {
        const rename = (from, to) => (from === target ? renameSync(from, to) : refuse(from)(from, to));
        const replaced = replaceDirectory(staged, target, { rename, wait: 1 });
        await expect(replaced).rejects.toThrow(/\.bank-old/);
        expect(await readdir(backup)).toEqual(['old.txt']);
    });

    it('keeps a backup that is the only copy until the new folder is in place', async () => {
        renameSync(target, backup);
        await expect(replaceDirectory(staged, target, { rename: refuse(staged), wait: 1 })).rejects.toThrow(ReplaceDirectoryError);
        expect(await readdir(target)).toEqual(['old.txt']);

        renameSync(target, backup);
        await replaceDirectory(staged, target);
        expect(await readdir(target)).toEqual(['new.txt']);
        expect(existsSync(backup)).toBe(false);
    });

    it('does not retry an error that waiting cannot solve', async () => {
        let attempts = 0;
        const rename = () => {
            attempts += 1;
            throw Object.assign(new Error('no such file'), { code: 'ENOENT' });
        };
        await expect(replaceDirectory(staged, target, { rename, wait: 1 })).rejects.toThrow(/no such file/);
        expect(attempts).toBe(1);
    });
});
