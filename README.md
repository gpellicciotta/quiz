# Kerstquiz 2026 — Slides & Tools

This repository contains the quiz slides used for the 2026 Kerstquiz.
The tooling was taken over from the 2025 Nieuwjaarsquiz.

## Contents

- [quiz-questions.md](quiz-questions.md): the full set of questions and answers
- [quiz-slides.md](quiz-slides.md): the intermediate slide source, generated from the questions
- [slides/quiz.html](slides/quiz.html): the full quiz slide deck, created via [generate-quiz-slides.ps1](generate-quiz-slides.ps1)
- [src/](src/): the live quiz server, with a presenter screen, a moderator page and player pages
- [tests/](tests/): the automated tests of the live quiz server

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

### How to play the live quiz
One moderator and a few players play on their phones, on the same wifi network.
One computer runs the server and shows the presenter screen on a big screen.
This requires [Node.js](https://nodejs.org/) 22 or later.

1. Install the dependencies once with `npm install`.
2. Start the server on the computer with `npm start`.
3. Allow Node.js through the Windows firewall for private networks when Windows asks.
4. Open the presenter screen address that the server prints, on the big screen.
5. Open the moderator page address on a phone and enter the PIN that the server prints.
6. Let the players scan the QR code on the big screen and enter their name.
7. Press "Start de quiz" on the moderator page; registration closes at that moment.
8. For each question, the moderator shows it, opens it for answers and closes it.

Players can change their answer until the moderator closes the question.
A closed question shows the correct answer and updates the ranking on the big screen.
Every correct answer scores 1 point; a question with "bonus" in its heading scores 5 points.
The moderator page never shows a correct answer, so the moderator can play in a second browser tab.

The server saves the game to `quiz-state.json` after every change, so a restart continues the game.
Start a new game with `npm start -- --new-game`, or with "Nieuw spel" on the moderator page.
Run `node src/cli.js help --verbose` for all options, such as `--port` and `--address`.
Stop the server by typing `q` and pressing Enter.

### How to play the quiz from the slide deck
The slide deck works without a server and without phones.
Open [slides/quiz.html](slides/quiz.html) in a web browser and present it to the participants.
Use the navigation controls to move through the slides.
Double-click a question slide to reveal the correct answer, and double-click again to hide it.

Snow falls behind the slides, driven by [quiz-snow.js](quiz-snow.js).
The snow stays hidden when the operating system has animations turned off.

### How to test the live quiz server
- `npm test` runs the fast unit and integration tests.
- `npm run test:slow` runs the command-line tests, which start a real server.
- `npm run lint` checks the code style.

## How to keep track of points
The live quiz keeps the score itself.
With the slide deck, you can use https://www.pellicciotta.com/scoreboard/

## How to celebrate the winner(s)
For that, you can use https://www.pellicciotta.com/cards/celebration.html?m={{MESSAGE}}
