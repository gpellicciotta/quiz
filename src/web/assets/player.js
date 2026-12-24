// Player screen: register with the code and a name, then answer the questions.

import { answerGrid, connectEvents, el, errorMessage, offlineBanner, points, postJson, rankingList, render } from './common.js';

const TOKEN_KEY = 'quiz-player-token';

let token = localStorage.getItem(TOKEN_KEY);
let events = null;
let state = null;
let pendingAnswer = null;
let notice = null;

function showJoinForm(message = null) {
    const codeFromLink = new URLSearchParams(location.search).get('code') ?? '';
    const error = el('p', { class: 'form-error', role: 'alert' }, message);
    const code = el('input', {
        id: 'code', name: 'code', value: codeFromLink, maxlength: 4, required: true,
        autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCD',
    });
    const name = el('input', { id: 'name', name: 'name', maxlength: 20, required: true, autocomplete: 'off', placeholder: 'Je naam' });
    const submit = el('button', { class: 'primary', type: 'submit' }, 'Doe mee');

    async function onSubmit(event) {
        event.preventDefault();
        submit.disabled = true;
        try {
            const joined = await postJson('/api/join', { code: code.value, name: name.value });
            token = joined.token;
            localStorage.setItem(TOKEN_KEY, token);
            connect();
        }
        catch (failure) {
            error.textContent = errorMessage(failure);
            submit.disabled = false;
        }
    }

    render(
        el('main', { class: 'page' },
            el('h1', {}, 'Quiz'),
            el('form', { class: 'card form', onsubmit: onSubmit },
                el('label', { for: 'code' }, 'Code van het grote scherm'),
                code,
                el('label', { for: 'name' }, 'Je naam'),
                name,
                error,
                submit,
            ),
        ),
    );
    (codeFromLink ? name : code).focus();
}

function topBar() {
    return el('header', { class: 'topbar' },
        el('span', { class: 'topbar-name' }, state.me.name),
        el('span', { class: 'topbar-score' }, points(state.me.score)),
    );
}

function lobby() {
    return [
        el('h1', {}, state.quizTitle),
        el('div', { class: 'card' },
            el('p', { class: 'lead' }, `Welkom, ${state.me.name}!`),
            el('p', {}, 'Wacht tot de quizmaster de quiz start.'),
            el('p', { class: 'muted' }, `Aangemeld: ${state.players.join(', ')}`),
        ),
    ];
}

function infoSlide() {
    return [
        el('h1', {}, state.slide.title),
        el('div', { class: 'card' }, el('p', { class: 'lead' }, 'Kijk naar het grote scherm.')),
    ];
}

function questionStatus(slide, selected) {
    if (slide.phase === 'show') {
        return el('p', { class: 'status' }, 'Lees de vraag. Antwoorden kan zo meteen.');
    }
    if (slide.phase === 'open') {
        return el('p', { class: 'status' }, selected ? `Je koos ${selected}. Wijzigen kan nog.` : 'Kies je antwoord.');
    }
    if (slide.myAnswer === null) {
        return el('p', { class: 'status result wrong' }, 'Geen antwoord gegeven.');
    }
    if (slide.gained > 0) {
        return el('p', { class: 'status result right' }, `Juist! +${points(slide.gained)}`);
    }
    return el('p', { class: 'status result wrong' }, `Helaas. Het juiste antwoord was ${slide.correct}.`);
}

async function pick(letter) {
    pendingAnswer = letter;
    notice = null;
    draw();
    try {
        await postJson('/api/answer', { token, answer: letter });
    }
    catch (failure) {
        pendingAnswer = null;
        notice = errorMessage(failure);
        draw();
    }
}

function questionSlide() {
    const { slide } = state;
    const selected = slide.phase === 'open' ? (pendingAnswer ?? slide.myAnswer) : slide.myAnswer;
    return [
        el('p', { class: 'question-title' }, slide.title, slide.points > 1 && ` · ${points(slide.points)}`),
        el('p', { class: 'question-text' }, slide.text),
        slide.image && el('img', { class: 'question-picture', src: slide.image.url, alt: slide.image.alt }),
        answerGrid(slide, { selected, onPick: pick }),
        questionStatus(slide, selected),
        notice && el('p', { class: 'form-error', role: 'alert' }, notice),
    ];
}

function finished() {
    const winner = state.me.rank === 1;
    return [
        el('h1', {}, 'Eindstand'),
        el('div', { class: 'card' },
            el('p', { class: 'lead' }, winner ? 'Gewonnen! Proficiat!' : `Je eindigde op plaats ${state.me.rank}.`),
            el('p', {}, `Je behaalde ${points(state.me.score)}.`),
        ),
        rankingList(state.ranking, { highlightId: state.me.id }),
    ];
}

function draw() {
    let content;
    if (state.stage === 'lobby') {
        content = lobby();
    }
    else if (state.stage === 'finished') {
        content = finished();
    }
    else if (state.slide.kind === 'question') {
        content = questionSlide();
    }
    else {
        content = infoSlide();
    }
    render(topBar(), el('main', { class: 'page' }, content), offlineBanner());
}

function onState(next) {
    if (next.stage === 'unknown') {
        events.close();
        events = null;
        token = null;
        localStorage.removeItem(TOKEN_KEY);
        showJoinForm('Meld je aan om mee te doen.');
        return;
    }
    state = next;
    pendingAnswer = null;
    draw();
}

function connect() {
    events = connectEvents(`/api/events?role=player&token=${encodeURIComponent(token)}`, onState);
}

if (token) {
    connect();
}
else {
    showJoinForm();
}
