// Moderator screen: start the quiz and drive through the questions.
// It never shows a correct answer, so the moderator can play along.

import { connectEvents, el, errorMessage, offlineBanner, postJson, rankingList, render } from './common.js';

const PIN_KEY = 'quiz-moderator-pin';
const RESET_CONFIRM_MS = 4000;

const ACTION_LABELS = {
    start: 'Start de quiz',
    next: 'Volgende',
    open: 'Open voor antwoorden',
    close: 'Sluit de vraag',
    finish: 'Toon de eindstand',
};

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
    const submit = el('button', { class: 'primary', type: 'submit' }, 'Verder');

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
            el('h1', {}, 'Quizmaster'),
            el('form', { class: 'card form', onsubmit: onSubmit },
                el('label', { for: 'pin' }, 'Pincode uit het servervenster'),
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
        return ['Registratie open', `${playerCount} ${playerCount === 1 ? 'speler' : 'spelers'} aangemeld`];
    }
    if (state.stage === 'finished') {
        return ['De quiz is afgelopen', 'De eindstand staat op het grote scherm'];
    }
    const { slide } = state;
    if (slide.kind === 'info') {
        return [slide.title, 'Infodia op het grote scherm'];
    }
    const phases = {
        show: 'De vraag wordt getoond',
        open: `Open voor antwoorden · ${state.answeredCount} van ${playerCount} geantwoord`,
        closed: 'Gesloten · het antwoord wordt getoond',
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
        confirmingReset ? 'Zeker? Tik opnieuw om alles te wissen' : 'Nieuw spel');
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
            el('button', { class: 'small', type: 'button', onclick: () => act('remove', { playerId: player.id }) }, 'Verwijder'),
        );
    }));
}

function draw() {
    const [title, detail] = statusLines();
    const action = state.nextAction;
    const waitingForPlayers = action === 'start' && state.players.length === 0;
    render(
        el('main', { class: 'page' },
            el('h1', {}, 'Quizmaster'),
            el('div', { class: 'card join-card' },
                el('span', {}, 'Code ', el('strong', { class: 'code' }, state.code)),
                el('span', { class: 'muted' }, state.joinHost),
            ),
            el('div', { class: 'card' },
                state.stage === 'running' && state.progress.question > 0
          && el('p', { class: 'muted' }, `Vraag ${state.progress.question} van ${state.progress.questions}`),
                el('p', { class: 'lead' }, title),
                el('p', {}, detail),
            ),
            action && el('button', {
                class: `primary action action-${action}`,
                type: 'button',
                disabled: busy || waitingForPlayers,
                onclick: () => act('next', { expected: action }),
            }, ACTION_LABELS[action]),
            notice && el('p', { class: 'form-error', role: 'alert' }, notice),
            el('h2', {}, state.stage === 'lobby' ? 'Deelnemers' : 'Stand'),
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
        showPinForm('Vul de pincode opnieuw in.');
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
