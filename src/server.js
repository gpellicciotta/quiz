// HTTP server: serves the three screens, accepts actions and pushes the game state with server-sent events.

import { createHash, randomBytes, randomInt } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';
import {
    advance,
    closeExpired,
    createGame,
    findPlayerByToken,
    GameError,
    joinPlayer,
    moderatorView,
    playerView,
    presenterView,
    removePlayer,
    reopenPrevious,
    submitAnswer,
} from './game.js';
import { DEFAULT_LANGUAGE } from './languages.js';
import { MEDIA_NAME_RE, MEDIA_URL_PREFIX, QuizFormatError } from './questions.js';
import { QuizNotFoundError, UploadError } from './quizzes.js';
import { DEFAULT_THEME, isTheme } from './web/assets/themes.js';

const WEB_ROOT = fileURLToPath(new URL('./web/', import.meta.url));

const PAGES = {
    '/': 'player.html',
    '/presenter': 'presenter.html',
    '/moderator': 'moderator.html',
};
const ASSET_RE = /^\/assets\/([a-z0-9-]+\.(?:js|css))$/;
const CONTENT_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
};
/** The content type of each image extension that a media folder can hold. */
export const MEDIA_TYPES = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
};
// Keeps scripts in an SVG file from running when someone opens the file directly.
const SVG_CONTENT_SECURITY_POLICY = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox";

// Letters that are easy to read aloud and hard to confuse on a screen.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const CODE_LENGTH = 4;
const STATE_VERSION = 2;
const MAX_BODY_BYTES = 10_000;
// JSON can double the size of a quiz of 1 MB; the library checks the size of the quiz itself.
const MAX_UPLOAD_BODY_BYTES = 2_100_000;
const HEARTBEAT_MS = 20_000;

const STATUS_BY_ERROR = {
    'invalid-request': 400,
    'invalid-name': 400,
    'invalid-answer': 400,
    'unknown-action': 400,
    'invalid-quiz': 400,
    'invalid-quiz-name': 400,
    'quiz-local-images': 400,
    'unknown-theme': 400,
    'wrong-code': 403,
    'wrong-pin': 403,
    'unknown-player': 403,
    'not-found': 404,
    'unknown-quiz': 404,
    'quiz-too-large': 413,
};
const DEFAULT_ERROR_STATUS = 409;

class RequestError extends Error {
    constructor(code, detail = null) {
        super(code);
        this.code = code;
        this.detail = detail;
    }
}

function newCode() {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    return code;
}

function newModeratorPin() {
    return String(randomInt(10_000)).padStart(4, '0');
}

const ids = {
    newId: () => randomBytes(4).toString('hex'),
    newToken: () => randomBytes(16).toString('hex'),
};

function fingerprint(slides) {
    return createHash('sha256').update(JSON.stringify(slides)).digest('hex');
}

function sendJson(response, status, body) {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(body));
}

function sendText(response, contentType, body) {
    response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
    response.end(body);
}

function sendMedia(response, name, content) {
    const extension = path.extname(name);
    const headers = {
        'Content-Type': MEDIA_TYPES[extension],
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
    };
    if (extension === '.svg') {
        headers['Content-Security-Policy'] = SVG_CONTENT_SECURITY_POLICY;
    }
    response.writeHead(200, headers);
    response.end(content);
}

/**
 * Lists the files that the server serves from a media folder.
 * @param {string | null} directory the media folder of a quiz
 * @returns {string[]} the file names, sorted; empty when the folder does not exist
 */
export function listMediaFiles(directory) {
    if (!directory || !existsSync(directory)) {
        return [];
    }
    return readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isFile() && MEDIA_NAME_RE.test(entry.name))
        .map((entry) => entry.name)
        .sort();
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES, tooLargeCode = 'invalid-request') {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size <= maxBytes) {
            chunks.push(chunk);
        }
    }
    // Reads the rest without keeping it: leaving the loop early closes the connection before the answer is sent.
    if (size > maxBytes) {
        throw new RequestError(tooLargeCode);
    }
    try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (body === null || typeof body !== 'object') {
            throw new RequestError('invalid-request');
        }
        return body;
    }
    catch {
        throw new RequestError('invalid-request');
    }
}

/**
 * @param {object} options
 * @param {{ title: string, slides: object[] } | null} options.quiz parsed quiz; null lets the moderator choose one first
 * @param {string} [options.name] name of the quiz
 * @param {string | null} options.statePath file the game state is saved to; null without a quiz
 * @param {string | null} [options.moderatorPin] defaults to the saved PIN, or else a random one
 * @param {boolean} [options.newGame] ignore a saved game
 * @param {string} [options.language] interface language of the three screens
 * @param {string} [options.theme] visual theme of the three screens, a name from themes.js
 * @param {string | null} [options.mediaDirectory] folder whose image files are served at /media/
 * @param {number | null} [options.timeLimit] seconds until an open question closes by itself; null for no limit
 * @param {object | null} [options.library] the quizzes to choose from, as createLibrary returns them
 * @param {(loaded: object) => object} [options.setup] turns a loaded quiz into the options above that belong to it
 * @param {object} options.logger
 */
export function createQuizServer({
    quiz,
    name = null,
    statePath,
    moderatorPin = null,
    newGame = false,
    language = DEFAULT_LANGUAGE,
    theme = DEFAULT_THEME,
    mediaDirectory = null,
    timeLimit = null,
    library = null,
    setup = (loaded) => loaded,
    logger,
}) {
    let slides = quiz?.slides ?? [];
    let questionsFingerprint = fingerprint(slides);
    const clients = new Set();
    let publicUrl = '';
    let heartbeat = null;
    let closeTimer = null;
    let resumed = false;
    // Whether the moderator picked the theme; such a pick outlives a new game of the same quiz.
    let themePicked = false;
    // Without a quiz there is no game yet, so nobody can join.
    let game = quiz ? loadGame() : null;
    moderatorPin ??= newModeratorPin();

    function loadGame() {
        if (!newGame && existsSync(statePath)) {
            try {
                const saved = JSON.parse(readFileSync(statePath, 'utf8'));
                if (saved.version === STATE_VERSION && saved.questionsFingerprint === questionsFingerprint) {
                    resumed = true;
                    moderatorPin ??= saved.moderatorPin ?? null;
                    return saved.game;
                }
                logger.warn('The saved game belongs to other questions; starting a new game.', 'server');
            }
            catch (error) {
                logger.warn(`Could not read the saved game (${error.message}); starting a new game.`, 'server');
            }
        }
        return createGame(newCode());
    }

    function saveGame() {
        const temporaryPath = `${statePath}.tmp`;
        const state = { version: STATE_VERSION, questionsFingerprint, moderatorPin, game };
        writeFileSync(temporaryPath, JSON.stringify(state, null, 2), 'utf8');
        renameSync(temporaryPath, statePath);
    }

    function joinUrl() {
        return `${publicUrl}/?code=${game.code}`;
    }

    // The view of every screen while the moderator still has to choose a quiz.
    // A player keeps a token, because the chosen quiz can resume the game it belongs to.
    function choosingView(client) {
        const isStranger = client.role === 'moderator' && client.pin !== moderatorPin;
        return { role: client.role, stage: isStranger ? 'unauthorized' : 'choosing', language, theme };
    }

    function viewFor(client) {
        if (!game) {
            return choosingView(client);
        }
        const shared = { quiz: name, quizTitle: quiz.title, language, theme };
        if (client.role === 'presenter') {
            return { ...presenterView(game, slides), ...shared, joinUrl: joinUrl(), joinHost: publicUrl.replace(/^http:\/\//, '') };
        }
        if (client.role === 'moderator') {
            if (client.pin !== moderatorPin) {
                return { role: 'moderator', stage: 'unauthorized', language, theme };
            }
            return { ...moderatorView(game, slides), ...shared, joinHost: publicUrl.replace(/^http:\/\//, '') };
        }
        const player = findPlayerByToken(game, client.token);
        if (!player) {
            return { role: 'player', stage: 'unknown', language, theme };
        }
        return { ...playerView(game, slides, player.id), ...shared };
    }

    // Sends a client its view, unless nothing it can see has changed.
    function push(client) {
        const view = viewFor(client);
        const payload = JSON.stringify(view);
        if (payload !== client.lastPayload) {
            client.lastPayload = payload;
            // The time left counts from the moment of sending, so a browser with a wrong clock counts down right.
            const message = view.slide?.closesAt
                ? JSON.stringify({ ...view, remainingMs: Math.max(0, view.slide.closesAt - Date.now()) })
                : payload;
            client.response.write(`data: ${message}\n\n`);
        }
    }

    function pushAll() {
        for (const client of clients) {
            push(client);
        }
    }

    function gameChanged() {
        scheduleClose();
        saveGame();
        pushAll();
    }

    // Keeps one timer for the open question; any change of the game replaces or clears it.
    function scheduleClose() {
        clearTimeout(closeTimer);
        if (game.closesAt) {
            closeTimer = setTimeout(closeOnTime, Math.max(0, game.closesAt - Date.now()));
            closeTimer.unref();
        }
    }

    function closeOnTime() {
        if (!closeExpired(game, slides)) {
            // A timer can fire a moment early.
            scheduleClose();
            return;
        }
        logger.detail(`The time is up. ${describeGame()}`, 'game');
        try {
            gameChanged();
        }
        catch (error) {
            // Nobody waits for this step, so the screens must still show it when saving fails.
            logger.error(`Could not save the game: ${error.message}`, 'server');
            pushAll();
        }
    }

    function openEvents(request, response, url) {
        const role = url.searchParams.get('role');
        if (!['presenter', 'player', 'moderator'].includes(role)) {
            throw new RequestError('invalid-request');
        }
        response.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-store',
            'Connection': 'keep-alive',
        });
        response.write('retry: 2000\n\n');
        const client = {
            response,
            role,
            token: url.searchParams.get('token'),
            pin: url.searchParams.get('pin'),
            lastPayload: null,
        };
        clients.add(client);
        request.on('close', () => clients.delete(client));
        logger.debug(`Event stream opened for a ${role}; ${clients.size} connected.`, 'server');
        push(client);
    }

    function requireGame() {
        if (!game) {
            throw new RequestError('no-quiz');
        }
    }

    function handleJoin(body) {
        requireGame();
        const player = joinPlayer(game, body, ids);
        logger.detail(`${player.name} registered; ${game.players.length} players.`, 'game');
        gameChanged();
        return { playerId: player.id, token: player.token, name: player.name };
    }

    function handleAnswer(body) {
        requireGame();
        submitAnswer(game, slides, body.token, body.answer);
        logger.debug(`${findPlayerByToken(game, body.token).name} answered.`, 'game');
        gameChanged();
        return { ok: true };
    }

    function handleModerator(body) {
        if (body.pin !== moderatorPin) {
            throw new RequestError('wrong-pin');
        }
        const previousStatePath = statePath;
        switch (body.action) {
            case 'check':
                return { ok: true };
            case 'next':
                requireGame();
                advance(game, slides, body.expected ?? null, { timeLimit });
                logger.detail(describeGame(), 'game');
                break;
            case 'back':
                requireGame();
                reopenPrevious(game, slides, body.expected ?? null, { timeLimit });
                logger.detail(`The moderator went back and discarded the answers. ${describeGame()}`, 'game');
                break;
            case 'remove':
                requireGame();
                removePlayer(game, body.playerId);
                break;
            case 'quizzes':
                return { ok: true, current: name, quizzes: library ? library.list() : (quiz ? [{ name, title: quiz.title }] : []) };
            case 'choose':
                chooseFirstQuiz(body.quiz);
                return { ok: true };
            case 'theme':
                pickTheme(body.theme);
                return { ok: true };
            case 'reset':
                requireGame();
                if (body.quiz !== undefined) {
                    switchQuiz(body.quiz);
                }
                game = createGame(newCode());
                logger.info(`The moderator started a new game of "${quiz.title}" with code ${game.code}.`, 'game');
                break;
            default:
                throw new RequestError('unknown-action');
        }
        gameChanged();
        if (statePath !== previousStatePath) {
            discardSavedGame(previousStatePath);
            logger.info(`To resume this game after a restart, serve the quiz "${name}".`, 'server');
        }
        return { ok: true };
    }

    // Changes the look of every screen; the game stays as it is, so nothing is saved.
    function pickTheme(picked) {
        if (!isTheme(picked)) {
            throw new RequestError('unknown-theme');
        }
        theme = picked;
        themePicked = true;
        logger.detail(`The moderator picked the ${theme} theme.`, 'game');
        pushAll();
    }

    // Starts the first quiz of a server that started without one; like a restart, it resumes an unfinished game.
    function chooseFirstQuiz(reference) {
        if (game) {
            throw new RequestError('out-of-sync');
        }
        switchQuiz(reference);
        game = loadGame();
        if (game.stage === 'finished') {
            resumed = false;
            game = createGame(newCode());
        }
        catchUpWithClock();
        logger.info(`The moderator chose "${quiz.title}" (${resumed ? 'resumed the saved game' : 'new game'}) with code ${game.code}.`, 'game');
        gameChanged();
    }

    // Corrects the deadline of a game that was saved before a restart.
    function catchUpWithClock() {
        if (timeLimit === null) {
            game.closesAt = null;
        }
        closeExpired(game, slides);
    }

    // Removes the game the moderator left for another quiz, so a restart cannot bring it back.
    function discardSavedGame(leftStatePath) {
        try {
            rmSync(leftStatePath, { force: true });
        }
        catch (error) {
            logger.warn(`Could not remove the saved game of the previous quiz: ${error.message}`, 'server');
        }
    }

    // Loads the quiz first, so a quiz that cannot be played leaves the running game as it is.
    function switchQuiz(reference) {
        let next;
        try {
            if (!library) {
                throw new QuizNotFoundError('This server has no other quizzes.');
            }
            next = setup(library.load(reference));
        }
        catch (error) {
            if (error instanceof QuizNotFoundError) {
                throw new RequestError('unknown-quiz');
            }
            if (error instanceof QuizFormatError) {
                throw new RequestError('invalid-quiz', error.message);
            }
            throw error;
        }
        // A theme that the moderator picked holds for the first quiz and for new games of the same quiz.
        const keepsPick = themePicked && (quiz === null || next.name === name);
        ({ quiz, name, statePath, mediaDirectory, language, timeLimit } = next);
        if (!keepsPick) {
            // A setup that names no theme keeps the theme of the server.
            theme = next.theme ?? theme;
            themePicked = false;
        }
        ({ slides } = quiz);
        questionsFingerprint = fingerprint(slides);
    }

    function handleUpload(body) {
        if (body.pin !== moderatorPin) {
            throw new RequestError('wrong-pin');
        }
        if (!library) {
            throw new RequestError('not-found');
        }
        const added = library.add(body.file, body.markdown);
        logger.info(`The moderator uploaded the quiz "${added.title}" as ${added.name}.`, 'server');
        return { ok: true, ...added };
    }

    function describeGame() {
        if (game.stage !== 'running') {
            return `The quiz is ${game.stage}.`;
        }
        const phase = game.questionPhase ? ` (${game.questionPhase})` : '';
        return `Now at "${slides[game.slideIndex].title}"${phase}.`;
    }

    function joinQrSvg() {
        const qr = qrcode(0, 'M');
        qr.addData(joinUrl());
        qr.make();
        return qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
    }

    // Serves a file directly inside the media folder; the name check rules out other folders.
    async function serveMedia(response, pathname) {
        const name = pathname.slice(MEDIA_URL_PREFIX.length);
        if (!mediaDirectory || !MEDIA_NAME_RE.test(name)) {
            return false;
        }
        const filePath = path.join(mediaDirectory, name);
        const stats = await lstat(filePath).catch(() => null);
        if (!stats?.isFile()) {
            return false;
        }
        sendMedia(response, name, await readFile(filePath));
        return true;
    }

    async function route(request, response) {
        const url = new URL(request.url, 'http://localhost');
        const { pathname } = url;

        if (request.method === 'GET') {
            if (PAGES[pathname]) {
                const page = await readFile(path.join(WEB_ROOT, PAGES[pathname]), 'utf8');
                return sendText(response, CONTENT_TYPES['.html'], page.replace('{{language}}', language).replace('{{theme}}', theme));
            }
            const asset = pathname.match(ASSET_RE);
            if (asset && existsSync(path.join(WEB_ROOT, 'assets', asset[1]))) {
                const content = await readFile(path.join(WEB_ROOT, 'assets', asset[1]));
                return sendText(response, CONTENT_TYPES[path.extname(asset[1])], content);
            }
            if (pathname.startsWith(MEDIA_URL_PREFIX) && await serveMedia(response, pathname)) {
                return;
            }
            switch (pathname) {
                case '/qr.svg':
                    if (!game) {
                        break;
                    }
                    return sendText(response, 'image/svg+xml; charset=utf-8', joinQrSvg());
                case '/api/events':
                    return openEvents(request, response, url);
            }
        }
        else if (request.method === 'POST') {
            switch (pathname) {
                case '/api/join':
                    return sendJson(response, 200, handleJoin(await readJsonBody(request)));
                case '/api/answer':
                    return sendJson(response, 200, handleAnswer(await readJsonBody(request)));
                case '/api/moderator':
                    return sendJson(response, 200, handleModerator(await readJsonBody(request)));
                case '/api/quizzes':
                    return sendJson(response, 200, handleUpload(await readJsonBody(request, MAX_UPLOAD_BODY_BYTES, 'quiz-too-large')));
            }
        }
        throw new RequestError('not-found');
    }

    const httpServer = createServer((request, response) => {
        route(request, response).catch((error) => {
            if (error instanceof GameError || error instanceof RequestError || error instanceof UploadError) {
                sendJson(response, STATUS_BY_ERROR[error.code] ?? DEFAULT_ERROR_STATUS, { error: error.code, detail: error.detail ?? undefined });
            }
            else {
                logger.error(`${request.method} ${new URL(request.url, 'http://localhost').pathname} failed: ${error.stack}`, 'server');
                if (!response.headersSent) {
                    sendJson(response, 500, { error: 'internal-error' });
                }
                else {
                    response.end();
                }
            }
        });
    });

    /**
   * Starts listening.
   * @param {object} options
   * @param {number} options.port 0 picks a free port
   * @param {string} [options.host] interface to listen on; by default all of them, over IPv4 and IPv6
   * @param {string} [options.publicHost] host name or address players use to reach the server
   * @returns {Promise<number>} the port in use
   */
    async function start({ port, host = undefined, publicHost = 'localhost' }) {
        await new Promise((resolve, reject) => {
            httpServer.once('error', reject);
            httpServer.listen(port, host, resolve);
        });
        const actualPort = httpServer.address().port;
        publicUrl = `http://${publicHost}:${actualPort}`;
        if (game) {
            catchUpWithClock();
            scheduleClose();
            saveGame();
        }
        heartbeat = setInterval(() => {
            for (const client of clients) {
                client.response.write(': ping\n\n');
            }
        }, HEARTBEAT_MS);
        heartbeat.unref();
        return actualPort;
    }

    async function stop() {
        clearInterval(heartbeat);
        clearTimeout(closeTimer);
        for (const client of clients) {
            client.response.end();
        }
        clients.clear();
        if (httpServer.listening) {
            const closed = new Promise((resolve) => httpServer.close(resolve));
            httpServer.closeAllConnections();
            await closed;
        }
    }

    return {
        start,
        stop,
        get game() {
            return game;
        },
        get resumed() {
            return resumed;
        },
        get publicUrl() {
            return publicUrl;
        },
        get language() {
            return language;
        },
        get theme() {
            return theme;
        },
        get moderatorPin() {
            return moderatorPin;
        },
    };
}
