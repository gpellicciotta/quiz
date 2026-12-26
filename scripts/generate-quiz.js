#!/usr/bin/env node
// Draws a quiz from a question bank and writes it to the quizzes folder with its media folder.
// The devops action "generate" runs this script; see docs/devops.md.
// The draw and the markdown come from src/generate.js; this script reads the options and does the file access.

import { randomInt } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { BankNotFoundError, loadBank } from '../src/banks.js';
import { DEFAULT_LENGTH, GenerateError, generateQuiz, MAX_SEED } from '../src/generate.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DATA = path.join(REPO_ROOT, 'data');
const DEFAULT_QUIZZES = path.join(REPO_ROOT, 'quizzes');
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WHOLE_NUMBER = /^\d+$/;
const FORMATS = ['text', 'json'];

const EXIT_OK = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;

const USAGE = `Usage: node scripts/generate-quiz.js BANK [options]

Draws a quiz from the question bank BANK and writes quizzes/{name}.md with its media folder quizzes/{name}/.

Options:
  --name NAME       the quiz name, in lowercase kebab-case (default: the bank name)
  --tags TAGS       a comma-separated list; a question qualifies when it, its item, or its template carries one (default: all)
  --templates IDS   a comma-separated list of templates; only their questions qualify (default: the whole pool)
  --length NUMBER   the number of questions, or "all" (default: ${DEFAULT_LENGTH})
  --language CODE   the language of the questions, a language of the bank (default: the bank language)
  --seed NUMBER     a whole number from 0 to ${MAX_SEED} that repeats a draw (default: a random seed)
  --points NUMBER   the points of each question, from 1 to 100 (default: 1)
  --force           replace an existing quiz and its media folder
  --dry-run         report the quiz, the questions, and the files, and write nothing
  --format FORMAT   text or json (default: text)
  --data PATH       the data folder of the banks (default: data)
  --quizzes PATH    the quizzes folder (default: quizzes)
  --help            show this help

Exit codes: 0 on success, 1 when the bank is invalid or the quiz cannot be written, 2 for invalid options or an unknown bank.
`;

class UsageError extends Error {}

// Splits a comma-separated option into its non-empty entries.
function list(value) {
    return value === undefined ? [] : value.split(',').map((entry) => entry.trim()).filter((entry) => entry !== '');
}

function wholeNumber(value, option) {
    if (!WHOLE_NUMBER.test(value)) {
        throw new UsageError(`--${option} "${value}" must be a whole number.`);
    }
    return Number(value);
}

// Reads the arguments into the options of generateQuiz and the file options.
function readOptions(argv) {
    const { values, positionals } = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
            'name': { type: 'string' },
            'tags': { type: 'string' },
            'templates': { type: 'string' },
            'length': { type: 'string', default: String(DEFAULT_LENGTH) },
            'language': { type: 'string' },
            'seed': { type: 'string' },
            'points': { type: 'string', default: '1' },
            'force': { type: 'boolean', default: false },
            'dry-run': { type: 'boolean', default: false },
            'format': { type: 'string', default: 'text' },
            'data': { type: 'string', default: DEFAULT_DATA },
            'quizzes': { type: 'string', default: DEFAULT_QUIZZES },
            'help': { type: 'boolean', default: false },
        },
    });
    if (values.help) {
        return { help: true };
    }
    if (positionals.length !== 1) {
        throw new UsageError(positionals.length === 0 ? 'Name the bank to draw from.' : `Name one bank, not ${positionals.length}.`);
    }
    if (!FORMATS.includes(values.format)) {
        throw new UsageError(`--format "${values.format}" must be text or json.`);
    }
    if (values.name !== undefined && !KEBAB_CASE.test(values.name)) {
        throw new UsageError(`--name "${values.name}" must be lowercase kebab-case, such as traffic-2026.`);
    }
    return {
        bank: positionals[0],
        name: values.name,
        tags: list(values.tags),
        templates: list(values.templates),
        length: values.length === 'all' ? 'all' : wholeNumber(values.length, 'length'),
        language: values.language,
        seed: values.seed === undefined ? randomInt(0, MAX_SEED + 1) : wholeNumber(values.seed, 'seed'),
        points: wholeNumber(values.points, 'points'),
        force: values.force,
        dryRun: values['dry-run'],
        format: values.format,
        data: path.resolve(values.data),
        quizzes: path.resolve(values.quizzes),
    };
}

function displayPath(file) {
    const relative = path.relative(process.cwd(), file);
    return (relative.startsWith('..') || path.isAbsolute(relative) ? file : relative).replaceAll('\\', '/');
}

// Replaces the quiz file and its media folder as a whole.
function writeQuiz({ quizPath, mediaDirectory, markdown, media, bankMedia }) {
    rmSync(quizPath, { force: true });
    rmSync(mediaDirectory, { recursive: true, force: true });
    mkdirSync(path.dirname(quizPath), { recursive: true });
    if (media.length > 0) {
        mkdirSync(mediaDirectory);
        for (const { file, name } of media) {
            copyFileSync(path.join(bankMedia, ...file.split('/')), path.join(mediaDirectory, name));
        }
    }
    writeFileSync(quizPath, markdown);
}

function describeText(report, quizPath, mediaDirectory) {
    const templates = report.templates.length === 0 ? '' : `templates ${report.templates.join(', ')}, `;
    const tags = report.tags.length === 0 ? 'all tags' : `tags ${report.tags.join(', ')}`;
    const verb = report.dryRun ? 'Dry run: would write' : report.replaced ? 'Replaced' : 'Generated';
    const lines = [
        `${verb} ${displayPath(quizPath)} with ${report.questions.length} questions from bank "${report.bank}" (${report.language}, ${templates}${tags}, seed ${report.seed}).`,
        `Questions: ${report.questions.join(', ')}`,
    ];
    const mediaFiles = report.files.length - 1;
    if (mediaFiles > 0) {
        lines.push(`Media: ${mediaFiles} files in ${displayPath(mediaDirectory)}/`);
    }
    if (report.dryRun) {
        lines.push(report.replaced ? 'It would replace the existing quiz. Nothing was written.' : 'Nothing was written.');
    }
    return `${lines.join('\n')}\n`;
}

/**
 * Runs the generator from the command line.
 * @param {string[]} argv the arguments after the script path
 * @returns {number} the exit code
 */
export function main(argv) {
    let options;
    try {
        options = readOptions(argv);
        if (options.help) {
            process.stdout.write(USAGE);
            return EXIT_OK;
        }
        const bank = loadBank(options.data, options.bank);
        const result = generateQuiz(bank, { ...options, language: options.language ?? bank.language });
        const name = options.name ?? bank.name;
        const quizPath = path.join(options.quizzes, `${name}.md`);
        const mediaDirectory = path.join(options.quizzes, name);
        const exists = existsSync(quizPath) || existsSync(mediaDirectory);
        if (exists && !options.force) {
            process.stderr.write(`Error: The quiz "${name}" already exists in ${displayPath(options.quizzes)}/; pass --force to replace it, or choose another --name.\n`);
            return EXIT_FAILURE;
        }
        const report = {
            bank: bank.name,
            quiz: name,
            title: result.title,
            language: result.language,
            tags: result.tags,
            templates: result.templates,
            seed: result.seed,
            questions: result.questions,
            files: [quizPath, ...result.media.map((entry) => path.join(mediaDirectory, entry.name))].map(displayPath),
            replaced: exists,
            dryRun: options.dryRun,
        };
        if (!options.dryRun) {
            try {
                writeQuiz({ quizPath, mediaDirectory, markdown: result.markdown, media: result.media, bankMedia: bank.mediaDirectory });
            }
            catch (error) {
                process.stderr.write(`Error: Could not write the quiz "${name}": ${error.message}\n`);
                return EXIT_FAILURE;
            }
        }
        process.stdout.write(options.format === 'json' ? `${JSON.stringify(report, null, 2)}\n` : describeText(report, quizPath, mediaDirectory));
        return EXIT_OK;
    }
    catch (error) {
        const usage = error instanceof UsageError || error instanceof BankNotFoundError || error.code?.startsWith?.('ERR_PARSE_ARGS') || (error instanceof GenerateError && error.usage);
        const message = usage || error instanceof GenerateError || error.name === 'BankFormatError' ? error.message : error.stack;
        process.stderr.write(`Error: ${message}\n`);
        return usage ? EXIT_USAGE : EXIT_FAILURE;
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = main(process.argv.slice(2));
}
