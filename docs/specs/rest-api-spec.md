# REST API Specification
The HTTP interface of the quiz server, as [server.js](../../src/server.js) implements it.
The [architecture-spec.md](architecture-spec.md) explains how the screens use it.

---

## Scope
- The interface serves the three quiz pages only; it is not a public or versioned API.
- It is a small action interface, not a resource-oriented REST API: it has no resource URLs, no paging, and no revisions.
- Reads happen through one event stream, and writes through four `POST` routes.

---

## Conventions
- Base URL: `http://{{host}}:{{port}}`, with port `2512` by default.
- Request bodies: one JSON object of at most 10,000 bytes, or 2,100,000 bytes for a quiz upload.
- Response bodies: `application/json; charset=utf-8`, except pages, assets, media files, the QR code, and the event stream.
- Caching: every response carries `Cache-Control: no-store`.
- Authentication: a player token or the moderator PIN, sent in the body or the query, as each route describes.
- Field names use camel case, such as `playerId` and `nextAction`.
- The interface sends no CORS headers; only pages from the same server can call it.

---

## Errors
A failed request returns a JSON object with one machine-readable code:

```json
{ "error": "wrong-code" }
```

- A refused quiz can add `detail`, an English explanation from the quiz parser, which never tells the correct answer.

- `400 Bad Request`:
  - `invalid-request`: the body is not a JSON object, is too large, or the event stream role is unknown.
  - `invalid-name`: the name is empty or longer than 20 characters.
  - `invalid-answer`: the answer is not the letter of an answer of the current question.
  - `unknown-action`: the moderator action is not known.
  - `invalid-quiz`: the chosen or uploaded quiz does not parse, or lacks an image.
  - `invalid-quiz-name`: the uploaded file name is not kebab-case with the extension `.md`.
  - `quiz-local-images`: the uploaded quiz names image files, which an upload cannot contain.
  - `unknown-theme`: the picked theme is missing or is not the name of a theme.
- `403 Forbidden`:
  - `wrong-code`: the join code does not match.
  - `wrong-pin`: the moderator PIN does not match.
  - `unknown-player`: no player has this token or this identifier.
- `404 Not Found`:
  - `not-found`: the path or the method is not served.
  - `unknown-quiz`: no quiz has the chosen name.
- `409 Conflict`:
  - `registration-closed`: the quiz has started, so nobody can join or be removed.
  - `name-taken`: another player has this name, ignoring case.
  - `game-full`: the game already has 12 players.
  - `answers-closed`: the current slide is not a question that is open for answers, or its time is up.
  - `no-players`: the moderator tried to start without players.
  - `out-of-sync`: the `expected` step or question number is not that of the game.
  - `finished`: the quiz is over and cannot advance.
  - `no-previous-question`: no question comes before the current slide.
  - `already-reopened`: a reopened question is still on the screen.
  - `no-quiz`: the server started without a quiz, and the moderator has not chosen one yet.
  - `quiz-exists`: a quiz with the uploaded name exists already; an upload never replaces one.
- `413 Content Too Large`:
  - `quiz-too-large`: the uploaded quiz is larger than 1,000,000 bytes.
- `500 Internal Server Error`:
  - `internal-error`: an unexpected failure, which the server logs.

---

## Pages and Assets

### Pages
```http
GET /
GET /presenter
GET /moderator
```
- `/` is the player page; `/?code={{code}}` fills in the join code.
- Each page carries the language of the game in its `lang` attribute, and the theme in its `data-theme` attribute.
- Response: `200 OK` with `text/html`.

### Assets
```http
GET /assets/{{name}}
```
- `{{name}}` is a lowercase file name that ends in `.js` or `.css`.
- Response: `200 OK` with the file, or `404 Not Found`.

### Media Files
```http
GET /media/{{file}}
```
- `{{file}}` names a file directly inside the media folder of the quiz; subfolders are not served.
- A name holds lowercase letters, digits, dots, dashes, and underscores, and starts with a letter or digit.
- Extensions and content types:
  - `.svg`: `image/svg+xml`.
  - `.png`: `image/png`.
  - `.jpg` and `.jpeg`: `image/jpeg`.
  - `.webp`: `image/webp`.
  - `.gif`: `image/gif`.
- Every media file carries `X-Content-Type-Options: nosniff`.
- SVG files also carry a `Content-Security-Policy` with `sandbox` that blocks scripts.
- Response: `200 OK` with the file.
- Response: `404 Not Found` with `not-found` for any other name, a missing file, or a quiz without media.

### Join QR Code
```http
GET /qr.svg
```
- Response: `200 OK` with `image/svg+xml`, encoding the player address with the current join code.
- Response: `404 Not Found` with `not-found` while no quiz is chosen.
- The presenter adds a `code` query parameter only to refresh the image after a new game.

---

## Event Stream

### Open the Stream
```http
GET /api/events?role={{role}}
```
Query parameters:
- `role`: `presenter`, `player`, or `moderator`.
- `token`: the player token, for the role `player`.
- `pin`: the moderator PIN, for the role `moderator`.

Response: `200 OK` with `text/event-stream`.
- The stream starts with `retry: 2000`, then sends the current view at once.
- Each message is one `data:` line holding the complete view as JSON.
- The server sends a new message only when that client's view changed.
- A `: ping` comment every 20 seconds keeps the connection open.
- An unknown `role` returns `400 Bad Request` with `invalid-request`.
- A wrong token or PIN does not fail the request; the view then has the stage `unknown` or `unauthorized`.

### Shared View Fields
- `role`: the role the view is for.
- `stage`: `choosing`, `lobby`, `running`, or `finished`.
  - `choosing` means that the server started without a quiz; the view then has only `role`, `stage`, `language`, and `theme`.
  - A player with any token gets that view, because the chosen quiz can resume the game of the token.
- `quiz` and `quizTitle`: the name and the title of the quiz; a page loads again when `quiz` changes.
- `language`: the interface language of the game: `en`, `nl`, `fr`, or `it`; present in every view.
- `theme`: the visual theme of the game; present in every view.
  - The themes are `plain`, `christmas`, `autumn`, `spring`, `valentine`, and `underwater`.
  - A page shows the theme of each view at once, without loading again.
- `progress`: `{ "question": 3, "questions": 25 }`, the number of questions reached and the total.
- `slide`: the current slide, or `null` outside the `running` stage.

### Question Slide Fields
- `kind`: `question`.
- `title`, `text`, and `points`: the heading, the question, and its value.
- `image`: `{ "url", "alt" }`, or `null`; `url` is `/media/{{file}}` for a local image, else the remote address.
- `phase`: `show`, `open`, or `closed`.
- `answers`: two to six objects with `letter` and `text`, lettered from `A` on.
- An answer can add `image`, `{ "url", "alt" }`, shown next to or instead of its text.
  - An answer with an image may have an empty `text`; a text-only answer has no `image` key.
  - `url` follows the same rules as the question `image`.
- `correct`: the correct letter, present only in the `closed` phase and never for the moderator.

### Presenter View
```json
{
  "role": "presenter",
  "stage": "running",
  "quizTitle": "Sport in 2026",
  "language": "nl",
  "theme": "christmas",
  "code": "NBCF",
  "joinUrl": "http://192.168.129.2:2512/?code=NBCF",
  "joinHost": "192.168.129.2:2512",
  "progress": { "question": 1, "questions": 25 },
  "players": [
    { "id": "{{player-id}}", "name": "Anna", "score": 1, "rank": 1, "answered": true }
  ],
  "slide": {
    "kind": "question",
    "title": "Vraag 1 - Darts",
    "text": "{{question}}",
    "image": null,
    "points": 1,
    "phase": "closed",
    "correct": "C",
    "extra": null,
    "answers": [
      { "letter": "C", "text": "{{answer}}", "extra": "{{remark}}", "picks": ["Anna", "Lisa"] }
    ]
  }
}
```
- `players` is ordered by score; `answered` tells whether a player answered the current question.
- An info slide has `kind` `info`, a `title`, and `blocks` of the type `paragraph` (`text`) or `list` (`items`).
- In the `closed` phase, the slide adds `correct`, `extra`, and per answer `extra` and `picks`.
- `picks` holds the names of the players who chose that answer.
- With a time limit, the view of an open question adds two fields:
  - `slide.closesAt`: when the server closes the question, in milliseconds since the epoch on the server clock.
  - `remainingMs`: the milliseconds left when the server sent the message, so the browser clock does not matter.

### Player View
```json
{
  "role": "player",
  "stage": "running",
  "quizTitle": "Sport in 2026",
  "language": "nl",
  "theme": "christmas",
  "me": { "id": "{{player-id}}", "name": "Anna", "score": 1, "rank": 1 },
  "players": ["Anna", "Tom", "Lisa", "Noor"],
  "progress": { "question": 1, "questions": 25 },
  "slide": {
    "kind": "question",
    "title": "Vraag 1 - Darts",
    "text": "{{question}}",
    "image": null,
    "points": 1,
    "phase": "closed",
    "answers": [{ "letter": "A", "text": "{{answer}}" }],
    "myAnswer": "C",
    "correct": "C",
    "gained": 1
  }
}
```
- `myAnswer` is the player's own pick, or `null`.
- `correct` and `gained`, the points earned, appear only in the `closed` phase.
- An info slide has only `kind` and `title`.
- `ranking`, the full ranking, appears only in the `finished` stage.
- An unknown token gives a view with only `role`, the stage `unknown`, `language`, and `theme`.

### Moderator View
```json
{
  "role": "moderator",
  "stage": "running",
  "quizTitle": "Sport in 2026",
  "language": "nl",
  "theme": "christmas",
  "code": "NBCF",
  "joinHost": "192.168.129.2:2512",
  "players": [
    { "id": "{{player-id}}", "name": "Anna", "score": 0, "rank": 1, "answered": true }
  ],
  "progress": { "question": 1, "questions": 25 },
  "slide": { "kind": "question", "title": "Vraag 1 - Darts", "phase": "open" },
  "answeredCount": 3,
  "nextAction": "close",
  "previousQuestion": null
}
```
- `nextAction` is `start`, `next`, `open`, `close`, `return`, `finish`, or `null` when the quiz is over.
- `previousQuestion` is the `{ "number", "title" }` of the question that `back` reopens, or `null` when `back` is not possible.
- The slide never holds the question text, the answers, or the correct letter.
- A wrong PIN gives a view with only `role`, the stage `unauthorized`, `language`, and `theme`.

---

## Actions

### Join the Game
```http
POST /api/join
Content-Type: application/json

{ "code": "NBCF", "name": "Anna" }
```
- The code is matched without regard to case; the server trims the name and collapses its spaces.
- Joining works only in the `lobby` stage.

Response: `200 OK`.
```json
{ "playerId": "{{player-id}}", "token": "{{player-token}}", "name": "Anna" }
```
Errors: `no-quiz`, `wrong-code`, `invalid-name`, `name-taken`, `game-full`, `registration-closed`.

### Submit an Answer
```http
POST /api/answer
Content-Type: application/json

{ "token": "{{player-token}}", "answer": "C" }
```
- The answer is the letter of one of the question's answers, from `A` to at most `F`, in either case.
- A later answer replaces the earlier one while the question is open.

Response: `200 OK` with `{ "ok": true }`.

Errors: `no-quiz`, `unknown-player`, `answers-closed`, `invalid-answer`.

### Moderator Action
```http
POST /api/moderator
Content-Type: application/json

{ "pin": "{{pin}}", "action": "next", "expected": "close" }
```
Body fields:
- `pin`: the moderator PIN, required for every action.
- `action`: `check`, `next`, `back`, `remove`, `quizzes`, `choose`, `reset`, or `theme`.
- `expected`: for `next`, the step the moderator saw; for `back`, the question number the moderator saw; optional.
- `playerId`: for `remove`, the player to remove.
- `quiz`: the name of the quiz to play; required for `choose`, optional for `reset`.
- `theme`: for `theme`, the name of the theme to show, in lowercase.

Actions:
- `check` only verifies the PIN and changes nothing.
- `next` moves the game one step: start, open the question, close the question, return, next slide, or finish.
- `next` with an `expected` step that is no longer the next step fails with `out-of-sync`, which stops a double tap.
  - A `close` that arrives just after the time limit closed the question fails in the same way.
- `back` reopens the previous question and discards the answers to it; no other question loses points.
  - The question goes straight to the `open` phase, with a full new time limit.
  - After it closes, the next step is `return`, which leads back to where the game was.
  - It works from any slide after the first question, and from the `finished` stage.
- `remove` removes a player and works only in the `lobby` stage.
- `quizzes` returns the valid quizzes and the current one: `{ "ok": true, "current", "quizzes": [{ "name", "title" }] }`.
  - `current` is `null` while no quiz is chosen.
- `choose` starts the first quiz of a server that started without one.
  - It resumes the saved game of that quiz, unless that game was finished or the server runs with `--new-game`.
  - It fails with `out-of-sync` when a quiz is chosen already.
- While no quiz is chosen, `next`, `back`, `remove`, and `reset` fail with `no-quiz`.
- `reset` with a `quiz` switches to that quiz; an unknown or invalid quiz leaves the running game as it is.
- `reset` discards the game and starts a new one with a new join code; all players must join again.
- `theme` changes the theme of every screen at once, and changes nothing in the game.
  - It also works while no quiz is chosen; that pick then holds for the first quiz.
  - The pick holds for new games of the same quiz; a `reset` to another quiz brings the theme of that quiz.
  - The pick is not saved, so a restart brings the theme of `--theme` or of the quiz again.

Response: `200 OK` with `{ "ok": true }`.

Errors: `wrong-pin`, `unknown-action`, `no-quiz`, `no-players`, `out-of-sync`, `finished`, `no-previous-question`, `already-reopened`, `registration-closed`, `unknown-player`, `unknown-quiz`, `invalid-quiz`, `unknown-theme`.

### Upload a Quiz
```http
POST /api/quizzes
Content-Type: application/json

{ "pin": "{{pin}}", "file": "my-quiz.md", "markdown": "{{quiz-file}}" }
```
- The server checks the quiz first, then writes it to the quizzes folder as a new file.
- The running game goes on; a `reset` with the returned `name` plays the quiz.

Response: `200 OK` with `{ "ok": true, "name": "my-quiz", "title": "{{title}}" }`.

Errors: `wrong-pin`, `invalid-quiz-name`, `invalid-quiz`, `quiz-local-images`, `quiz-exists`, `quiz-too-large`.
