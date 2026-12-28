// Helpers shared by the player, presenter and moderator screens.

import { applyTheme } from './effects.js';
import { createTranslator } from './i18n.js';
import english from './lang-en.js';

const RECONNECT_DELAY_MS = 2000;

const ERROR_CODES = [
    'wrong-code', 'invalid-name', 'name-taken', 'registration-closed', 'game-full', 'answers-closed',
    'unknown-player', 'wrong-pin', 'no-players', 'out-of-sync', 'finished',
    'no-previous-question', 'already-reopened',
    'unknown-quiz', 'invalid-quiz', 'invalid-quiz-name', 'quiz-exists', 'quiz-local-images', 'quiz-too-large', 'no-quiz',
    'unknown-theme',
];

// The server puts the language of the game in the lang attribute of every page.
const language = document.documentElement.lang || 'en';

async function loadMessages() {
    if (language === 'en') {
        return english;
    }
    try {
        return (await import(`./lang-${language}.js`)).default;
    }
    catch {
        return english;
    }
}

export const { t, plural } = createTranslator(language, await loadMessages(), english);

export function errorMessage(error) {
    return ERROR_CODES.includes(error.code) ? t(`error.${error.code}`) : t('error.unknown');
}

/** Creates an element; "on..." attributes become event listeners and empty children are skipped. */
export function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
        if (value === null || value === undefined || value === false) {
            continue;
        }
        if (name === 'class') {
            node.className = value;
        }
        else if (name.startsWith('on')) {
            node.addEventListener(name.slice(2), value);
        }
        else {
            node.setAttribute(name, value === true ? '' : value);
        }
    }
    node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
    return node;
}

export function render(...children) {
    document.getElementById('app').replaceChildren(...children.flat(Infinity).filter(Boolean));
}

export async function postJson(url, body) {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.error ?? 'request-failed');
        error.code = data.error;
        error.detail = data.detail ?? null;
        throw error;
    }
    return data;
}

// The quiz of the first view; the pictures of another quiz can have the same addresses.
let shownQuiz = null;

/**
 * Listens to the game state the server pushes.
 * Phones suspend background tabs, so the stream reconnects when the page becomes visible again.
 */
export function connectEvents(url, onState) {
    let source = null;
    let closed = false;
    let retryTimer = null;

    function setOnline(online) {
        document.body.classList.toggle('offline', !online);
    }

    function open() {
        clearTimeout(retryTimer);
        source?.close();
        source = new EventSource(url);
        source.onopen = () => setOnline(true);
        source.onmessage = (event) => {
            setOnline(true);
            const view = JSON.parse(event.data);
            // The server restarted in another language: load the page again in that language.
            if (view.language && view.language !== language) {
                location.reload();
                return;
            }
            // The moderator chose another quiz: load the page again, so no picture of the old quiz stays.
            if (view.quiz && shownQuiz && view.quiz !== shownQuiz) {
                location.reload();
                return;
            }
            shownQuiz = view.quiz ?? shownQuiz;
            // The theme can change during a game; the page follows without loading again.
            applyTheme(view.theme);
            onState(view);
        };
        source.onerror = () => {
            setOnline(false);
            if (!closed && source.readyState === EventSource.CLOSED) {
                retryTimer = setTimeout(open, RECONNECT_DELAY_MS);
            }
        };
    }

    function onVisible() {
        if (!closed && document.visibilityState === 'visible' && source.readyState !== EventSource.OPEN) {
            open();
        }
    }

    document.addEventListener('visibilitychange', onVisible);
    open();

    return {
        close() {
            closed = true;
            clearTimeout(retryTimer);
            document.removeEventListener('visibilitychange', onVisible);
            source.close();
            setOnline(true);
        },
    };
}

export function points(count) {
    return plural('points', count);
}

export function offlineBanner() {
    return el('div', { class: 'offline-banner', role: 'status' }, t('offline'));
}

/**
 * Builds the answer boxes of a question, two to six of them.
 * @param {object} slide question slide as sent by the server
 * @param {object} [options]
 * @param {string | null} [options.selected] letter to highlight as the player's pick
 * @param {(letter: string) => void} [options.onPick] makes the boxes buttons
 * @param {boolean} [options.showDetails] show the extra text and who picked each answer
 * @param {() => void} [options.onImageLoad] called when an answer image has loaded
 */
export function answerGrid(slide, { selected = null, onPick = null, showDetails = false, onImageLoad = null } = {}) {
    const revealed = slide.phase === 'closed';
    const boxes = slide.answers.map((answer) => {
        const classes = ['answer-box'];
        if (answer.image) {
            classes.push('has-image');
        }
        if (revealed) {
            classes.push('revealed', answer.letter === slide.correct ? 'correct' : 'incorrect');
        }
        if (answer.letter === selected) {
            classes.push('selected');
        }
        // An image with an empty alt text is decorative, so the letter badge names the answer.
        const content = [
            el('span', { class: `answer-option answer-${answer.letter.toLowerCase()}` }, answer.letter),
            answer.image && el('img', {
                class: 'answer-image',
                src: answer.image.url,
                alt: answer.image.alt ?? '',
                onload: onImageLoad,
            }),
            el('span', { class: 'answer-body' },
                answer.text && el('span', { class: 'answer-text' }, answer.text),
                showDetails && revealed && answer.extra && el('span', { class: 'answer-extra' }, answer.extra),
                showDetails && revealed && answer.picks.length > 0 && el('span', { class: 'answer-picks' },
                    answer.picks.map((name) => el('span', { class: 'pick' }, name))),
            ),
        ];
        if (!onPick) {
            return el('div', { class: classes.join(' ') }, content);
        }
        return el('button', {
            'class': classes.join(' '),
            'type': 'button',
            'disabled': slide.phase !== 'open',
            'aria-pressed': String(answer.letter === selected),
            'onclick': () => onPick(answer.letter),
        }, content);
    });
    return el('div', { class: 'answer-grid' }, boxes);
}

export function rankingList(players, { highlightId = null, showScores = true, badge = null } = {}) {
    return el('ol', { class: 'ranking' }, players.map((player) => {
        return el('li', { class: player.id === highlightId ? 'ranking-row me' : 'ranking-row' },
            showScores && el('span', { class: 'ranking-rank' }, `${player.rank}.`),
            el('span', { class: 'ranking-name' }, player.name),
            badge?.(player),
            showScores && el('span', { class: 'ranking-score' }, String(player.score)),
        );
    }));
}
