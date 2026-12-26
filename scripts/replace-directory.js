// Replaces a folder as a whole and never deletes the only copy of its content.
// The import scripts use it to swap a new question bank in.

import { existsSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

// Windows refuses to move a folder while a program, such as a virus scanner, has one of its files open.
const RENAME_ATTEMPTS = 10;
const RENAME_WAIT = 500;
const RETRY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

export class ReplaceDirectoryError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = 'ReplaceDirectoryError';
    }
}

async function renameWithRetry(from, to, rename, wait) {
    for (let attempt = 1; ; attempt++) {
        try {
            rename(from, to);
            return;
        }
        catch (error) {
            if (!RETRY_CODES.has(error.code) || attempt >= RENAME_ATTEMPTS) {
                throw error;
            }
            await new Promise((resolve) => setTimeout(resolve, wait));
        }
    }
}

function failure(target, outcome, error) {
    return new ReplaceDirectoryError(
        `The folder ${target} could not be replaced; ${outcome}. Close the programs that use it and try again. Cause: ${error.message}`,
        { cause: error },
    );
}

/**
 * Replaces the target folder by the staged folder.
 * The old folder waits beside the target as `.{name}-old` and moves back when the staged folder cannot take its place.
 * A backup that an earlier run left without a target is the only copy, so it stays until the new folder is in place.
 * @param {string} staged the folder that holds the new content, on the same drive
 * @param {string} target the folder to replace, which may be missing
 * @param {{ rename?: function, wait?: number }} options the rename function and the milliseconds between attempts
 * @returns {Promise<void>}
 * @throws {ReplaceDirectoryError} when a folder cannot be moved; the message tells where the old folder is
 */
export async function replaceDirectory(staged, target, { rename = renameSync, wait = RENAME_WAIT } = {}) {
    const backup = path.join(path.dirname(target), `.${path.basename(target)}-old`);
    if (existsSync(target)) {
        rmSync(backup, { recursive: true, force: true });
        try {
            await renameWithRetry(target, backup, rename, wait);
        }
        catch (error) {
            throw failure(target, 'the old folder is unchanged', error);
        }
    }
    try {
        await renameWithRetry(staged, target, rename, wait);
    }
    catch (error) {
        if (!existsSync(backup)) {
            throw failure(target, 'there was no old folder', error);
        }
        try {
            await renameWithRetry(backup, target, rename, wait);
        }
        catch {
            throw failure(target, `the old folder is now ${backup}`, error);
        }
        throw failure(target, 'the old folder is unchanged', error);
    }
    rmSync(backup, { recursive: true, force: true });
}
