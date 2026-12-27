// Game rules: registration, driving through the slides, answering and grading.
// The game object is plain data, so the server can save it as JSON.

export const MAX_PLAYERS = 12;
export const MAX_NAME_LENGTH = 20;

export class GameError extends Error {
    constructor(code) {
        super(code);
        this.name = 'GameError';
        this.code = code;
    }
}

export function createGame(code) {
    return {
        code,
        stage: 'lobby', // 'lobby' -> 'running' -> 'finished'
        players: [],
        slideIndex: -1,
        questionPhase: null, // 'show' -> 'open' -> 'closed' on question slides, null elsewhere
        closesAt: null, // when the open question closes by itself, in milliseconds since the epoch
        answers: {}, // slide index -> player id -> answer letter
    };
}

export function joinPlayer(game, { code, name }, ids) {
    if (game.stage !== 'lobby') {
        throw new GameError('registration-closed');
    }
    if (String(code ?? '').trim().toUpperCase() !== game.code) {
        throw new GameError('wrong-code');
    }
    const cleanName = String(name ?? '').replace(/\s+/g, ' ').trim();
    if (cleanName.length === 0 || cleanName.length > MAX_NAME_LENGTH) {
        throw new GameError('invalid-name');
    }
    if (game.players.some((player) => player.name.toLowerCase() === cleanName.toLowerCase())) {
        throw new GameError('name-taken');
    }
    if (game.players.length >= MAX_PLAYERS) {
        throw new GameError('game-full');
    }
    const player = { id: ids.newId(), token: ids.newToken(), name: cleanName };
    game.players.push(player);
    return player;
}

export function removePlayer(game, playerId) {
    if (game.stage !== 'lobby') {
        throw new GameError('registration-closed');
    }
    const index = game.players.findIndex((player) => player.id === playerId);
    if (index < 0) {
        throw new GameError('unknown-player');
    }
    game.players.splice(index, 1);
}

export function findPlayerByToken(game, token) {
    return game.players.find((player) => player.token === token) ?? null;
}

function currentSlide(game, slides) {
    return game.stage === 'running' ? slides[game.slideIndex] : null;
}

function isLastSlide(game, slides) {
    return game.slideIndex >= slides.length - 1;
}

// The moderator's next step: 'start', 'next', 'open', 'close', 'finish', or null when the quiz is over.
function nextAction(game, slides) {
    if (game.stage === 'lobby') {
        return 'start';
    }
    if (game.stage === 'finished') {
        return null;
    }
    if (game.questionPhase === 'show') {
        return 'open';
    }
    if (game.questionPhase === 'open') {
        return 'close';
    }
    return isLastSlide(game, slides) ? 'finish' : 'next';
}

function enterSlide(game, slides, index) {
    game.slideIndex = index;
    if (index >= slides.length) {
        game.stage = 'finished';
        game.questionPhase = null;
    }
    else {
        game.questionPhase = slides[index].kind === 'question' ? 'show' : null;
    }
}

/**
 * Moves the quiz one step forward.
 * Passing the action the moderator saw guards against a double tap skipping a step.
 * A time limit in seconds gives a question that opens now a deadline.
 */
export function advance(game, slides, expectedAction = null, { timeLimit = null, now = Date.now() } = {}) {
    const action = nextAction(game, slides);
    if (action === null) {
        throw new GameError('finished');
    }
    if (expectedAction !== null && expectedAction !== action) {
        throw new GameError('out-of-sync');
    }
    game.closesAt = null;
    switch (action) {
        case 'start':
            if (game.players.length === 0) {
                throw new GameError('no-players');
            }
            game.stage = 'running';
            enterSlide(game, slides, 0);
            break;
        case 'open':
            game.questionPhase = 'open';
            game.closesAt = timeLimit === null ? null : now + timeLimit * 1000;
            break;
        case 'close':
            game.questionPhase = 'closed';
            break;
        default:
            enterSlide(game, slides, game.slideIndex + 1);
    }
}

// A game that an older version saved has no deadline field.
function isExpired(game, now) {
    return game.questionPhase === 'open' && (game.closesAt ?? null) !== null && now >= game.closesAt;
}

/** Closes the open question when its deadline has passed, and returns whether it did. */
export function closeExpired(game, slides, now = Date.now()) {
    if (!isExpired(game, now)) {
        return false;
    }
    advance(game, slides, 'close');
    return true;
}

export function submitAnswer(game, slides, token, answer, now = Date.now()) {
    const player = findPlayerByToken(game, token);
    if (!player) {
        throw new GameError('unknown-player');
    }
    if (game.stage !== 'running' || game.questionPhase !== 'open' || isExpired(game, now)) {
        throw new GameError('answers-closed');
    }
    const letter = String(answer ?? '').trim().toUpperCase();
    // A question has two to six answers, so only the letters of the current question count.
    if (!slides[game.slideIndex].answers.some((option) => option.letter === letter)) {
        throw new GameError('invalid-answer');
    }
    game.answers[game.slideIndex] ??= {};
    game.answers[game.slideIndex][player.id] = letter;
}

function isGraded(game, index) {
    return index < game.slideIndex || (index === game.slideIndex && game.questionPhase === 'closed');
}

function pointsGained(game, slides, index, playerId) {
    const slide = slides[index];
    return game.answers[index]?.[playerId] === slide.correct ? slide.points : 0;
}

function scoreOf(game, slides, playerId) {
    let score = 0;
    slides.forEach((slide, index) => {
        if (slide.kind === 'question' && isGraded(game, index)) {
            score += pointsGained(game, slides, index, playerId);
        }
    });
    return score;
}

/** Players ordered by score; tied players share a rank and keep their registration order. */
export function ranking(game, slides) {
    const scored = game.players.map((player) => ({
        id: player.id,
        name: player.name,
        score: scoreOf(game, slides, player.id),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.map((player) => ({
        ...player,
        rank: 1 + scored.filter((other) => other.score > player.score).length,
    }));
}

function progress(game, slides) {
    const reached = slides.slice(0, game.slideIndex + 1);
    return {
        question: reached.filter((slide) => slide.kind === 'question').length,
        questions: slides.filter((slide) => slide.kind === 'question').length,
    };
}

function currentAnswers(game) {
    return game.answers[game.slideIndex] ?? {};
}

// The parts of a question every screen may see while the answer is still secret.
function openQuestion(game, slide) {
    return {
        kind: 'question',
        title: slide.title,
        text: slide.text,
        image: slide.image,
        points: slide.points,
        phase: game.questionPhase,
        answers: slide.answers.map(openAnswer),
    };
}

// An answer may show an image next to or instead of its text; text-only answers get no image key.
function openAnswer({ letter, text, image }) {
    return image ? { letter, text, image } : { letter, text };
}

function presenterSlide(game, slide) {
    if (slide.kind === 'info') {
        return slide;
    }
    const view = openQuestion(game, slide);
    if (game.questionPhase === 'open' && game.closesAt) {
        view.closesAt = game.closesAt;
    }
    if (game.questionPhase === 'closed') {
        const answers = currentAnswers(game);
        view.correct = slide.correct;
        view.extra = slide.extra;
        view.answers = slide.answers.map((answer) => ({
            ...answer,
            picks: game.players.filter((player) => answers[player.id] === answer.letter).map((player) => player.name),
        }));
    }
    return view;
}

function playersWithStatus(game, slides) {
    const answers = currentAnswers(game);
    const answering = game.stage === 'running' && game.questionPhase !== null;
    return ranking(game, slides).map((player) => ({
        ...player,
        answered: answering && player.id in answers,
    }));
}

export function presenterView(game, slides) {
    const slide = currentSlide(game, slides);
    return {
        role: 'presenter',
        stage: game.stage,
        code: game.code,
        players: playersWithStatus(game, slides),
        progress: progress(game, slides),
        slide: slide ? presenterSlide(game, slide) : null,
    };
}

function playerSlide(game, slides, slide, playerId) {
    if (slide.kind === 'info') {
        return { kind: 'info', title: slide.title };
    }
    const view = openQuestion(game, slide);
    view.myAnswer = currentAnswers(game)[playerId] ?? null;
    if (game.questionPhase === 'closed') {
        view.correct = slide.correct;
        view.gained = pointsGained(game, slides, game.slideIndex, playerId);
    }
    return view;
}

export function playerView(game, slides, playerId) {
    const slide = currentSlide(game, slides);
    const standings = ranking(game, slides);
    const view = {
        role: 'player',
        stage: game.stage,
        me: standings.find((player) => player.id === playerId),
        players: game.players.map((player) => player.name),
        progress: progress(game, slides),
        slide: slide ? playerSlide(game, slides, slide, playerId) : null,
    };
    if (game.stage === 'finished') {
        view.ranking = standings;
    }
    return view;
}

/** The moderator may also play, so this view never contains a correct answer. */
export function moderatorView(game, slides) {
    const slide = currentSlide(game, slides);
    const players = playersWithStatus(game, slides);
    return {
        role: 'moderator',
        stage: game.stage,
        code: game.code,
        players,
        progress: progress(game, slides),
        slide: slide ? { kind: slide.kind, title: slide.title, phase: game.questionPhase } : null,
        answeredCount: players.filter((player) => player.answered).length,
        nextAction: nextAction(game, slides),
    };
}
