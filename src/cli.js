#!/usr/bin/env node
// Command-line entry point of the quiz server.

import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createLogger, LOG_LEVELS } from './logger.js';
import { pickLanAddress } from './network.js';
import { parseQuiz, QuizFormatError } from './questions.js';
import { createQuizServer } from './server.js';

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const DEFAULT_PORT = 2512;
const DEFAULT_QUESTIONS = path.join(PROJECT_ROOT, 'quiz-questions.md');
const DEFAULT_STATE_FILE = path.join(PROJECT_ROOT, 'quiz-state.json');
const STOP_WORDS = ['q', 'quit', 'stop', 'exit'];

const packageInfo = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const VERSION_LINE = `${packageInfo.name} v${packageInfo.version} - Copyright (c) 2026 ${packageInfo.author}`;

const OPTIONS = {
  'port': { type: 'string' },
  'address': { type: 'string' },
  'questions': { type: 'string' },
  'state-file': { type: 'string' },
  'new-game': { type: 'boolean' },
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
  kerstquiz [serve] [options]
  kerstquiz help [--verbose]
  kerstquiz version

Subcommands:
  serve      Start the quiz server (default).
  help       Show this help; add --verbose for the full documentation.
  version    Show the version.

Options:
  --port <number>          Port to listen on; 0 picks a free port. Default: ${DEFAULT_PORT}.
  --address <address>      Address of this computer that players use. Default: detected.
  --questions <file>       Quiz questions in markdown. Default: quiz-questions.md.
  --state-file <file>      File the running game is saved to. Default: quiz-state.json.
  --new-game               Ignore a saved game and start a new one.
  --moderator-pin <pin>    PIN for the moderator page. Default: a random 4-digit PIN.
  --log-file <file>        Also append log entries to this file.
  --log-level <level>      Logging threshold: ${LOG_LEVELS.join(', ')}. Default: INFO.
  -v, --verbose            Log every registration and every step of the quiz.
  --debug                  Set the logging threshold to DEBUG; implies --verbose.
  -h, --help               Show this help.
  --version                Show the version.

Exit codes:
  0    The command succeeded, or the server stopped normally.
  1    A runtime error occurred, such as an invalid questions file or a port in use.
  2    The arguments were invalid.
`;

const VERBOSE_HELP = `
Playing:
  1. Run "kerstquiz serve" on the computer that is connected to the big screen.
  2. Open the presenter screen address in a browser on that computer.
  3. Open the moderator address on a phone and enter the PIN the server printed.
  4. Players scan the QR code on the presenter screen, or type the address and the code.
  5. The moderator starts the quiz; registration closes at that moment.
  6. For every question the moderator shows it, opens it for answers and closes it.

Saved games:
  The server saves the game after every change, so a restart continues where it stopped.
  Start with --new-game, or use "Nieuw spel" on the moderator page, to begin again.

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
  if (positionals.length > 1) {
    throw new UsageError(`Unexpected argument "${positionals[1]}".`);
  }
  const command = positionals[0] ?? 'serve';
  if (!['serve', 'help', 'version'].includes(command)) {
    throw new UsageError(`Unknown subcommand "${command}".`);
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
    questionsPath: path.resolve(values.questions ?? DEFAULT_QUESTIONS),
    statePath: path.resolve(values['state-file'] ?? DEFAULT_STATE_FILE),
    newGame: Boolean(values['new-game']),
    moderatorPin: pin ?? null,
    logFile: values['log-file'] ? path.resolve(values['log-file']) : null,
    logLevel,
  };
}

function relativeToCwd(filePath) {
  return path.relative(process.cwd(), filePath).split(path.sep).join('/') || '.';
}

async function serve(options, logger) {
  const startedAt = Date.now();
  const quiz = parseQuiz(readFileSync(options.questionsPath, 'utf8'));
  const questionCount = quiz.slides.filter((slide) => slide.kind === 'question').length;
  const quizServer = createQuizServer({
    quiz,
    statePath: options.statePath,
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
    `- Questions: ${relativeToCwd(options.questionsPath)} (${questionCount} questions, ${quiz.slides.length} slides)`,
    `- State file: ${relativeToCwd(options.statePath)} (${quizServer.resumed ? 'resumed the saved game' : 'new game'})`,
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

async function main(argv) {
  let options;
  try {
    options = parseCommandLine(argv);
  }
  catch (error) {
    createLogger().error(`${error.message}\nRun "kerstquiz help" for usage.`);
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

  const logger = createLogger({ level: options.logLevel, verbose: options.verbose, filePath: options.logFile });
  try {
    await serve(options, logger);
    return EXIT_OK;
  }
  catch (error) {
    if (error instanceof QuizFormatError) {
      logger.error(`${relativeToCwd(options.questionsPath)}: ${error.message}`);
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
