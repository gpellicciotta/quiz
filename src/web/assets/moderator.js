// Moderator screen: start the quiz and drive through the questions.
// It never shows a correct answer, so the moderator can play along.

import { connectEvents, el, errorMessage, offlineBanner, plural, postJson, rankingList, render, t } from './common.js';
import { THEME_NAMES } from './themes.js';

const PIN_KEY = 'quiz-moderator-pin';
const CONFIRM_MS = 4000;
const MAX_UPLOAD_BYTES = 1_000_000;

let pin = localStorage.getItem(PIN_KEY);
let events = null;
let state = null;
let busy = false;
let notice = null;
// The action that waits for a second tap: 'back', 'reset', or null.
let confirming = null;
let confirmTimer = null;
// The open quiz choice: { quizzes, selected, message, error }, or null.
let choice = null;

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

function stopConfirming() {
    clearTimeout(confirmTimer);
    confirming = null;
}

// Returns true on the second tap; the first one only asks for it.
function confirmed(action) {
    const isSecondTap = confirming === action;
    stopConfirming();
    if (!isSecondTap) {
        confirming = action;
        confirmTimer = setTimeout(() => {
            confirming = null;
            draw();
        }, CONFIRM_MS);
        draw();
    }
    return isSecondTap;
}

async function openChoice() {
    const { stage } = state;
    try {
        const { quizzes, current } = await postJson('/api/moderator', { pin, action: 'quizzes' });
        // Another moderator page can choose the first quiz meanwhile.
        if (stage === 'choosing' && state.stage !== 'choosing') {
            return;
        }
        notice = null;
        choice = { quizzes, selected: current, message: null, error: null };
    }
    catch (failure) {
        notice = errorMessage(failure);
    }
    draw();
    document.querySelector('.quiz-choice')?.scrollIntoView({ block: 'nearest' });
}

function closeChoice() {
    stopConfirming();
    choice = null;
    draw();
}

async function uploadQuiz(file) {
    stopConfirming();
    let message = null;
    let error = null;
    let added = null;
    try {
        if (file.size > MAX_UPLOAD_BYTES) {
            throw Object.assign(new Error('quiz-too-large'), { code: 'quiz-too-large' });
        }
        added = await postJson('/api/quizzes', { pin, file: file.name, markdown: await file.text() });
        message = t('choice.uploaded', { title: added.title });
    }
    catch (failure) {
        error = [errorMessage(failure), failure.detail].filter(Boolean).join(' ');
    }
    if (!choice) {
        return;
    }
    if (added) {
        const others = choice.quizzes.filter((quiz) => quiz.name !== added.name);
        choice.quizzes = [{ name: added.name, title: added.title }, ...others];
        choice.selected = added.name;
    }
    Object.assign(choice, { message, error });
    draw();
}

async function startNewGame() {
    if (!confirmed('reset')) {
        return;
    }
    const { selected } = choice;
    closeChoice();
    await act('reset', { quiz: selected });
}

function quizOption({ name, title }) {
    return el('label', { class: 'quiz-option' },
        el('input', {
            type: 'radio',
            name: 'quiz',
            value: name,
            checked: name === choice.selected,
            onchange: () => {
                stopConfirming();
                choice.selected = name;
                draw();
            },
        }),
        el('span', {}, title, el('span', { class: 'muted quiz-name' }, name)),
    );
}

// The start of a new game: choose a quiz or upload one, then confirm.
function newGame() {
    if (!choice) {
        return el('button', { class: 'danger', type: 'button', disabled: busy, onclick: openChoice }, t('reset.button'));
    }
    return choiceCard(
        el('button', { class: confirming === 'reset' ? 'danger confirm start-game' : 'danger start-game', type: 'button', disabled: busy, onclick: startNewGame },
            confirming === 'reset' ? t('reset.confirm') : t('choice.start')),
        el('button', { class: 'small', type: 'button', onclick: closeChoice }, t('choice.cancel')),
    );
}

// The first quiz of a server that started without one: no game can be lost, so one tap is enough.
function firstQuiz() {
    return choice && choiceCard(
        el('button', {
            class: 'primary start-game',
            type: 'button',
            disabled: busy || !choice.selected,
            onclick: () => act('choose', { quiz: choice.selected }),
        }, t('choice.play')),
    );
}

function choiceCard(...buttons) {
    return el('section', { class: 'card quiz-choice' },
        el('fieldset', {},
            el('legend', { class: 'lead' }, t('choice.title')),
            choice.quizzes.map(quizOption),
        ),
        el('label', { class: 'upload' },
            t('choice.upload'),
            el('input', { type: 'file', accept: '.md', onchange: (event) => event.target.files[0] && uploadQuiz(event.target.files[0]) }),
        ),
        choice.message && el('p', { role: 'status' }, choice.message),
        choice.error && el('p', { class: 'form-error', role: 'alert' }, choice.error),
        buttons,
    );
}

// The look of all screens: one button per theme. A pick applies at once and costs nothing, so one tap is enough.
// A tap on the current theme counts as a pick too, so it holds for the first quiz.
function themeChoice() {
    return el('section', { class: 'card theme-choice' },
        el('p', { class: 'lead', id: 'theme-title' }, t('theme.title')),
        el('div', { 'class': 'theme-options', 'role': 'group', 'aria-labelledby': 'theme-title' },
            THEME_NAMES.map((name) => el('button', {
                'class': 'small',
                'type': 'button',
                'aria-pressed': String(name === state.theme),
                'disabled': busy,
                'onclick': () => act('theme', { theme: name }),
            }, t(`theme.${name}`))),
        ),
    );
}

// Reopens the previous question; its answers and points are lost, so it takes a second tap.
function goBack() {
    const { previousQuestion } = state;
    if (!previousQuestion) {
        return null;
    }
    const isConfirming = confirming === 'back';
    return el('button', {
        class: isConfirming ? 'danger confirm go-back' : 'danger go-back',
        type: 'button',
        disabled: busy,
        onclick: () => confirmed('back') && act('back', { expected: previousQuestion.number }),
    }, isConfirming ? t('back.confirm') : t('back.button', { title: previousQuestion.title }));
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

function drawChoosing() {
    render(
        el('main', { class: 'page' },
            el('h1', {}, t('moderator.title')),
            notice && el('p', { class: 'form-error', role: 'alert' }, notice),
            firstQuiz(),
            themeChoice(),
        ),
        offlineBanner(),
    );
}

function draw() {
    if (state.stage === 'choosing') {
        drawChoosing();
        return;
    }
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
            goBack(),
            notice && el('p', { class: 'form-error', role: 'alert' }, notice),
            el('h2', {}, state.stage === 'lobby' ? t('heading.players') : t('heading.ranking')),
            playerList(),
            themeChoice(),
            newGame(),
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
    if (confirming === 'back' && state?.previousQuestion?.number !== next.previousQuestion?.number) {
        stopConfirming();
    }
    if (state?.stage === 'choosing' && next.stage !== 'choosing') {
        choice = null;
    }
    state = next;
    draw();
    if (state.stage === 'choosing' && !choice) {
        openChoice();
    }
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
