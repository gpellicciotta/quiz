// Presenter screen: the big screen everybody watches.

import { answerGrid, connectEvents, el, offlineBanner, plural, points, rankingList, render, t } from './common.js';

function lobby(state) {
    const count = state.players.length;
    return [
        el('h1', {}, state.quizTitle),
        el('div', { class: 'join' },
            el('img', { class: 'join-qr', src: `/qr.svg?code=${state.code}`, alt: t('presenter.qr-alt') }),
            el('div', { class: 'join-steps' },
                el('p', { class: 'join-label' }, t('presenter.scan')),
                el('p', { class: 'join-host' }, state.joinHost),
                el('p', { class: 'join-label' }, t('presenter.enter-code')),
                el('p', { class: 'join-code' }, state.code),
            ),
        ),
        el('p', { class: 'stage-note' },
            count === 0 ? t('presenter.nobody') : plural('presenter.waiting', count)),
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
        return t('question.read');
    }
    const answered = players.filter((player) => player.answered).length;
    if (slide.phase === 'open') {
        return t('presenter.phase-open', { answered, total: players.length });
    }
    return slide.extra ?? t('presenter.closed');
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
        el('h1', {}, t('final.title')),
        el('p', { class: 'winner-label' }, plural('presenter.winner', winners.length)),
        el('p', { class: 'winner-name' }, winners.map((player) => player.name).join(' & ')),
        el('p', { class: 'stage-note' }, winners.length > 0 && t('presenter.with-points', { points: points(winners[0].score) })),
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
    return (player) => player.answered && el('span', { class: 'badge answered', title: t('presenter.answered') }, '●');
}

function sidebar(state) {
    const inLobby = state.stage === 'lobby';
    const { question, questions } = state.progress;
    return el('aside', { class: 'sidebar' },
        el('h2', {}, inLobby ? t('heading.players') : t('heading.ranking')),
        rankingList(state.players, { showScores: !inLobby, badge: playerBadge(state) }),
        state.stage === 'finished' && el('p', { class: 'sidebar-progress' }, plural('presenter.played', questions)),
        state.stage === 'running' && question > 0 && el('p', { class: 'sidebar-progress' }, t('progress', { question, questions })),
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
