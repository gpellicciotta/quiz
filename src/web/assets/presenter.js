// Presenter screen: the big screen everybody watches.

import { answerGrid, connectEvents, el, offlineBanner, points, rankingList, render } from './common.js';

function lobby(state) {
    const count = state.players.length;
    return [
        el('h1', {}, state.quizTitle),
        el('div', { class: 'join' },
            el('img', { class: 'join-qr', src: `/qr.svg?code=${state.code}`, alt: 'QR-code om mee te doen' }),
            el('div', { class: 'join-steps' },
                el('p', { class: 'join-label' }, 'Scan de code, of ga op je telefoon naar'),
                el('p', { class: 'join-host' }, state.joinHost),
                el('p', { class: 'join-label' }, 'en vul deze code in'),
                el('p', { class: 'join-code' }, state.code),
            ),
        ),
        el('p', { class: 'stage-note' },
            count === 0 ? 'Nog niemand aangemeld.' : `${count} ${count === 1 ? 'speler' : 'spelers'} aangemeld. Wachten op de quizmaster…`),
    ];
}

function infoSlide(slide) {
    return [
        el('h1', {}, slide.title),
        slide.blocks.map((block) => {
            if (block.type === 'list') {
                return el('ul', { class: 'info-list' }, block.items.map((item) => el('li', {}, item)));
            }
            return el('p', { class: 'info-text' }, block.text);
        }),
    ];
}

function phaseNote(state) {
    const { slide, players } = state;
    if (slide.phase === 'show') {
        return 'Lees de vraag. Antwoorden kan zo meteen.';
    }
    const answered = players.filter((player) => player.answered).length;
    if (slide.phase === 'open') {
        return `Antwoord op je telefoon · ${answered} van ${players.length} geantwoord`;
    }
    return slide.extra ?? 'Antwoorden gesloten.';
}

function questionSlide(state) {
    const { slide } = state;
    const container = slide.image ? 'question-container' : 'question-container no-image';
    return [
        el('p', { class: 'question-title' }, slide.title, slide.points > 1 && ` · ${points(slide.points)}`),
        el('div', { class: container },
            el('div', { class: 'question-text' }, slide.text),
            slide.image && el('div', { class: 'question-image' }, el('img', { src: slide.image.url, alt: slide.image.alt })),
            answerGrid(slide, { showDetails: true }),
        ),
        el('p', { class: `stage-note phase-${slide.phase}` }, phaseNote(state)),
    ];
}

function finished(state) {
    const winners = state.players.filter((player) => player.rank === 1);
    return [
        el('h1', {}, 'Eindstand'),
        el('p', { class: 'winner-label' }, winners.length === 1 ? 'De winnaar is' : 'De winnaars zijn'),
        el('p', { class: 'winner-name' }, winners.map((player) => player.name).join(' & ')),
        el('p', { class: 'stage-note' }, winners.length > 0 && `met ${points(winners[0].score)}`),
    ];
}

// Next to each name: who has answered while the question is open, who was right once it is closed.
function playerBadge(state) {
    const slide = state.slide;
    if (state.stage !== 'running' || slide?.kind !== 'question') {
        return () => null;
    }
    if (slide.phase === 'closed') {
        const right = slide.answers.find((answer) => answer.letter === slide.correct).picks;
        return (player) => {
            const isRight = right.includes(player.name);
            return el('span', { class: isRight ? 'badge right' : 'badge wrong' }, isRight ? '✓' : '✗');
        };
    }
    return (player) => player.answered && el('span', { class: 'badge answered', title: 'Heeft geantwoord' }, '●');
}

function sidebar(state) {
    const inLobby = state.stage === 'lobby';
    const { question, questions } = state.progress;
    return el('aside', { class: 'sidebar' },
        el('h2', {}, inLobby ? 'Deelnemers' : 'Stand'),
        rankingList(state.players, { showScores: !inLobby, badge: playerBadge(state) }),
        state.stage === 'finished' && el('p', { class: 'sidebar-progress' }, `${questions} vragen gespeeld`),
        state.stage === 'running' && question > 0 && el('p', { class: 'sidebar-progress' }, `Vraag ${question} van ${questions}`),
    );
}

function draw(state) {
    let content;
    if (state.stage === 'lobby') {
        content = lobby(state);
    }
    else if (state.stage === 'finished') {
        content = finished(state);
    }
    else if (state.slide.kind === 'question') {
        content = questionSlide(state);
    }
    else {
        content = infoSlide(state.slide);
    }
    render(
        el('div', { class: 'screen' },
            el('main', { class: `stage stage-${state.slide?.kind ?? state.stage}` }, content),
            sidebar(state),
        ),
        offlineBanner(),
    );
}

connectEvents('/api/events?role=presenter', draw);
