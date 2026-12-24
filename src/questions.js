// Parses the quiz markdown file into an ordered list of slides.

const HEADING_RE = /^#{1,6}\s+(.*?)\s*$/;
const ANSWER_RE = /^\s*([A-D])\.\s+(.+?)\s*$/;
const BULLET_RE = /^\s*[-*]\s+(.+?)\s*$/;
const IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/;
const LINK_RE = /\[([^\]]+)\]\([^)]+\)/g;
const EXTRA_RE = /\s*\(Extra:\s*(.+)\)\s*$/;
const CORRECT_RE = /\s*\(Correct(?::\s*([^)]*))?\)/;
const QUESTION_TITLE_RE = /^Vraag\b/i;
const BONUS_TITLE_RE = /bonus/i;

const ANSWER_LETTERS = ['A', 'B', 'C', 'D'];
const DEFAULT_POINTS = 1;
const BONUS_POINTS = 5;

export class QuizFormatError extends Error {
    constructor(message) {
        super(message);
        this.name = 'QuizFormatError';
    }
}

function plainText(text) {
    return text.replace(LINK_RE, '$1').trim();
}

// Splits "text (Extra: note)" into the text and the note.
function splitExtra(text) {
    const match = text.match(EXTRA_RE);
    if (!match) {
        return { text, extra: null };
    }
    return { text: text.slice(0, match.index), extra: match[1].trim() };
}

function splitSections(markdown) {
    const sections = [];
    let current = null;
    for (const line of markdown.split(/\r?\n/)) {
        const heading = line.match(HEADING_RE);
        if (heading) {
            current = { title: heading[1], lines: [] };
            sections.push(current);
        }
        else if (current) {
            current.lines.push(line);
        }
    }
    return sections;
}

function parseInfoSlide(section) {
    const blocks = [];
    let paragraph = [];
    let list = null;

    const flushParagraph = () => {
        if (paragraph.length > 0) {
            blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
            paragraph = [];
        }
    };

    for (const line of section.lines) {
        const bullet = line.match(BULLET_RE);
        if (bullet) {
            flushParagraph();
            if (!list) {
                list = { type: 'list', items: [] };
                blocks.push(list);
            }
            list.items.push(plainText(bullet[1]));
        }
        else if (line.trim() === '') {
            flushParagraph();
            list = null;
        }
        else {
            list = null;
            paragraph.push(plainText(line));
        }
    }
    flushParagraph();
    return { kind: 'info', title: section.title, blocks };
}

function parseAnswer(line, title) {
    const match = line.match(ANSWER_RE);
    const withExtra = splitExtra(match[2]);
    const correct = withExtra.text.match(CORRECT_RE);
    const text = plainText(withExtra.text.replace(CORRECT_RE, ''));
    if (text === '') {
        throw new QuizFormatError(`Question "${title}" has an empty answer ${match[1]}.`);
    }
    return {
        answer: { letter: match[1], text, extra: withExtra.extra },
        isCorrect: Boolean(correct),
        source: correct?.[1]?.trim() || null,
    };
}

function parseQuestionSlide(section) {
    const { title, lines } = section;
    const answerLines = lines.filter((line) => ANSWER_RE.test(line));
    const letters = answerLines.map((line) => line.match(ANSWER_RE)[1]);
    if (letters.join('') !== ANSWER_LETTERS.join('')) {
        throw new QuizFormatError(`Question "${title}" needs exactly four answers, A to D, in order.`);
    }

    const parsed = answerLines.map((line) => parseAnswer(line, title));
    const correct = parsed.filter((entry) => entry.isCorrect);
    if (correct.length !== 1) {
        throw new QuizFormatError(`Question "${title}" needs exactly one answer marked (Correct), found ${correct.length}.`);
    }

    let image = null;
    const textLines = [];
    for (const line of lines.slice(0, lines.indexOf(answerLines[0]))) {
        const imageMatch = line.match(IMAGE_RE);
        if (imageMatch) {
            image = { url: imageMatch[2].trim(), alt: imageMatch[1].trim() };
        }
        else if (line.trim() !== '') {
            textLines.push(line.trim());
        }
    }
    const question = splitExtra(textLines.join(' '));
    if (question.text.trim() === '') {
        throw new QuizFormatError(`Question "${title}" has no question text.`);
    }

    return {
        kind: 'question',
        title,
        text: plainText(question.text),
        extra: question.extra,
        image,
        answers: parsed.map((entry) => entry.answer),
        correct: correct[0].answer.letter,
        source: correct[0].source,
        points: BONUS_TITLE_RE.test(title) ? BONUS_POINTS : DEFAULT_POINTS,
    };
}

/**
 * Parses the quiz markdown.
 * Every heading starts a slide; a heading that begins with "Vraag" starts a question slide.
 * @param {string} markdown
 * @returns {{ title: string, slides: object[] }}
 */
export function parseQuiz(markdown) {
    const sections = splitSections(markdown);
    const slides = sections.map((section) => {
        return QUESTION_TITLE_RE.test(section.title) ? parseQuestionSlide(section) : parseInfoSlide(section);
    });
    if (!slides.some((slide) => slide.kind === 'question')) {
        throw new QuizFormatError('The quiz file contains no questions; a question heading starts with "Vraag".');
    }
    return { title: sections[0].title, slides };
}
