// Moderator screen: start the quiz and drive through the questions.
// It never shows a correct answer, so the moderator can play along.

import { connectEvents, el, errorMessage, offlineBanner, plural, postJson, rankingList, render, t } from './common.js';

const PIN_KEY = 'quiz-moderator-pin';
const RESET_CONFIRM_MS = 4000;


let pin = localStorage.getItem(PIN_KEY);
let events = null;
let state = null;
let busy = false;
let notice = null;
let confirmingReset = false;
let resetTimer = null;

function showPinForm(message = null) {
    const error = el('p', { class: 'form-error', role: 'alert' }, message);
    const input = el('input', {
        id: 'pin', name: 'pin', inputmode: 'numeric', maxlength: 8, required: true, autocomplete: 'off', placeholder: '0000',
    });
    const submit = el('button', { class: 'primary', type: 'submit' }, t('pin.submit'));

    async function onSubmit(event) {
        event.preventDefault();
        submit.disabled = true;
        try {
            await postJson('/api/moderator', { pin: input.value.trim(), action: 'check' });
            pin = input.value.trim();
            localStorage.setItem(PIN_KEY, pin);
            connect();
        }
        catch (failure) {
            error.textContent = errorMessage(failure);
            submit.disabled = false;
        }
    }

    render(
        el('main', { class: 'page' },
            el('h1', {}, t('moderator.title')),
            el('form', { class: 'card form', onsubmit: onSubmit },
                el('label', { for: 'pin' }, t('pin.label')),
                input,
                error,
                submit,
            ),
        ),
    );
    input.focus();
}

async function act(action, extra = {}) {
    busy = true;
    notice = null;
    draw();
    try {
        await postJson('/api/moderator', { pin, action, ...extra });
    }
    catch (failure) {
        notice = errorMessage(failure);
    }
    busy = false;
    draw();
}

function statusLines() {
    const playerCount = state.players.length;
    if (state.stage === 'lobby') {
        return [t('moderator.registration-open'), plural('players-registered', playerCount)];
    }
    if (state.stage === 'finished') {
        return [t('moderator.finished'), t('moderator.final-on-screen')];
    }
    const { slide } = state;
    if (slide.kind === 'info') {
        return [slide.title, t('moderator.info-slide')];
    }
    const phases = {
        show: t('moderator.phase-show'),
        open: t('moderator.phase-open', { answered: state.answeredCount, total: playerCount }),
        closed: t('moderator.phase-closed'),
    };
    return [slide.title, phases[slide.phase]];
}

function resetButton() {
    function onClick() {
        if (!confirmingReset) {
            confirmingReset = true;
            resetTimer = setTimeout(() => {
                confirmingReset = false;
                draw();
            }, RESET_CONFIRM_MS);
            draw();
            return;
        }
        clearTimeout(resetTimer);
        confirmingReset = false;
        act('reset');
    }
    return el('button', { class: confirmingReset ? 'danger confirm' : 'danger', type: 'button', onclick: onClick },
        confirmingReset ? t('reset.confirm') : t('reset.button'));
}

function playerList() {
    if (state.stage !== 'lobby') {
        const answering = state.slide?.kind === 'question' && state.slide.phase !== 'closed';
        return rankingList(state.players, {
            badge: (player) => answering && player.answered && el('span', { class: 'badge answered' }, '●'),
        });
    }
    return el('ul', { class: 'ranking' }, state.players.map((player) => {
        return el('li', { class: 'ranking-row' },
            el('span', { class: 'ranking-name' }, player.name),
            el('button', { class: 'small', type: 'button', onclick: () => act('remove', { playerId: player.id }) }, t('moderator.remove')),
        );
    }));
}

function draw() {
    const [title, detail] = statusLines();
    const action = state.nextAction;
    const waitingForPlayers = action === 'start' && state.players.length === 0;
    render(
        el('main', { class: 'page' },
            el('h1', {}, t('moderator.title')),
            el('div', { class: 'card join-card' },
                el('span', {}, t('moderator.code'), ' ', el('strong', { class: 'code' }, state.code)),
                el('span', { class: 'muted' }, state.joinHost),
            ),
            el('div', { class: 'card' },
                state.stage === 'running' && state.progress.question > 0
          && el('p', { class: 'muted' }, t('progress', state.progress)),
                el('p', { class: 'lead' }, title),
                el('p', {}, detail),
            ),
            action && el('button', {
                class: `primary action action-${action}`,
                type: 'button',
                disabled: busy || waitingForPlayers,
                onclick: () => act('next', { expected: action }),
            }, t(`action.${action}`)),
            notice && el('p', { class: 'form-error', role: 'alert' }, notice),
            el('h2', {}, state.stage === 'lobby' ? t('heading.players') : t('heading.ranking')),
            playerList(),
            resetButton(),
        ),
        offlineBanner(),
    );
}

function onState(next) {
    if (next.stage === 'unauthorized') {
        events.close();
        events = null;
        pin = null;
        localStorage.removeItem(PIN_KEY);
        showPinForm(t('pin.again'));
        return;
    }
    state = next;
    draw();
}

function connect() {
    events = connectEvents(`/api/events?role=moderator&pin=${encodeURIComponent(pin)}`, onState);
}

if (pin) {
    connect();
}
else {
    showPinForm();
}
