import { readFile } from 'node:fs/promises';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    advance,
    closeExpired,
    createGame,
    GameError,
    joinPlayer,
    moderatorView,
    playerView,
    presenterView,
    ranking,
    removePlayer,
    reopenPrevious,
    submitAnswer,
} from '../src/game.js';
import { parseQuiz } from '../src/questions.js';

const sample = await readFile(new URL('./fixtures/sample-quiz.md', import.meta.url), 'utf8');
// Slides: 0 = title, 1 = rules, 2 = question (correct C, 1 point), 3 = bonus question (correct D, 5 points).
const { slides } = parseQuiz(sample);

let counter;
const ids = {
    newId: () => `p${++counter}`,
    newToken: () => `t${counter}`,
};

function errorCode(action) {
    try {
        action();
    }
    catch (error) {
        if (error instanceof GameError) {
            return error.code;
        }
        throw error;
    }
    return null;
}

function join(game, name) {
    return joinPlayer(game, { code: game.code, name }, ids);
}

function advanceTimes(game, times) {
    for (let i = 0; i < times; i++) {
        advance(game, slides);
    }
}

let game;
let ann;
let bob;

beforeEach(() => {
    counter = 0;
    game = createGame('ABCD');
    ann = join(game, 'Ann');
    bob = join(game, 'Bob');
});

describe('registration', () => {
    it('registers players with an id and a token', () => {
        expect(ann).toEqual({ id: 'p1', token: 't1', name: 'Ann' });
        expect(game.players.map((player) => player.name)).toEqual(['Ann', 'Bob']);
    });

    it('accepts the code in any case and trims the name', () => {
        const player = joinPlayer(game, { code: ' abcd ', name: '  Carl   the  Great ' }, ids);
        expect(player.name).toBe('Carl the Great');
    });

    it('rejects a wrong code, an invalid name and a taken name', () => {
        expect(errorCode(() => joinPlayer(game, { code: 'XXXX', name: 'Carl' }, ids))).toBe('wrong-code');
        expect(errorCode(() => join(game, '   '))).toBe('invalid-name');
        expect(errorCode(() => join(game, 'x'.repeat(21)))).toBe('invalid-name');
        expect(errorCode(() => join(game, 'ann'))).toBe('name-taken');
    });

    it('stops when the quiz starts', () => {
        advance(game, slides);
        expect(game.stage).toBe('running');
        expect(errorCode(() => join(game, 'Carl'))).toBe('registration-closed');
        expect(errorCode(() => removePlayer(game, ann.id))).toBe('registration-closed');
    });

    it('lets the moderator remove a player before the start', () => {
        removePlayer(game, ann.id);
        expect(game.players.map((player) => player.name)).toEqual(['Bob']);
    });

    it('needs at least one player to start', () => {
        const empty = createGame('ABCD');
        expect(errorCode(() => advance(empty, slides))).toBe('no-players');
    });
});

describe('driving the quiz', () => {
    it('walks through info slides and the three phases of each question', () => {
        const trail = [];
        while (game.stage !== 'finished') {
            advance(game, slides);
            trail.push(`${game.stage}:${game.slideIndex}:${game.questionPhase}`);
        }
        expect(trail).toEqual([
            'running:0:null',
            'running:1:null',
            'running:2:show',
            'running:2:open',
            'running:2:closed',
            'running:3:show',
            'running:3:open',
            'running:3:closed',
            'finished:4:null',
        ]);
        expect(errorCode(() => advance(game, slides))).toBe('finished');
    });

    it('tells the moderator which action comes next', () => {
        const actions = [];
        while (game.stage !== 'finished') {
            actions.push(moderatorView(game, slides).nextAction);
            advance(game, slides);
        }
        actions.push(moderatorView(game, slides).nextAction);
        expect(actions).toEqual(['start', 'next', 'next', 'open', 'close', 'next', 'open', 'close', 'finish', null]);
    });

    it('refuses an action the moderator did not expect', () => {
        expect(errorCode(() => advance(game, slides, 'open'))).toBe('out-of-sync');
        advance(game, slides, 'start');
        expect(game.stage).toBe('running');
    });
});

describe('answering', () => {
    it('only accepts answers while the question is open', () => {
        advanceTimes(game, 3);
        expect(errorCode(() => submitAnswer(game, slides, ann.token, 'C'))).toBe('answers-closed');
        advance(game, slides);
        submitAnswer(game, slides, ann.token, 'C');
        advance(game, slides);
        expect(errorCode(() => submitAnswer(game, slides, bob.token, 'C'))).toBe('answers-closed');
    });

    it('rejects unknown players and invalid answers', () => {
        advanceTimes(game, 4);
        expect(errorCode(() => submitAnswer(game, slides, 'nope', 'C'))).toBe('unknown-player');
        expect(errorCode(() => submitAnswer(game, slides, ann.token, 'E'))).toBe('invalid-answer');
    });

    it('keeps the last answer a player gave', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'A');
        submitAnswer(game, slides, ann.token, 'c');
        expect(playerView(game, slides, ann.id).slide.myAnswer).toBe('C');
    });
});

describe('questions with two to six answers', () => {
    function questionWith(count, correct, points = 2) {
        const letters = 'ABCDEF'.slice(0, count).split('');
        return {
            kind: 'question',
            title: `${count} answers`,
            text: 'Which one?',
            image: null,
            points,
            correct,
            extra: null,
            answers: letters.map((letter) => ({ letter, text: `Answer ${letter}`, extra: null })),
        };
    }

    // Slides: 0 = six answers (correct E), 1 = three answers (correct B).
    const varied = [questionWith(6, 'E'), questionWith(3, 'B')];

    function openSlide(index) {
        advance(game, varied, 'start');
        advance(game, varied, 'open');
        for (let i = 0; i < index; i++) {
            advance(game, varied, 'close');
            advance(game, varied, 'next');
            advance(game, varied, 'open');
        }
    }

    it('accepts letter F on a six-answer question and grades E as correct', () => {
        openSlide(0);
        submitAnswer(game, varied, ann.token, 'e');
        submitAnswer(game, varied, bob.token, 'F');
        expect(playerView(game, varied, bob.id).slide.myAnswer).toBe('F');
        advance(game, varied, 'close');

        expect(ranking(game, varied).map((player) => [player.name, player.score])).toEqual([['Ann', 2], ['Bob', 0]]);
        const presenter = presenterView(game, varied);
        expect(presenter.slide.correct).toBe('E');
        expect(presenter.slide.answers.map((answer) => answer.picks)).toEqual([[], [], [], [], ['Ann'], ['Bob']]);
        expect(playerView(game, varied, ann.id).slide).toMatchObject({ correct: 'E', myAnswer: 'E', gained: 2 });
        expect(playerView(game, varied, ann.id).slide.answers.map((answer) => answer.letter)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    });

    it('rejects letter D on a three-answer question', () => {
        openSlide(1);
        expect(errorCode(() => submitAnswer(game, varied, ann.token, 'D'))).toBe('invalid-answer');
        expect(errorCode(() => submitAnswer(game, varied, ann.token, 'F'))).toBe('invalid-answer');
        submitAnswer(game, varied, ann.token, 'C');
        expect(playerView(game, varied, ann.id).slide.myAnswer).toBe('C');
    });

    it('rejects letters that are no single answer letter', () => {
        openSlide(0);
        for (const answer of ['G', 'AB', '', null, 'a b']) {
            expect(errorCode(() => submitAnswer(game, varied, ann.token, answer)), String(answer)).toBe('invalid-answer');
        }
    });
});

describe('scoring', () => {
    it('grades a question only when it closes', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        submitAnswer(game, slides, bob.token, 'A');
        expect(ranking(game, slides).map((player) => player.score)).toEqual([0, 0]);
        advance(game, slides);
        expect(ranking(game, slides)).toEqual([
            { id: 'p1', name: 'Ann', score: 1, rank: 1 },
            { id: 'p2', name: 'Bob', score: 0, rank: 2 },
        ]);
    });

    it('awards 5 points for the bonus question and reorders the ranking', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        advanceTimes(game, 3);
        submitAnswer(game, slides, bob.token, 'D');
        advanceTimes(game, 2);
        expect(game.stage).toBe('finished');
        expect(ranking(game, slides)).toEqual([
            { id: 'p2', name: 'Bob', score: 5, rank: 1 },
            { id: 'p1', name: 'Ann', score: 1, rank: 2 },
        ]);
    });

    it('gives tied players the same rank', () => {
        const carl = join(game, 'Carl');
        advanceTimes(game, 4);
        submitAnswer(game, slides, bob.token, 'C');
        submitAnswer(game, slides, carl.token, 'C');
        advance(game, slides);
        expect(ranking(game, slides).map((player) => [player.name, player.rank])).toEqual([
            ['Bob', 1],
            ['Carl', 1],
            ['Ann', 3],
        ]);
    });
});

describe('views', () => {
    it('never reveal the correct answer before the question closes', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        const views = [presenterView(game, slides), playerView(game, slides, ann.id), moderatorView(game, slides)];
        for (const view of views) {
            const json = JSON.stringify(view);
            expect(json).not.toMatch(/correct/i);
            expect(json).not.toContain('Kentucky');
            expect(json).not.toContain('example.com/kfc');
        }
    });

    it('show the presenter who has answered, but not what', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        const view = presenterView(game, slides);
        expect(view.players.map((player) => [player.name, player.answered])).toEqual([['Ann', true], ['Bob', false]]);
        expect(view.slide.answers.every((answer) => answer.picks === undefined)).toBe(true);
        expect(view.progress).toEqual({ question: 1, questions: 2 });
    });

    it('reveal the correct answer, extras and picks once the question closes', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        submitAnswer(game, slides, bob.token, 'A');
        advance(game, slides);

        const presenter = presenterView(game, slides);
        expect(presenter.slide.correct).toBe('C');
        expect(presenter.slide.extra).toBe('since the seventies');
        expect(presenter.slide.answers.map((answer) => answer.picks)).toEqual([['Bob'], [], ['Ann'], []]);
        expect(presenter.slide.answers[2].extra).toBe('Kentucky for Christmas');

        expect(playerView(game, slides, ann.id).slide).toMatchObject({ correct: 'C', myAnswer: 'C', gained: 1 });
        expect(playerView(game, slides, bob.id).slide).toMatchObject({ correct: 'C', myAnswer: 'A', gained: 0 });
        expect(playerView(game, slides, ann.id).me).toEqual({ id: 'p1', name: 'Ann', score: 1, rank: 1 });
    });

    it('give players only the title of an info slide', () => {
        advanceTimes(game, 2);
        expect(playerView(game, slides, ann.id).slide).toEqual({ kind: 'info', title: 'Rules' });
        expect(presenterView(game, slides).slide.blocks).toHaveLength(2);
    });

    it('never hand out player tokens', () => {
        const views = [presenterView(game, slides), playerView(game, slides, ann.id), moderatorView(game, slides)];
        expect(JSON.stringify(views)).not.toMatch(/"token"|t1|t2/);
    });

    describe('with image answers', () => {
        const picture = (name) => ({ url: `/media/${name}.svg`, alt: `Sign ${name}` });
        const imageQuestion = {
            kind: 'question',
            title: 'Signs',
            text: 'Which sign means stop?',
            image: null,
            points: 1,
            correct: 'B',
            extra: null,
            answers: [
                { letter: 'A', text: '', image: picture('yield'), extra: null },
                { letter: 'B', text: 'Stop', image: picture('stop'), extra: null },
                { letter: 'C', text: '', image: { url: '/media/c.svg', alt: '' }, extra: null },
                { letter: 'D', text: 'No sign', extra: null },
            ],
        };
        const imageSlides = [imageQuestion];
        const expectedImages = [picture('yield'), picture('stop'), { url: '/media/c.svg', alt: '' }, undefined];

        function answersOf(view) {
            return view.slide.answers.map((answer) => answer.image);
        }

        it('pass each answer image on to the presenter and the player in every phase', () => {
            advance(game, imageSlides, 'start');
            for (const phase of ['show', 'open', 'closed']) {
                expect(presenterView(game, imageSlides).slide.phase).toBe(phase);
                expect(answersOf(presenterView(game, imageSlides)), phase).toEqual(expectedImages);
                expect(answersOf(playerView(game, imageSlides, ann.id)), phase).toEqual(expectedImages);
                expect(presenterView(game, imageSlides).slide.answers[0].text).toBe('');
                if (phase !== 'closed') {
                    advance(game, imageSlides);
                }
            }
        });

        it('give the moderator neither the answers nor their images', () => {
            advance(game, imageSlides, 'start');
            advance(game, imageSlides, 'open');
            const json = JSON.stringify(moderatorView(game, imageSlides));
            expect(json).not.toContain('/media/');
            expect(json).not.toMatch(/correct|answers"/);
        });

        it('add no image key to the answers of a text-only question', () => {
            advanceTimes(game, 3);
            for (let step = 0; step < 3; step++) {
                const views = [presenterView(game, slides), playerView(game, slides, ann.id)];
                for (const view of views) {
                    expect(view.slide.answers.every((answer) => !('image' in answer)), view.slide.phase).toBe(true);
                }
                advance(game, slides);
            }
        });
    });

    it('give the moderator the answer count and the final ranking to players', () => {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        expect(moderatorView(game, slides)).toMatchObject({ answeredCount: 1, nextAction: 'close' });
        advanceTimes(game, 5);
        expect(playerView(game, slides, bob.id).ranking.map((player) => player.name)).toEqual(['Ann', 'Bob']);
    });
});

describe('the time limit', () => {
    const NOW = 1_000_000;
    const open = (options) => {
        advanceTimes(game, 3);
        advance(game, slides, 'open', options);
    };

    it('sets a deadline when a question opens and rejects an answer from that moment on', () => {
        open({ timeLimit: 30, now: NOW });
        expect(game.closesAt).toBe(NOW + 30_000);
        submitAnswer(game, slides, ann.token, 'C', NOW + 29_999);
        expect(errorCode(() => submitAnswer(game, slides, bob.token, 'C', NOW + 30_000))).toBe('answers-closed');
    });

    it('closes and grades an expired question once, and never an earlier or a later one', () => {
        open({ timeLimit: 30, now: NOW });
        submitAnswer(game, slides, ann.token, 'C', NOW);
        expect(closeExpired(game, slides, NOW + 29_999)).toBe(false);
        expect(game.questionPhase).toBe('open');
        expect(closeExpired(game, slides, NOW + 30_000)).toBe(true);
        expect(game).toMatchObject({ questionPhase: 'closed', closesAt: null });
        expect(ranking(game, slides)[0]).toMatchObject({ name: 'Ann', score: 1 });
        expect(errorCode(() => advance(game, slides, 'close'))).toBe('out-of-sync');
        advance(game, slides);
        expect(closeExpired(game, slides, NOW + 90_000)).toBe(false);
        expect(game.questionPhase).toBe('show');
    });

    it('drops the deadline when the moderator closes the question earlier', () => {
        open({ timeLimit: 30, now: NOW });
        advance(game, slides, 'close');
        expect(game.closesAt).toBeNull();
    });

    it('gives the deadline to the presenter only while the question is open', () => {
        advanceTimes(game, 3);
        expect(presenterView(game, slides).slide).not.toHaveProperty('closesAt');
        advance(game, slides, 'open', { timeLimit: 30, now: NOW });
        expect(presenterView(game, slides).slide.closesAt).toBe(NOW + 30_000);
        expect(presenterView(game, slides).slide).not.toHaveProperty('correct');
        advance(game, slides);
        expect(presenterView(game, slides).slide).not.toHaveProperty('closesAt');
    });

    it('is absent by default', () => {
        open();
        expect(game.closesAt).toBeNull();
        expect(closeExpired(game, slides, Number.MAX_SAFE_INTEGER)).toBe(false);
        expect(presenterView(game, slides).slide).not.toHaveProperty('closesAt');
    });
});

describe('going back to the previous question', () => {
    const FIRST = 2;
    const SECOND = 3;

    // Ann answers the first question right and Bob the second; stops with the second question closed.
    function playBoth() {
        advanceTimes(game, 4);
        submitAnswer(game, slides, ann.token, 'C');
        submitAnswer(game, slides, bob.token, 'A');
        advanceTimes(game, 3);
        submitAnswer(game, slides, ann.token, 'A');
        submitAnswer(game, slides, bob.token, 'D');
        advance(game, slides, 'close');
    }

    const scores = () => Object.fromEntries(ranking(game, slides).map(({ name, score }) => [name, score]));

    it('discards the answers and points of that question only, and opens it at once', () => {
        playBoth();
        expect(scores()).toEqual({ Ann: 1, Bob: 5 });
        reopenPrevious(game, slides);
        expect(game).toMatchObject({ stage: 'running', slideIndex: FIRST, questionPhase: 'open' });
        expect(game.answers[FIRST]).toBeUndefined();
        expect(scores()).toEqual({ Ann: 0, Bob: 5 });
        expect(presenterView(game, slides).players.some((player) => player.answered)).toBe(false);
    });

    it('grades the new answers and then returns to the question that was left', () => {
        playBoth();
        reopenPrevious(game, slides);
        submitAnswer(game, slides, bob.token, 'C');
        expect(scores()).toEqual({ Ann: 0, Bob: 5 });
        advance(game, slides, 'close');
        expect(scores()).toEqual({ Ann: 0, Bob: 6 });
        expect(moderatorView(game, slides).nextAction).toBe('return');
        expect(errorCode(() => advance(game, slides, 'next'))).toBe('out-of-sync');
        advance(game, slides, 'return');
        expect(game).toMatchObject({ slideIndex: SECOND, questionPhase: 'closed' });
        expect(scores()).toEqual({ Ann: 0, Bob: 6 });
        expect(moderatorView(game, slides).nextAction).toBe('finish');
    });

    it('shows a question again that was open, without the answers it had', () => {
        advanceTimes(game, 7);
        submitAnswer(game, slides, ann.token, 'D');
        reopenPrevious(game, slides);
        advanceTimes(game, 2);
        expect(game).toMatchObject({ slideIndex: SECOND, questionPhase: 'show', closesAt: null });
        advanceTimes(game, 2);
        expect(scores()).toEqual({ Ann: 0, Bob: 0 });
    });

    it('returns to a question that was only shown', () => {
        advanceTimes(game, 6);
        reopenPrevious(game, slides);
        advanceTimes(game, 2);
        expect(game).toMatchObject({ slideIndex: SECOND, questionPhase: 'show' });
    });

    it('reopens the last question of a finished quiz, which then finishes again', () => {
        playBoth();
        advance(game, slides, 'finish');
        reopenPrevious(game, slides);
        expect(game).toMatchObject({ stage: 'running', slideIndex: SECOND, questionPhase: 'open' });
        expect(scores()).toEqual({ Ann: 1, Bob: 0 });
        expect(playerView(game, slides, ann.id).ranking).toBeUndefined();
        submitAnswer(game, slides, ann.token, 'D');
        advance(game, slides, 'close');
        advance(game, slides, 'return');
        expect(game.stage).toBe('finished');
        expect(scores()).toEqual({ Ann: 6, Bob: 0 });
        expect(moderatorView(game, slides).nextAction).toBeNull();
    });

    it('reaches the last question before an info slide', () => {
        const withInfo = [...slides.slice(0, SECOND), slides[1], slides[SECOND]];
        for (let i = 0; i < 6; i++) {
            advance(game, withInfo);
        }
        expect(game).toMatchObject({ slideIndex: 3, questionPhase: null });
        reopenPrevious(game, withInfo);
        expect(game.slideIndex).toBe(FIRST);
        advance(game, withInfo);
        advance(game, withInfo);
        expect(game).toMatchObject({ slideIndex: 3, questionPhase: null });
    });

    it('is refused without a previous question and while a question is reopened', () => {
        const refused = () => errorCode(() => reopenPrevious(game, slides));
        const previous = () => moderatorView(game, slides).previousQuestion;
        expect(refused()).toBe('no-previous-question');
        for (let i = 0; i < 5; i++) {
            advance(game, slides);
            expect([refused(), previous()]).toEqual(['no-previous-question', null]);
        }
        advance(game, slides);
        expect(previous()).toEqual({ number: 1, title: slides[FIRST].title });
        reopenPrevious(game, slides);
        expect([refused(), previous()]).toEqual(['already-reopened', null]);
        advance(game, slides);
        expect([refused(), previous()]).toEqual(['already-reopened', null]);
        advance(game, slides);
        expect(previous()).toEqual({ number: 1, title: slides[FIRST].title });
    });

    it('is refused when the moderator saw another previous question, and changes nothing', () => {
        playBoth();
        advance(game, slides, 'finish');
        const before = structuredClone(game);
        expect(errorCode(() => reopenPrevious(game, slides, 1))).toBe('out-of-sync');
        expect(game).toEqual(before);
        reopenPrevious(game, slides, 2);
        expect(game.slideIndex).toBe(SECOND);
    });

    it('reveals no answer in any view while the question is open again', () => {
        playBoth();
        reopenPrevious(game, slides);
        submitAnswer(game, slides, bob.token, 'C');
        const views = [presenterView(game, slides), playerView(game, slides, ann.id), moderatorView(game, slides)];
        expect(JSON.stringify(views)).not.toMatch(/"(correct|extra|picks|gained)"/);
        expect(views[1].slide.myAnswer).toBeNull();
    });

    it('gives the question a full new countdown', () => {
        playBoth();
        reopenPrevious(game, slides, null, { timeLimit: 30, now: 1_000_000 });
        expect(game.closesAt).toBe(1_030_000);
        expect(closeExpired(game, slides, 1_030_000)).toBe(true);
        expect(moderatorView(game, slides).nextAction).toBe('return');
    });
});
