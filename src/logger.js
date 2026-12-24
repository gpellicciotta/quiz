// Operational logging: readable lines on the console, timestamped entries in an optional log file.

import { appendFileSync } from 'node:fs';

export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'];

const INDICATOR_WIDTH = 11;

function indicator(level) {
    return `**[${level}]**`.padEnd(INDICATOR_WIDTH);
}

function indentContinuation(prefix, message) {
    return prefix + message.split('\n').join('\n' + ' '.repeat(prefix.length));
}

function utcTimestamp(date) {
    return `[${date.toISOString().slice(0, 19).replace('T', ' ')}]`;
}

/**
 * @param {object} [options]
 * @param {string} [options.level] threshold, one of LOG_LEVELS
 * @param {boolean} [options.verbose] show progress detail at INFO severity
 * @param {string | null} [options.filePath] log file to append to
 */
export function createLogger({
    level = 'INFO',
    verbose = false,
    filePath = null,
    stdout = process.stdout,
    stderr = process.stderr,
    now = () => new Date(),
} = {}) {
    const threshold = LOG_LEVELS.indexOf(level);

    function log(severity, message, origin = null) {
        if (LOG_LEVELS.indexOf(severity) < threshold) {
            return;
        }
        const label = origin ? `<${origin}> ` : '';
        const toStderr = severity === 'WARN' || severity === 'ERROR';
        const consolePrefix = (severity === 'INFO' ? '' : indicator(severity) + ' ') + label;
        (toStderr ? stderr : stdout).write(indentContinuation(consolePrefix, message) + '\n');
        if (filePath) {
            const filePrefix = `${utcTimestamp(now())} ${indicator(severity)} ${label}`;
            appendFileSync(filePath, indentContinuation(filePrefix, message) + '\n', 'utf8');
        }
    }

    return {
        debug: (message, origin) => log('DEBUG', message, origin),
        info: (message, origin) => log('INFO', message, origin),
        warn: (message, origin) => log('WARN', message, origin),
        error: (message, origin) => log('ERROR', message, origin),
        // Progress detail: INFO in verbose mode, DEBUG otherwise.
        detail: (message, origin) => log(verbose ? 'INFO' : 'DEBUG', message, origin),
    };
}
