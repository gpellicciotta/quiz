// Helpers shared by the player, presenter and moderator screens.

const RECONNECT_DELAY_MS = 2000;

const ERROR_MESSAGES = {
    'wrong-code': 'Die code klopt niet. Kijk op het grote scherm.',
    'invalid-name': 'Vul een naam in van maximaal 20 tekens.',
    'name-taken': 'Die naam is al gekozen. Kies een andere naam.',
    'registration-closed': 'De quiz is al gestart; meedoen kan niet meer.',
    'game-full': 'Er doen al te veel spelers mee.',
    'answers-closed': 'Deze vraag is niet open voor antwoorden.',
    'unknown-player': 'Je bent niet meer aangemeld. Meld je opnieuw aan.',
    'wrong-pin': 'Die pincode klopt niet.',
    'no-players': 'Er is nog niemand aangemeld.',
    'out-of-sync': 'Het scherm liep achter; probeer het opnieuw.',
    'finished': 'De quiz is afgelopen.',
};

export function errorMessage(error) {
    return ERROR_MESSAGES[error.code] ?? 'Er ging iets mis. Probeer het opnieuw.';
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
        throw error;
    }
    return data;
}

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
            onState(JSON.parse(event.data));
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
    return count === 1 ? '1 punt' : `${count} punten`;
}

export function offlineBanner() {
    return el('div', { class: 'offline-banner', role: 'status' }, 'Verbinding verbroken. Even geduld…');
}

/**
 * Builds the four answer boxes of a question.
 * @param {object} slide question slide as sent by the server
 * @param {object} [options]
 * @param {string | null} [options.selected] letter to highlight as the player's pick
 * @param {(letter: string) => void} [options.onPick] makes the boxes buttons
 * @param {boolean} [options.showDetails] show the extra text and who picked each answer
 */
export function answerGrid(slide, { selected = null, onPick = null, showDetails = false } = {}) {
    const revealed = slide.phase === 'closed';
    const boxes = slide.answers.map((answer) => {
        const classes = ['answer-box'];
        if (revealed) {
            classes.push('revealed', answer.letter === slide.correct ? 'correct' : 'incorrect');
        }
        if (answer.letter === selected) {
            classes.push('selected');
        }
        const content = [
            el('span', { class: `answer-option answer-${answer.letter.toLowerCase()}` }, answer.letter),
            el('span', { class: 'answer-body' },
                el('span', { class: 'answer-text' }, answer.text),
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
