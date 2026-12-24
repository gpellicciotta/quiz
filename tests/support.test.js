import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger.js';
import { pickLanAddress } from '../src/network.js';

function ipv4(address, internal = false) {
    return { address, family: 'IPv4', internal };
}

describe('pickLanAddress', () => {
    it('prefers the home wifi address over virtual and VPN adapters', () => {
        const interfaces = {
            'Tailscale': [ipv4('100.95.179.36')],
            'vEthernet (Default Switch)': [ipv4('172.22.80.1')],
            'Wi-Fi': [{ address: 'fe80::1', family: 'IPv6', internal: false }, ipv4('192.168.129.2')],
            'vEthernet (nat)': [ipv4('172.23.240.1')],
            'Loopback Pseudo-Interface 1': [ipv4('127.0.0.1', true)],
        };
        expect(pickLanAddress(interfaces)).toBe('192.168.129.2');
    });

    it('falls back to another private address', () => {
        expect(pickLanAddress({ eth0: [ipv4('10.0.0.7')], docker0: [ipv4('172.17.0.1')] })).toBe('10.0.0.7');
    });

    it('returns null when there is no network', () => {
        expect(pickLanAddress({ lo: [ipv4('127.0.0.1', true)] })).toBeNull();
    });
});

describe('createLogger', () => {
    let directory;

    afterEach(async () => {
        if (directory) {
            await rm(directory, { recursive: true, force: true });
            directory = null;
        }
    });

    function capture(options = {}) {
        const out = [];
        const err = [];
        const logger = createLogger({
            ...options,
            stdout: { write: (text) => out.push(text) },
            stderr: { write: (text) => err.push(text) },
        });
        return { logger, out, err };
    }

    it('writes info without an indicator to stdout and warnings and errors to stderr', () => {
        const { logger, out, err } = capture();
        logger.info('Started');
        logger.warn('Careful', 'server');
        logger.error('Broken');
        expect(out).toEqual(['Started\n']);
        expect(err).toEqual(['**[WARN]**  <server> Careful\n', '**[ERROR]** Broken\n']);
    });

    it('drops entries below the threshold and shows debug entries when asked', () => {
        const quiet = capture();
        quiet.logger.debug('hidden');
        expect(quiet.out).toEqual([]);

        const loud = capture({ level: 'DEBUG' });
        loud.logger.debug('shown');
        expect(loud.out).toEqual(['**[DEBUG]** shown\n']);
    });

    it('shows detail entries only in verbose mode', () => {
        const quiet = capture();
        quiet.logger.detail('progress');
        expect(quiet.out).toEqual([]);

        const verbose = capture({ verbose: true });
        verbose.logger.detail('progress');
        expect(verbose.out).toEqual(['progress\n']);
    });

    it('indents continuation lines to the start of the message', () => {
        const { logger, err } = capture();
        logger.warn('first\nsecond');
        expect(err).toEqual(['**[WARN]**  first\n            second\n']);
    });

    it('prefixes log file entries with a UTC timestamp and a padded severity', async () => {
        directory = await mkdtemp(path.join(tmpdir(), 'quiz-log-'));
        const filePath = path.join(directory, 'quiz.log');
        const { logger } = capture({ filePath, now: () => new Date('2026-12-24T10:48:13.500Z') });
        logger.info('Starting\n- Port: 1');
        logger.error('Broken');
        const lines = (await readFile(filePath, 'utf8')).split('\n');
        expect(lines).toEqual([
            '[2026-12-24 10:48:13] **[INFO]**  Starting',
            '                                  - Port: 1',
            '[2026-12-24 10:48:13] **[ERROR]** Broken',
            '',
        ]);
    });
});
