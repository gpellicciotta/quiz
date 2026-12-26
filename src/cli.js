#!/usr/bin/env node
// Command-line entry point of the quiz server.

import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages.js';
import { createLogger, LOG_LEVELS } from './logger.js';
import { pickLanAddress } from './network.js';
import { QuizFormatError } from './questions.js';
import { listQuizzes, loadQuiz, QuizNotFoundError } from './quizzes.js';
import { createQuizServer, listMediaFiles } from './server.js';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const DEFAULT_PORT = 2512;
const QUIZZES_DIRECTORY = path.join(PROJECT_ROOT, 'quizzes');
const STATE_DIRECTORY = path.join(PROJECT_ROOT, 'work', 'games');
const COMMANDS = ['serve', 'list', 'help', 'version'];
const FORMATS = ['text', 'json'];
const STOP_WORDS = ['q', 'quit', 'stop', 'exit'];

const packageInfo = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const VERSION_LINE = `${packageInfo.name} v${packageInfo.version} - Copyright (c) ${packageInfo.author}`;

const OPTIONS = {
    'port': { type: 'string' },
    'address': { type: 'string' },
    'format': { type: 'string' },
    'state-file': { type: 'string' },
    'new-game': { type: 'boolean' },
    'language': { type: 'string' },
    'moderator-pin': { type: 'string' },
    'log-file': { type: 'string' },
    'log-level': { type: 'string' },
    'verbose': { type: 'boolean', short: 'v' },
    'debug': { type: 'boolean' },
    'help': { type: 'boolean', short: 'h' },
    'version': { type: 'boolean' },
};

const HELP = `${VERSION_LINE}

${packageInfo.description}

Usage:
  quiz serve <quiz> [options]
  quiz list [--format text|json]
  quiz help [--verbose]
  quiz version

Subcommands:
  serve <quiz>    Start the server for one quiz: a name from "quiz list", or a path to a markdown file.
  list            List the quizzes in the quizzes directory.
  help            Show this help; add --verbose for the full documentation.
  version         Show the version.

Options:
  --format <format>        Output of "list": text or json. Default: text.
  --port <number>          Port to listen on; 0 picks a free port. Default: ${DEFAULT_PORT}.
  --address <address>      Address of this computer that players use. Default: detected.
  --state-file <file>      File the running game is saved to. Default: work/games/<quiz>.json.
  --new-game               Ignore a saved game and start a new one.
  --language <code>        Language of the screens: ${LANGUAGES.join(', ')}. Default: the quiz's language, else ${DEFAULT_LANGUAGE}.
  --moderator-pin <pin>    PIN for the moderator page. Default: a random 4-digit PIN.
  --log-file <file>        Also append log entries to this file.
  --log-level <level>      Logging threshold: ${LOG_LEVELS.join(', ')}. Default: INFO.
  -v, --verbose            Log every registration and every step of the quiz.
  --debug                  Set the logging threshold to DEBUG; implies --verbose.
  -h, --help               Show this help.
  --version                Show the version.

Exit codes:
  0    The command succeeded, or the server stopped normally.
  1    A runtime error occurred, such as an unknown or invalid quiz, or a port in use.
  2    The arguments were invalid.
`;

const VERBOSE_HELP = `
Playing:
  1. Run "quiz serve <quiz>" on the computer that is connected to the big screen.
  2. Open the presenter screen address in a browser on that computer.
  3. Open the moderator address on a phone and enter the PIN the server printed.
  4. Players scan the QR code on the presenter screen, or type the address and the code.
  5. The moderator starts the quiz; registration closes at that moment.
  6. For every question the moderator shows it, opens it for answers and closes it.

Quizzes:
  Every markdown file in the quizzes directory is one quiz, named after its file.
  docs/specs/quiz-format.md describes the format.

Saved games:
  The server saves the game of each quiz after every change, so a restart continues where it stopped.
  Start with --new-game, or use the new game button on the moderator page, to begin again.

Languages:
  The screens use one language per game: ${LANGUAGES.join(', ')}.
  A quiz names its language in its front matter, as "language: <code>"; --language overrides it.
  The questions and answers stay in the language the quiz was written in.

Stopping:
  Type q and press Enter in the terminal, or press Ctrl+C.
`;

class UsageError extends Error {}

function parseCommandLine(argv) {
    let parsed;
    try {
        parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
    }
    catch (error) {
        throw new UsageError(error.message);
    }
    const { values, positionals } = parsed;
    const command = positionals[0] ?? 'help';
    if (!COMMANDS.includes(command)) {
        throw new UsageError(`Unknown subcommand "${command}".`);
    }
    const wantsHelp = Boolean(values.help || values.version) || command === 'help' || command === 'version';
    const expectedArguments = command === 'serve' ? 1 : 0;
    if (positionals.length - 1 > expectedArguments) {
        throw new UsageError(`Unexpected argument "${positionals[expectedArguments + 1]}".`);
    }
    if (command === 'serve' && positionals.length < 2 && !wantsHelp) {
        const names = listQuizzes(QUIZZES_DIRECTORY).map((quiz) => quiz.name);
        throw new UsageError(`Name the quiz to play: quiz serve <quiz>.\nAvailable quizzes: ${names.join(', ') || 'none'}.`);
    }
    const format = values.format ?? 'text';
    if (!FORMATS.includes(format)) {
        throw new UsageError(`Invalid format "${format}"; expected one of ${FORMATS.join(', ')}.`);
    }

    const port = Number(values.port ?? DEFAULT_PORT);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new UsageError(`Invalid port "${values.port}"; expected a number from 0 to 65535.`);
    }
    // An explicit --log-level wins over the threshold --debug sets.
    const logLevel = (values['log-level'] ?? (values.debug ? 'DEBUG' : 'INFO')).toUpperCase();
    if (!LOG_LEVELS.includes(logLevel)) {
        throw new UsageError(`Invalid log level "${values['log-level']}"; expected one of ${LOG_LEVELS.join(', ')}.`);
    }
    const language = values.language?.toLowerCase() ?? null;
    if (language !== null && !LANGUAGES.includes(language)) {
        throw new UsageError(`Invalid language "${values.language}"; expected one of ${LANGUAGES.join(', ')}.`);
    }
    const pin = values['moderator-pin'];
    if (pin !== undefined && !/^\d{4,8}$/.test(pin)) {
        throw new UsageError('Invalid moderator PIN; expected 4 to 8 digits.');
    }

    return {
        command,
        help: Boolean(values.help),
        version: Boolean(values.version),
        verbose: Boolean(values.verbose || values.debug),
        port,
        address: values.address ?? null,
        quizReference: positionals[1] ?? null,
        format,
        statePath: values['state-file'] ? path.resolve(values['state-file']) : null,
        newGame: Boolean(values['new-game']),
        language,
        moderatorPin: pin ?? null,
        logFile: values['log-file'] ? path.resolve(values['log-file']) : null,
        logLevel,
    };
}

function relativeToCwd(filePath) {
    return path.relative(process.cwd(), filePath).split(path.sep).join('/') || '.';
}

// The media folder of a quiz sits beside its file and carries the same name without the extension.
function mediaDirectoryOf(quizPath) {
    const directory = path.join(path.dirname(quizPath), path.basename(quizPath, path.extname(quizPath)));
    return existsSync(directory) && statSync(directory).isDirectory() ? directory : null;
}

function describeMedia(mediaDirectory) {
    if (!mediaDirectory) {
        return 'none';
    }
    const count = listMediaFiles(mediaDirectory).length;
    return `${relativeToCwd(mediaDirectory)} (${count} ${count === 1 ? 'file' : 'files'})`;
}

async function serve(options, logger) {
    const startedAt = Date.now();
    const loaded = loadQuiz(QUIZZES_DIRECTORY, options.quizReference);
    const { quiz } = loaded;
    const statePath = options.statePath ?? path.join(STATE_DIRECTORY, `${loaded.name}.json`);
    mkdirSync(path.dirname(statePath), { recursive: true });
    const language = options.language ?? quiz.language ?? DEFAULT_LANGUAGE;
    const languageSource = options.language ? '--language' : (quiz.language ? 'the quiz' : 'the default');
    const questionCount = quiz.slides.filter((slide) => slide.kind === 'question').length;
    const mediaDirectory = mediaDirectoryOf(loaded.path);
    const quizServer = createQuizServer({
        quiz,
        statePath,
        moderatorPin: options.moderatorPin,
        newGame: options.newGame,
        language,
        mediaDirectory,
        logger,
    });

    const lanAddress = options.address ?? pickLanAddress(networkInterfaces());
    if (!lanAddress) {
        logger.warn('No network address found; phones cannot join until this computer is on the wifi.', 'server');
    }
    const port = await quizServer.start({ port: options.port, publicHost: lanAddress ?? 'localhost' });

    logger.info([
        `Starting ${packageInfo.name} v${packageInfo.version} with configuration:`,
        '- Command: serve',
        `- Quiz: ${quiz.title} (${relativeToCwd(loaded.path)}, ${questionCount} questions, ${quiz.slides.length} slides)`,
        `- Media folder: ${describeMedia(mediaDirectory)}`,
        `- Language: ${language} (from ${languageSource})`,
        `- State file: ${relativeToCwd(statePath)} (${quizServer.resumed ? 'resumed the saved game' : 'new game'})`,
        `- Port: ${port}`,
        `- Player address: ${quizServer.publicUrl}`,
        `- Log level: ${options.logLevel}`,
        `- Log file: ${options.logFile ? relativeToCwd(options.logFile) : 'none'}`,
    ].join('\n'));

    // The PIN goes to the terminal only, never to the log file.
    process.stdout.write([
        '',
        `Presenter screen:  http://localhost:${port}/presenter`,
        `Players join at:   ${quizServer.publicUrl}  (code ${quizServer.game.code})`,
        `Moderator page:    ${quizServer.publicUrl}/moderator  (PIN ${quizServer.moderatorPin})`,
        '',
        'Type q and press Enter to stop.',
        '',
    ].join('\n'));

    const terminal = createInterface({ input: process.stdin });
    await new Promise((resolve) => {
        terminal.on('line', (line) => {
            if (STOP_WORDS.includes(line.trim().toLowerCase())) {
                resolve();
            }
        });
        process.once('SIGINT', resolve);
        process.once('SIGTERM', resolve);
    });
    terminal.close();
    process.stdin.destroy();

    await quizServer.stop();
    const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    logger.info(`Stopped ${packageInfo.name} after ${seconds}s with status: ok`);
}

function list(options) {
    const quizzes = listQuizzes(QUIZZES_DIRECTORY);
    if (options.format === 'json') {
        process.stdout.write(JSON.stringify(quizzes, null, 2) + '\n');
        return;
    }
    const width = Math.max(0, ...quizzes.map((quiz) => quiz.name.length));
    const titleWidth = Math.max(0, ...quizzes.map((quiz) => (quiz.title ?? '').length));
    for (const quiz of quizzes) {
        const detail = quiz.error ? `invalid: ${quiz.error}` : `${quiz.questions} questions, ${quiz.points} points, language ${quiz.language ?? DEFAULT_LANGUAGE}`;
        process.stdout.write(`${quiz.name.padEnd(width)}  ${(quiz.title ?? '').padEnd(titleWidth)}  ${detail}\n`);
    }
}

async function main(argv) {
    let options;
    try {
        options = parseCommandLine(argv);
    }
    catch (error) {
        createLogger().error(`${error.message}\nRun "quiz help" for usage.`);
        return EXIT_USAGE;
    }

    if (options.version || options.command === 'version') {
        process.stdout.write(VERSION_LINE + '\n');
        return EXIT_OK;
    }
    if (options.help || options.command === 'help') {
        process.stdout.write(HELP + (options.verbose ? VERBOSE_HELP : ''));
        return EXIT_OK;
    }

    if (options.command === 'list') {
        list(options);
        return EXIT_OK;
    }

    const logger = createLogger({ level: options.logLevel, verbose: options.verbose, filePath: options.logFile });
    try {
        await serve(options, logger);
        return EXIT_OK;
    }
    catch (error) {
        if (error instanceof QuizFormatError) {
            logger.error(`${relativeToCwd(error.quizPath)}: ${error.message}`);
        }
        else if (error instanceof QuizNotFoundError) {
            logger.error(error.message);
        }
        else if (error.code === 'ENOENT') {
            logger.error(`File not found: ${error.path}`);
        }
        else if (error.code === 'EADDRINUSE') {
            logger.error(`Port ${options.port} is already in use; stop the other program or pass --port.`);
        }
        else {
            logger.error(error.stack ?? String(error));
        }
        return EXIT_FAILURE;
    }
}

process.exitCode = await main(process.argv.slice(2));
