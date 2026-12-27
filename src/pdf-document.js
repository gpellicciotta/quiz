// The printable HTML of a quiz: the questions with one landscape A4 page each, or a condensed list of the answers.

import { readFileSync } from 'node:fs';
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages.js';
import { createTranslator } from './web/assets/i18n.js';

/** The two documents of a quiz: "questions" for the players, and "answers" for the moderator. */
export const DOCUMENT_KINDS = ['questions', 'answers'];

const STYLE = readFileSync(new URL('./pdf-document.css', import.meta.url), 'utf8');
const messages = {};
for (const language of LANGUAGES) {
    messages[language] = (await import(`./web/assets/lang-${language}.js`)).default;
}

// Runs in the browser before it prints: zooms a question out until it fits on its page.
const FIT_SCRIPT = `
window.addEventListener('load', () => {
    for (const body of document.querySelectorAll('.page-body')) {
        const content = body.firstElementChild;
        for (let zoom = 1; content.getBoundingClientRect().height > body.clientHeight && zoom > 0.1; zoom -= 0.02) {
            content.style.zoom = String(zoom);
        }
    }
});`;

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

// The parts of a question that a player may see; the questions pages get nothing else.
function withoutAnswers(slide) {
    return {
        title: slide.title,
        text: slide.text,
        image: slide.image,
        points: slide.points,
        answers: slide.answers.map(({ letter, text, image }) => ({ letter, text, image })),
    };
}

function renderImage(image, className, images) {
    return image ? `<img class="${className}" src="${escapeHtml(images.get(image.url))}" alt="${escapeHtml(image.alt)}">` : '';
}

function renderTitle(slide, plural) {
    return escapeHtml(slide.title + (slide.points > 1 ? ` · ${plural('points', slide.points)}` : ''));
}

function renderOption({ letter, text, image }, images) {
    return `<li class="answer" data-letter="${letter}"><span class="letter">${letter}</span>`
        + `<div class="answer-body">${renderImage(image, 'answer-image', images)}${text ? `<p>${escapeHtml(text)}</p>` : ''}</div></li>`;
}

function renderQuestionPage(slide, position, { heading, images, plural }) {
    return `<section class="page">
<header><span>${escapeHtml(heading)}</span><span>${position}</span></header>
<div class="page-body"><div class="content">
<h1>${renderTitle(slide, plural)}</h1>
<p class="question">${escapeHtml(slide.text)}</p>
<div class="columns">${renderImage(slide.image, 'question-image', images)}
<ol class="answers">${slide.answers.map((answer) => renderOption(answer, images)).join('\n')}</ol></div>
</div></div>
</section>`;
}

// One row per question: its title, the correct answer, and the explanations of the question and that answer.
function renderAnswerRow(slide, { images, plural }) {
    const { letter, text, image, extra } = slide.answers.find((answer) => answer.letter === slide.correct);
    const explanation = [extra, slide.extra].filter(Boolean).join(' · ');
    return `<tr><th>${renderTitle(slide, plural)}</th><td class="correct-letter">${letter}</td>`
        + `<td>${renderImage(image, 'correct-image', images)}<strong>${escapeHtml(text)}</strong>`
        + `${explanation ? ` <span class="explanation">– ${escapeHtml(explanation)}</span>` : ''}</td></tr>`;
}

/**
 * Renders one of the two documents of a quiz as a self-contained HTML page.
 * @param {object} options
 * @param {{ title: string, slides: object[] }} options.quiz
 * @param {'questions' | 'answers'} options.kind
 * @param {string} options.language language of the few texts around the questions
 * @param {Map<string, string>} options.images data URL per image address, from loadImages
 */
export function renderDocument({ quiz, kind, language, images }) {
    const { t, plural } = createTranslator(language, messages[language], messages[DEFAULT_LANGUAGE]);
    const questions = quiz.slides.filter((slide) => slide.kind === 'question');
    const context = { heading: quiz.title, images, plural };
    let title = quiz.title;
    let body;
    if (kind === 'answers') {
        title = `${quiz.title} - ${t('pdf.answers')}`;
        body = `<main class="answer-list"><h1>${escapeHtml(title)}</h1>
<table>${questions.map((slide) => renderAnswerRow(slide, context)).join('\n')}</table></main>`;
    }
    else {
        body = questions.map(withoutAnswers)
            .map((slide, index) => renderQuestionPage(slide, `${index + 1} / ${questions.length}`, context))
            .join('\n');
    }
    return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
${STYLE}</style>
</head>
<body>
${body}
<script>${FIT_SCRIPT}
</script>
</body>
</html>
`;
}
