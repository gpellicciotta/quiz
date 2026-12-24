# Kerstquiz 2026 — Slides & Tools

This repository contains the quiz slides used for the 2026 Kerstquiz.
The tooling was taken over from the 2025 Nieuwjaarsquiz.

## Contents

- [quiz-questions.md](quiz-questions.md): the full set of questions and answers
- [quiz-slides.md](quiz-slides.md): the intermediate slide source, generated from the questions
- [slides/quiz.html](slides/quiz.html): the full quiz slide deck, created via [generate-quiz-slides.ps1](generate-quiz-slides.ps1)

The quiz has 2 parts of 12 questions each, plus a bonus question:

1. Christmas traditions in 12 different countries
2. The year 2026, with 1 question per month

## How to

### How to update/change the questions
Go to [quiz-questions.md](quiz-questions.md) and edit the questions and answers as needed. Follow the existing format:

- Start each question with a heading that begins with `Vraag`.
- List exactly 4 answers on consecutive lines, prefixed `A.` to `D.`.
- Mark the right answer with `(Correct)` or `(Correct: {{source-url}})`.
- Add `(Extra: {{text}})` to show extra information as a tooltip.

Then run the [generate-quiz-slides.ps1](generate-quiz-slides.ps1) script to regenerate [quiz-slides.md](quiz-slides.md) and [slides/quiz.html](slides/quiz.html).
This requires [pandoc](https://pandoc.org/).

### How to play the quiz
Open [slides/quiz.html](slides/quiz.html) in a web browser and present it to the participants.
Use the navigation controls to move through the slides.
Double-click a question slide to reveal the correct answer, and double-click again to hide it.

Snow falls behind the slides, driven by [quiz-snow.js](quiz-snow.js).
The snow stays hidden when the operating system has animations turned off.

## How to keep track of points
For that, you can use https://www.pellicciotta.com/scoreboard/

## How to celebrate the winner(s)
For that, you can use https://www.pellicciotta.com/cards/celebration.html?m={{MESSAGE}}
