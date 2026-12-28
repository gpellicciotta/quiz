#!/usr/bin/env node
// Command-line entry point of the quiz server.

import { mkdirSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { checkBank, listBanks } from './banks.js';
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages.js';
import { createLogger, LOG_LEVELS } from './logger.js';
import { pickLanAddress } from './network.js';
import { BrowserError, findBrowser, ImageError, loadImages, OutputError, plannedFiles, writePdfs } from './pdf.js';
import { MAX_TIME_LIMIT, MIN_TIME_LIMIT, parseTimeLimit, QuizFormatError } from './questions.js';
import { createLibrary, listQuizzes, loadQuiz, QuizNotFoundError } from './quizzes.js';
import { createQuizServer, listMediaFiles } from './server.js';
import { DEFAULT_THEME, isTheme, THEME_NAMES } from './web/assets/themes.js';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const DEFAULT_PORT = 2512;
// The tests use quizzes of their own through this undocumented variable.
const QUIZZES_DIRECTORY = process.env.QUIZ_QUIZZES_DIRECTORY ? path.resolve(process.env.QUIZ_QUIZZES_DIRECTORY) : path.join(PROJECT_ROOT, 'quizzes');
const STATE_DIRECTORY = path.join(PROJECT_ROOT, 'work', 'games');
const PDF_DIRECTORY = path.join(PROJECT_ROOT, 'work', 'pdf');
// The tests point the bank commands at fixture banks through this undocumented variable.
const DATA_DIRECTORY = process.env.QUIZ_DATA_DIRECTORY ? path.resolve(process.env.QUIZ_DATA_DIRECTORY) : path.join(PROJECT_ROOT, 'data');
const COMMANDS = ['serve', 'export', 'list', 'banks', 'help', 'version'];
const BANK_ACTIONS = ['list', 'check'];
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
    'theme': { type: 'string' },
    'time-limit': { type: 'string' },
    'moderator-pin': { type: 'string' },
    'output': { type: 'string' },
    'browser': { type: 'string' },
    'dry-run': { type: 'boolean' },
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
  quiz serve [<quiz>] [options]
  quiz export <quiz> [--output <folder>] [--language <code>] [--browser <path>] [--dry-run] [--format text|json]
  quiz list [--format text|json]
  quiz banks list [--format text|json] [--verbose]
  quiz banks check [<bank>] [--format text|json]
  quiz help [--verbose]
  quiz version

Subcommands:
  serve [<quiz>]  Start the server for one quiz: a name from "quiz list", or a path to a markdown file.
                  Without a quiz, the moderator chooses one on the moderator page before players can join.
  export <quiz>   Write two PDF files: the questions, one per page, and a condensed answer list.
  list            List the quizzes in the quizzes directory.
  banks list      List the question banks in the data directory; add --verbose for their templates and tags.
  banks check     Check one question bank, or all of them, and print every problem.
  help            Show this help; add --verbose for the full documentation.
  version         Show the version.

Options:
  --format <format>        Output of "export", "list", "banks list", and "banks check": text or json. Default: text.
  --port <number>          Port to listen on; 0 picks a free port. Default: ${DEFAULT_PORT}.
  --address <address>      Address of this computer that players use. Default: detected.
  --state-file <file>      File the running game is saved to. Default: work/games/<quiz>.json.
  --new-game               Ignore a saved game and start a new one.
  --output <folder>        Folder for the PDF files; earlier files are replaced. Default: work/pdf.
  --browser <path>         Chromium-based browser that prints the PDF files. Default: the installed Chrome or Edge.
  --dry-run                Report the PDF files that "export" would write, and write nothing.
  --language <code>        Language of the screens and the PDF files: ${LANGUAGES.join(', ')}. Default: the quiz's language, else ${DEFAULT_LANGUAGE}.
  --theme <name>           Look of the screens: ${THEME_NAMES.join(', ')}. Default: the quiz's theme, else ${DEFAULT_THEME}.
  --time-limit <seconds>   Seconds to answer each question, from ${MIN_TIME_LIMIT} to ${MAX_TIME_LIMIT}; 0 for no limit. Default: the quiz's limit, else none.
  --moderator-pin <pin>    PIN for the moderator page. Default: a random 4-digit PIN.
  --log-file <file>        Also append log entries to this file.
  --log-level <level>      Logging threshold: ${LOG_LEVELS.join(', ')}. Default: INFO.
  -v, --verbose            Log every registration and every step of the quiz; list the templates and tags of each bank.
  --debug                  Set the logging threshold to DEBUG; implies --verbose.
  -h, --help               Show this help.
  --version                Show the version.

Exit codes:
  0    The command succeeded, or the server stopped normally.
  1    A runtime error occurred, such as an invalid quiz or a port in use, or a bank check found a problem.
  2    The arguments were invalid.
`;

const VERBOSE_HELP = `
Playing:
  1. Run "quiz serve <quiz>" on the computer that is connected to the big screen.
     Run "quiz serve" to let the moderator choose the quiz in step 3.
  2. Open the presenter screen address in a browser on that computer.
  3. Open the moderator address on a phone and enter the PIN the server printed.
  4. Players scan the QR code on the presenter screen, or type the address and the code.
  5. The moderator starts the quiz; registration closes at that moment.
  6. For every question the moderator shows it, opens it for answers and closes it.
     With a time limit, the presenter screen counts down and the question closes by itself.

Quizzes:
  Every markdown file in the quizzes directory is one quiz, named after its file.
  docs/specs/quiz-format.md describes the format.

Printing:
  "quiz export <quiz>" writes <quiz>-questions.pdf for the players and <quiz>-answers.pdf for the moderator.
  The questions file gives every question one landscape A4 page; the info slides are left out.
  The answers file lists the correct answer and its explanation per question, in one compact row each.

Question banks:
  Every folder in the data directory is one question bank, named after its folder.
  docs/specs/question-bank-format.md describes the format.
  "quiz banks check" exits with code 1 when any checked bank has a problem.

Saved games:
  The server saves the game of each quiz after every change, so a restart continues where it stopped.
  Without a quiz name, the game continues when the moderator chooses the same quiz, unless it was finished.
  Start with --new-game, or use the new game button on the moderator page, to begin again.
  That button also lets the moderator choose another quiz, or upload a new quiz file.
  After a switch, restart the server with the chosen quiz to resume its game; the game that was left is gone.

Languages:
  The screens use one language per game: ${LANGUAGES.join(', ')}.
  A quiz names its language in its front matter, as "language: <code>"; --language overrides it.
  The questions and answers stay in the language the quiz was written in.

Themes:
  The screens use one theme per game: ${THEME_NAMES.join(', ')}.
  A theme sets the colors, and all but ${DEFAULT_THEME} add an effect, such as falling snow, on the presenter and player pages.
  A quiz names its theme in its front matter, as "theme: <name>"; --theme overrides it.
  The moderator can pick another theme on the moderator page at any moment; a restart forgets that pick.
  The effect stops for players who ask their device for reduced motion.

Stopping:
  Type q and press Enter in the terminal, or press Ctrl+C.
`;

class UsageError extends Error {}

const BANKS_USAGE = 'Usage: quiz banks list [--format text|json] [--verbose], or quiz banks check [<bank>] [--format text|json].';

// Returns the bank action and the bank name, both null when only help was asked for.
function parseBanksArguments(positionals, wantsHelp) {
    const action = positionals[1] ?? null;
    if (action === null) {
        if (wantsHelp) {
            return { bankAction: null, bankName: null };
        }
        throw new UsageError(`Name the bank action.\n${BANKS_USAGE}`);
    }
    if (!BANK_ACTIONS.includes(action)) {
        throw new UsageError(`Unknown bank action "${action}".\n${BANKS_USAGE}`);
    }
    const expectedArguments = action === 'check' ? 3 : 2;
    if (positionals.length > expectedArguments) {
        throw new UsageError(`Unexpected argument "${positionals[expectedArguments]}".`);
    }
    const name = positionals[2] ?? null;
    if (name === null || wantsHelp) {
        return { bankAction: action, bankName: null };
    }
    const names = listBanks(DATA_DIRECTORY).map((bank) => bank.name);
    const found = names.find((candidate) => candidate.toLowerCase() === name.toLowerCase());
    if (!found) {
        throw new UsageError(`Bank "${name}" not found. Available banks: ${names.join(', ') || 'none'}.`);
    }
    return { bankAction: action, bankName: found };
}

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
    const takesQuiz = command === 'serve' || command === 'export';
    const expectedArguments = takesQuiz ? 1 : 0;
    if (command !== 'banks' && positionals.length - 1 > expectedArguments) {
        throw new UsageError(`Unexpected argument "${positionals[expectedArguments + 1]}".`);
    }
    if (command === 'export' && positionals.length < 2 && !wantsHelp) {
        const names = listQuizzes(QUIZZES_DIRECTORY).map((quiz) => quiz.name);
        throw new UsageError(`Name the quiz: quiz export <quiz>.\nAvailable quizzes: ${names.join(', ') || 'none'}.`);
    }
    const { bankAction, bankName } = command === 'banks' ? parseBanksArguments(positionals, wantsHelp) : {};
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
    const theme = values.theme?.toLowerCase() ?? null;
    if (theme !== null && !isTheme(theme)) {
        throw new UsageError(`Invalid theme "${values.theme}"; expected one of ${THEME_NAMES.join(', ')}.`);
    }
    const timeLimitText = values['time-limit'];
    const timeLimit = timeLimitText === undefined || timeLimitText === '0' ? null : parseTimeLimit(timeLimitText);
    if (timeLimit === null && timeLimitText !== undefined && timeLimitText !== '0') {
        throw new UsageError(`Invalid time limit "${timeLimitText}"; expected whole seconds from ${MIN_TIME_LIMIT} to ${MAX_TIME_LIMIT}, or 0 for no limit.`);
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
        quizReference: takesQuiz ? positionals[1] ?? null : null,
        bankAction,
        bankName,
        format,
        statePath: values['state-file'] ? path.resolve(values['state-file']) : null,
        newGame: Boolean(values['new-game']),
        outputDirectory: values.output ? path.resolve(values.output) : PDF_DIRECTORY,
        browser: values.browser ? path.resolve(values.browser) : null,
        dryRun: Boolean(values['dry-run']),
        language,
        theme,
        timeLimit,
        overridesTimeLimit: timeLimitText !== undefined,
        moderatorPin: pin ?? null,
        logFile: values['log-file'] ? path.resolve(values['log-file']) : null,
        logLevel,
    };
}

function relativeToCwd(filePath) {
    return path.relative(process.cwd(), filePath).split(path.sep).join('/') || '.';
}

function describeMedia(mediaDirectory) {
    if (!mediaDirectory) {
        return 'none';
    }
    const count = listMediaFiles(mediaDirectory).length;
    return `${relativeToCwd(mediaDirectory)} (${count} ${count === 1 ? 'file' : 'files'})`;
}

function describeTimeLimit(timeLimit, source) {
    return timeLimit === null ? `none (from ${source})` : `${timeLimit} seconds per question (from ${source})`;
}

// The lines of the startup message about the quiz and what it decides.
function describeQuiz({ path: quizPath, quiz }, { statePath, language, theme, timeLimit, mediaDirectory }, options, resumed) {
    const languageSource = options.language ? '--language' : (quiz.language ? 'the quiz' : 'the default');
    const themeSource = options.theme ? '--theme' : (quiz.theme ? 'the quiz' : 'the default');
    const timeLimitSource = options.overridesTimeLimit ? '--time-limit' : (quiz.timeLimit === null ? 'the default' : 'the quiz');
    const questionCount = quiz.slides.filter((slide) => slide.kind === 'question').length;
    return [
        `- Quiz: ${quiz.title} (${relativeToCwd(quizPath)}, ${questionCount} questions, ${quiz.slides.length} slides)`,
        `- Media folder: ${describeMedia(mediaDirectory)}`,
        `- Language: ${language} (from ${languageSource})`,
        `- Theme: ${theme} (from ${themeSource})`,
        `- Time limit: ${describeTimeLimit(timeLimit, timeLimitSource)}`,
        `- State file: ${relativeToCwd(statePath)} (${resumed ? 'resumed the saved game' : 'new game'})`,
    ];
}

// The same lines for a server that starts without a quiz.
function describeNoQuiz({ language, theme }, options) {
    const stateFile = options.statePath ?? path.join(STATE_DIRECTORY, '<quiz>.json');
    return [
        '- Quiz: none yet; the moderator chooses one',
        `- Language: ${language} (from ${options.language ? '--language' : 'the default, until the quiz names one'})`,
        `- Theme: ${theme} (from ${options.theme ? '--theme' : 'the default, until the quiz names one'})`,
        `- Time limit: ${options.overridesTimeLimit ? describeTimeLimit(options.timeLimit, '--time-limit') : 'from the chosen quiz'}`,
        `- State file: ${relativeToCwd(stateFile)}`,
    ];
}

async function serve(options, logger) {
    const startedAt = Date.now();
    // Without a quiz on the command line, the moderator chooses the first one.
    const loaded = options.quizReference === null ? null : loadQuiz(QUIZZES_DIRECTORY, options.quizReference);
    mkdirSync(options.statePath ? path.dirname(options.statePath) : STATE_DIRECTORY, { recursive: true });
    // What the options and the quiz itself decide; the moderator can switch to another quiz later.
    const setup = ({ name, quiz: chosen, mediaDirectory: media }) => ({
        name,
        quiz: chosen,
        mediaDirectory: media,
        statePath: options.statePath ?? path.join(STATE_DIRECTORY, `${name}.json`),
        language: options.language ?? chosen.language ?? DEFAULT_LANGUAGE,
        theme: options.theme ?? chosen.theme ?? DEFAULT_THEME,
        timeLimit: options.overridesTimeLimit ? options.timeLimit : chosen.timeLimit,
    });
    const settings = loaded
        ? setup(loaded)
        : { quiz: null, statePath: null, language: options.language ?? DEFAULT_LANGUAGE, theme: options.theme ?? DEFAULT_THEME };
    const quizServer = createQuizServer({
        ...settings,
        setup,
        library: createLibrary(QUIZZES_DIRECTORY, loaded),
        moderatorPin: options.moderatorPin,
        newGame: options.newGame,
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
        ...(loaded ? describeQuiz(loaded, settings, options, quizServer.resumed) : describeNoQuiz(settings, options)),
        `- Port: ${port}`,
        `- Player address: ${quizServer.publicUrl}`,
        `- Log level: ${options.logLevel}`,
        `- Log file: ${options.logFile ? relativeToCwd(options.logFile) : 'none'}`,
    ].join('\n'));

    // The PIN goes to the terminal only, never to the log file.
    process.stdout.write([
        '',
        `Presenter screen:  http://localhost:${port}/presenter`,
        `Players join at:   ${quizServer.publicUrl}  (${quizServer.game ? `code ${quizServer.game.code}` : 'after the moderator chose a quiz'})`,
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

async function exportPdfs(options) {
    const { name, quiz, mediaDirectory } = loadQuiz(QUIZZES_DIRECTORY, options.quizReference);
    const language = options.language ?? quiz.language ?? DEFAULT_LANGUAGE;
    let files = plannedFiles(name, options.outputDirectory);
    const browser = findBrowser(options.browser);
    const images = await loadImages(quiz, mediaDirectory);
    if (!options.dryRun) {
        files = await writePdfs({ quiz, files, language, images, browser });
    }
    if (options.format === 'json') {
        process.stdout.write(JSON.stringify({ quiz: name, language, dryRun: options.dryRun, files }, null, 2) + '\n');
        return;
    }
    for (const file of files) {
        const shown = relativeToCwd(file.path);
        process.stdout.write(options.dryRun ? `Would write ${shown}\n` : `Wrote ${shown} (${plural(file.pages, 'page')})\n`);
    }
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

function plural(count, noun) {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function listBankCommand(options) {
    const banks = listBanks(DATA_DIRECTORY);
    if (options.format === 'json') {
        process.stdout.write(JSON.stringify(banks, null, 2) + '\n');
        return;
    }
    if (banks.length === 0) {
        process.stdout.write(`No question banks in ${relativeToCwd(DATA_DIRECTORY)}.\n`);
        return;
    }
    const width = Math.max(...banks.map((bank) => bank.name.length));
    const titleWidth = Math.max(...banks.map((bank) => (bank.title ?? '').length));
    for (const bank of banks) {
        const languages = [bank.language, ...bank.translations].join(', ');
        const tags = Object.entries(bank.tags);
        const templates = Object.entries(bank.templates);
        const pool = templates.length === 0 ? '' : `, ${plural(bank.items, 'item')}, ${plural(templates.length, 'template')}, a pool of ${plural(bank.pool, 'question')}`;
        const detail = bank.error
            ? `invalid: ${bank.error}`
            : `${plural(bank.questions, 'question')}${pool}, languages ${languages}, ${plural(tags.length, 'tag')}`;
        process.stdout.write(`${bank.name.padEnd(width)}  ${(bank.title ?? '').padEnd(titleWidth)}  ${detail}\n`);
        if (options.verbose) {
            for (const [template, count] of templates) {
                process.stdout.write(`    template ${template} (${plural(count, 'question')})\n`);
            }
            for (const [tag, count] of tags) {
                process.stdout.write(`    ${tag} (${count})\n`);
            }
        }
    }
}

// Checks the named bank, or every bank, and returns whether all of them are valid.
function checkBankCommand(options) {
    const names = options.bankName ? [options.bankName] : listBanks(DATA_DIRECTORY).map((bank) => bank.name);
    const results = names.map((name) => ({ name, problems: checkBank(DATA_DIRECTORY, name) }));
    if (options.format === 'json') {
        process.stdout.write(JSON.stringify(results, null, 2) + '\n');
    }
    else if (results.length === 0) {
        process.stdout.write(`No question banks in ${relativeToCwd(DATA_DIRECTORY)}.\n`);
    }
    else {
        for (const { name, problems } of results) {
            const lines = problems.length > 0 ? problems : ['ok'];
            process.stdout.write(lines.map((line) => `${name}: ${line}\n`).join(''));
        }
    }
    return results.every((result) => result.problems.length === 0);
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
    if (options.command === 'banks') {
        if (options.bankAction === 'list') {
            listBankCommand(options);
            return EXIT_OK;
        }
        return checkBankCommand(options) ? EXIT_OK : EXIT_FAILURE;
    }

    const logger = createLogger({ level: options.logLevel, verbose: options.verbose, filePath: options.logFile });
    try {
        await (options.command === 'export' ? exportPdfs(options) : serve(options, logger));
        return EXIT_OK;
    }
    catch (error) {
        if (error instanceof QuizFormatError) {
            logger.error(`${relativeToCwd(error.quizPath)}: ${error.message}`);
        }
        else if ([QuizNotFoundError, BrowserError, ImageError, OutputError].some((type) => error instanceof type)) {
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
