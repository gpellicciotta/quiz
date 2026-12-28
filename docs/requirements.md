# Requirements
Scope and requirements of the quiz project.

---

## Scope
- The project lets one moderator and a few players play a multiple-choice quiz in one home.
- One computer runs the server and shows the presenter screen on a big screen.
- The moderator and the players use the browser of their phone, on the same wifi network.
- The project leaves out accounts, internet hosting, and playing across several networks.

---

## Functional Requirements
- `FUN-1`: The operator names the quiz to play when starting the server, or leaves the choice to the moderator.
- `FUN-2`: The presenter screen shows a join code, a QR code, and the registered players.
- `FUN-3`: A player registers with the join code and a name; registration closes when the quiz starts.
- `FUN-4`: The moderator steps each question through three phases: shown, open for answers, and closed.
- `FUN-5`: A player can change an answer until the moderator closes the question.
- `FUN-6`: The server grades each closed question and keeps a ranking that the presenter screen always shows.
- `FUN-7`: The presenter screen also shows the title, rules, and section slides of a quiz.
- `FUN-8`: The moderator can play along, so the moderator page never shows a correct answer.
- `FUN-9`: The moderator can remove a player before the start and can start a new game.
- `FUN-10`: The three screens use one language per game: English, Dutch, French, or Italian, with English as the default.
- `FUN-11`: The operator can export a quiz as a PDF with one question per page and a PDF with a condensed answer list.
- `FUN-12`: With a time limit, the presenter screen counts down and the server closes the question when the time is up.
- `FUN-13`: The moderator chooses the quiz when starting a new game, and can upload a new quiz file for it.
- `FUN-14`: The moderator can reopen the previous question, which discards its answers and points and no others.
- `FUN-15`: The three screens use one visual theme per game, out of six, with a plain theme as the default.
  - The moderator can pick another theme at any moment, without disturbing the game.

---

## Technical Requirements
- `TEC-1`: The server runs on Node.js without a build step and needs no internet connection for quizzes without remote images.
- `TEC-2`: No screen receives a correct answer before the moderator closes the question.
- `TEC-3`: The server saves the game after every change and resumes it after a restart.
- `TEC-4`: A phone that sleeps or reloads rejoins as the same player.
- `TEC-5`: The player and moderator pages work at widths from 360 px; the presenter screen targets 16:9 displays.
- `TEC-6`: A quiz is one markdown file that people can edit by hand.
- `TEC-7`: A question has two to six answers, of which exactly one is correct.
