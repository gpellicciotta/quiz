// Writes the PDF files of a quiz: embeds its images and lets an installed Chrome or Edge print the pages.

import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { DOCUMENT_KINDS, renderDocument } from './pdf-document.js';
import { MEDIA_URL_PREFIX } from './questions.js';
import { MEDIA_TYPES } from './server.js';

const PRINT_TIMEOUT_MS = 90_000;
const DOWNLOAD_TIMEOUT_MS = 30_000;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

/** No usable browser, or a browser that did not print. */
export class BrowserError extends Error {}

/** An image that the documents need could not be loaded. */
export class ImageError extends Error {}

/** An output file that could not be written. */
export class OutputError extends Error {}

function browserCandidates() {
    if (process.platform === 'win32') {
        const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
        return ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
            .flatMap((program) => roots.map((root) => path.join(root, program)));
    }
    if (process.platform === 'darwin') {
        return ['Google Chrome', 'Microsoft Edge', 'Chromium'].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
    }
    const folders = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
    return ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']
        .flatMap((program) => folders.map((folder) => path.join(folder, program)));
}

/**
 * Finds the browser that prints the documents.
 * @param {string | null} requested the path that the user named, which wins over the installed browsers
 */
export function findBrowser(requested, { candidates = browserCandidates(), exists = existsSync } = {}) {
    if (requested) {
        if (!exists(requested)) {
            throw new BrowserError(`Browser not found: ${requested}`);
        }
        return requested;
    }
    const found = candidates.find((candidate) => exists(candidate));
    if (!found) {
        throw new BrowserError('No Chrome or Edge found to print with; install one, or name a Chromium-based browser with --browser <path>.');
    }
    return found;
}

function dataUrl(type, content) {
    return `data:${type};base64,${Buffer.from(content).toString('base64')}`;
}

async function downloadImage(url, fetchImage) {
    let response;
    let content;
    try {
        response = await fetchImage(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
        content = await response.arrayBuffer();
    }
    catch (error) {
        throw new ImageError(`Could not download the image ${url}: ${error.message}`);
    }
    const type = (response.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!response.ok || !type.startsWith('image/')) {
        throw new ImageError(`Could not download the image ${url}: status ${response.status}, type ${type || 'unknown'}.`);
    }
    return dataUrl(type, content);
}

/**
 * Loads every image of the questions and answers, so the documents need no other files.
 * @returns {Promise<Map<string, string>>} data URL per image address
 */
export async function loadImages(quiz, mediaDirectory, fetchImage = fetch) {
    const images = new Map();
    for (const slide of quiz.slides) {
        for (const { image } of [slide, ...(slide.answers ?? [])]) {
            if (!image || images.has(image.url)) {
                continue;
            }
            if (image.url.startsWith(MEDIA_URL_PREFIX)) {
                const file = image.url.slice(MEDIA_URL_PREFIX.length);
                images.set(image.url, dataUrl(MEDIA_TYPES[path.extname(file)], readFileSync(path.join(mediaDirectory, file))));
            }
            else {
                images.set(image.url, await downloadImage(image.url, fetchImage));
            }
        }
    }
    return images;
}

async function printPdf(browser, html, directory, kind) {
    const pagePath = path.join(directory, `${kind}.html`);
    const pdfPath = path.join(directory, `${kind}.pdf`);
    writeFileSync(pagePath, html);
    // A profile of its own keeps the print apart from a browser that is already open.
    const options = [
        '--headless',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--no-pdf-header-footer',
        `--user-data-dir=${path.join(directory, 'profile')}`,
        `--print-to-pdf=${pdfPath}`,
        pathToFileURL(pagePath).href,
    ];
    try {
        await promisify(execFile)(browser, options, { timeout: PRINT_TIMEOUT_MS, windowsHide: true });
    }
    catch (error) {
        const failure = error.killed ? `it did not finish within ${PRINT_TIMEOUT_MS / 1000} seconds` : error.message;
        throw new BrowserError(`${browser} could not print the ${kind}: ${failure}`);
    }
    if (!existsSync(pdfPath)) {
        throw new BrowserError(`${browser} could not print the ${kind}: it wrote no file.`);
    }
    return pdfPath;
}

/**
 * Lists the PDF files of a quiz.
 * @returns {{ kind: string, path: string }[]}
 */
export function plannedFiles(name, outputDirectory) {
    return DOCUMENT_KINDS.map((kind) => ({ kind, path: path.join(outputDirectory, `${name}-${kind}.pdf`) }));
}

// Chrome and Edge write one uncompressed page object per page.
function countPages(pdfPath) {
    return (readFileSync(pdfPath, 'latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
}

/**
 * Prints the planned files; it replaces earlier files only after both documents are printed.
 * @returns {Promise<{ kind: string, path: string, pages: number }[]>} the files with their page counts
 */
export async function writePdfs({ quiz, files, language, images, browser }) {
    const directory = mkdtempSync(path.join(tmpdir(), 'quiz-pdf-'));
    try {
        const printed = [];
        for (const { kind } of files) {
            printed.push(await printPdf(browser, renderDocument({ quiz, kind, language, images }), directory, kind));
        }
        return files.map((file, index) => {
            try {
                mkdirSync(path.dirname(file.path), { recursive: true });
                copyFileSync(printed[index], file.path);
                return { ...file, pages: countPages(printed[index]) };
            }
            catch (error) {
                throw new OutputError(`Could not write ${file.path}; close it if a PDF viewer has it open. (${error.message})`);
            }
        });
    }
    finally {
        // The browser can hold its profile a moment longer; a leftover temporary folder must not fail the export.
        try {
            rmSync(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        }
        catch {
            // The operating system cleans its temporary folder.
        }
    }
}
