# Web UI Specification
Screens, main elements, and key flows of the quiz, from the point of view of the people in the room.
It implements [requirements.md](../requirements.md), citing requirement identifiers such as `FUN-4`.
The [architecture-spec.md](architecture-spec.md) explains the parts behind the screens.

---

## Design Principles
- One room, one big screen: everybody reads the question on the big screen and answers on a phone.
- The server decides: a page draws the view it receives and holds no game logic.
- One obvious step: the moderator page always offers exactly one large button for the next step.
- No spoilers: no page shows a correct answer before the moderator closes the question (`TEC-2`).
- Forgiving: a player can change an answer while the question is open (`FUN-5`), and pages reconnect by themselves.
- One language per game: all three screens use English, Dutch, French, or Italian (`FUN-10`).
- The examples below quote the Dutch texts; quiz content keeps the language of its quiz file.

---

## Roles and Pages
- Presenter at `/presenter`: the big screen, a 16:9 display that nobody touches during the quiz.
- Moderator at `/moderator`: a phone page for the person who drives the quiz.
- Player at `/`: a phone page for each participant.
- The moderator can also play, by opening the player page in a second browser tab (`FUN-8`).
- Each page is a single screen without navigation; its content follows the stage of the game.

---

## Game Flow
```text
lobby ----------------> running ----------------------------> finished
registration open       per slide:                            final ranking
                        info slide ----------------> next
                        question: show -> open -> closed -> next
```
- Before the lobby, a server that started without a quiz waits until the moderator chooses one (`FUN-1`).
- Lobby: players register; the moderator starts the quiz, which closes registration (`FUN-3`).
- Info slide: a title, rules, or section slide, shown in full on the big screen only (`FUN-7`).
- Question, shown: everybody reads the question; answering is not possible yet.
- Question, open: players pick and can change an answer.
- Question, closed: the correct answer appears, and the ranking updates (`FUN-6`).
- Finished: the big screen names the winner, and every player sees the final ranking.

---

## Visual Style
- Every game has one theme: `plain`, `christmas`, `autumn`, `spring`, `valentine`, or `underwater` (`FUN-15`).
- The theme comes from the quiz or from `--theme`, and the moderator can pick another one at any moment.
- A theme sets the background, the accent color for titles, codes, and scores, and the ornament beside the presenter title.
- Background: a dark gradient with a glow, in the colors of the theme; `plain` is a navy night sky.
- Effect: every theme but `plain` has sparse particles that drift behind the content of the presenter and player pages.
  - `christmas` has falling snow, `autumn` falling leaves, and `spring` falling blossom.
  - `valentine` has rising hearts, and `underwater` rising bubbles.
- The effect stops for users who ask for reduced motion, and it is not printed.
- Text: light on dark, in the system sans-serif font; every text color has a contrast of at least 4.5 on its background.
- Panels: translucent cards with a thin light border.
- Answers: each letter has a fixed color: `A` blue, `B` green, `C` orange, `D` red, `E` purple, `F` cyan.
- Results: green marks a correct answer and red a wrong one.
- Pictures: a thin white frame keeps each question or answer picture apart from the background.
- A theme never changes the colors of the answers, the results, or the buttons.
- The pages use their own stylesheets, [theme.css](../../src/web/assets/theme.css) and [app.css](../../src/web/assets/app.css), not a shared design system.

---

## Shared Components

### Answer Grid
- Two to six boxes, each with a round colored letter badge and the answer text.
- An answer image fills the box above the answer text, keeping its aspect ratio.
  - The image alt text names the answer; an empty alt text leaves the letter badge as its name.
  - On the presenter, the image leaves a line for the text when the answer has text.
  - After closing, the images of the incorrect answers fade to gray.
- A phone shows the boxes in one column, at any count.
- The presenter shows up to four boxes in two columns.
- A question picture fills its column on the presenter up to a fixed height, and keeps its aspect ratio.
- Without a picture, the presenter shows five or six boxes in three columns.
- Next to a picture, the presenter shows five or six boxes in two columns of lower rows.
- On the presenter, a box grows for a long answer instead of cutting it off.
- Long words in questions and answers break, with a hyphen where the browser can hyphenate the language.
- If the question still does not fit the screen, the presenter zooms it out, down to 60%.
- On the player page, the boxes are buttons, disabled unless the question is open.
- The player's own pick gets a highlighted border.
- After closing, the correct box and its badge turn green, whatever the letter, and the other boxes turn gray.
- After closing, the presenter also shows a remark per answer and the names of the players who picked it.

### Ranking List
- One row per player with the rank, the name, and the score; tied players share a rank.
- A badge next to the name shows the player's status for the current question:
  - `●`: the player has answered the open question.
  - `✓` or `✗`: the player was right or wrong, on the presenter after closing.
- The player page highlights the player's own row.

### Offline Banner
- Every page shows "Verbinding verbroken. Even geduld…" while its connection to the server is lost.
- The banner disappears when the page reconnects, and the page then shows the current state.

### Forms and Messages
- The join form and the PIN form show errors below the fields, in the language of the game.
- A rejected action shows a short message, such as "Die naam is al gekozen. Kies een andere naam."

---

## Presenter Screen
```text
+------------------------------------------------+----------------+
|                                                |     Stand      |
|               VRAAG 1 - DARTS                  | 1. Anna    v 1 |
|                                                | 1. Lisa    v 1 |
|        Question text, large and centered       | 3. Tom     x 0 |
|                                                | 3. Noor    x 0 |
|   (A) answer             (B) answer            |                |
|   (C) answer             (D) answer            |                |
|                                                |                |
|               phase note                       | Vraag 1 van 25 |
+------------------------------------------------+----------------+
                    stage                             sidebar
```
- The stage on the left shows the current slide; the sidebar on the right always shows the players (`FUN-6`).
- The sidebar is titled "Deelnemers" in the lobby and "Stand", with scores, after the start.
- The sidebar ends with the progress, such as "Vraag 1 van 25".

### Presenter Stages
- Choosing: "De quizmaster kiest een quiz…", without a sidebar.
- Lobby (`FUN-2`):
  - The quiz title.
  - A QR code that opens the player page with the join code filled in.
  - The address to type and the four-letter join code in large gold letters.
  - A note with the number of registered players.
- Info slide: the slide title with its paragraphs and bullet lists.
- Question:
  - The question title, with the points when the question is worth more than one.
  - The question text, an optional picture, and the answer grid.
  - With a time limit, a clock such as `0:24` at the right of the title while the question is open (`FUN-12`).
    - It counts down in the browser and gets the time left from the server, so a wrong or reloaded browser stays right.
    - In the last 5 seconds it grows, fills with red, and pulses; reduced motion stops the pulse.
  - A phase note: "Lees de vraag. Antwoorden kan zo meteen.", then the answered count, then the closing remark.
- Finished: "Eindstand" with the winner or the tied winners and their points.

---

## Player Page
```text
+----------------------------+
| Anna              1 punt   |  top bar: name and score
+----------------------------+
| VRAAG 1 - DARTS            |
| Question text              |
|                            |
| (A) answer                 |
| (B) answer                 |
| (C) answer   <- selected   |
| (D) answer                 |
|                            |
| Je koos C. Wijzigen kan    |  status line
| nog.                       |
+----------------------------+
```

### Player Stages
- Join form: the fields "Code van het grote scherm" and "Je naam", and the button "Doe mee".
- The QR code fills in the code, so the player only types a name.
- Choosing: a remembered player sees "De quizmaster kiest een quiz…"; a new player gets that reason when joining.
- Lobby: a welcome with the player's name and the names of everybody who registered.
- Info slide: the slide title and "Kijk naar het grote scherm."
- Question, shown: the question and disabled answers, with "Lees de vraag. Antwoorden kan zo meteen."
- Question, open: enabled answers; the status line reads "Kies je antwoord." or names the pick.
- Question, closed: the correct answer, and "Juist!" with the points, "Helaas." with the right letter, or "Geen antwoord gegeven."
- Finished: the player's place and points, and the full ranking.

### Player Behavior
- A tap on an answer highlights it at once, before the server confirms.
- The page remembers the player on the phone, so a reload or a sleeping phone rejoins as the same player (`TEC-4`).
- A player whom the server no longer knows returns to the join form.

---

## Moderator Page
```text
+----------------------------+
|        Quizmaster          |
| Code NBCF   192.168.x.x    |  join card
+----------------------------+
| Vraag 1 van 25             |
| Vraag 1 - Darts            |  status card
| Open voor antwoorden ·     |
| 3 van 4 geantwoord         |
+----------------------------+
| [     Sluit de vraag     ] |  action button
| [ Terug naar "Vraag 1" ]   |  back button
+----------------------------+
| Stand                      |
| 1. Anna            *  0    |  player list
| 1. Tom             *  0    |
+----------------------------+
| [ Nieuw spel ]             |  reset button
+----------------------------+
```

### Moderator Elements
- PIN form: the field "Pincode uit het servervenster" and the button "Verder"; the page remembers the PIN.
- Choosing: the list of quizzes and the upload field of the quiz choice, with nothing selected, and the theme picker.
  - "Speel deze quiz" starts the selected quiz at one tap, because no running game can be lost.
- Join card: the join code and the address, to read aloud to players.
- Status card: the progress, the slide title, and the phase with the answered count.
- Action button: one large button whose label is the next step (`FUN-4`):
  - "Start de quiz": starts the quiz; disabled while nobody has registered.
  - "Open voor antwoorden": opens the shown question.
  - "Sluit de vraag": closes the question and reveals the answer.
  - "Volgende": moves to the next slide.
  - "Terug naar het spel": leaves a reopened question that is closed, back to where the game was.
  - "Toon de eindstand": ends the quiz after the last slide.
- Back button: "Terug naar" with the title of the previous question (`FUN-14`):
  - It asks for a second tap within 4 seconds, because the answers and points of that question are lost.
  - It is absent until a slide after the first question, and while a reopened question is on the screen.
- Player list: in the lobby, each name has a "Verwijder" button; afterwards it is the ranking (`FUN-9`).
- Theme picker: the card "Thema" with one button per theme, two in a row (`FUN-15`):
  - The buttons are "Eenvoudig", "Kerst", "Herfst", "Lente", "Valentijn", and "Onder water".
  - A thick accent border and bold text mark the current theme, and `aria-pressed` tells a screen reader.
  - One tap changes the theme of all screens at once; the game goes on untouched.
  - The pick holds until the moderator chooses another quiz or the server restarts.
- Reset button: "Nieuw spel" opens the quiz choice (`FUN-13`):
  - A list of the valid quizzes by title and name, with the current quiz selected.
  - A file field that uploads one `.md` file of at most 1 MB, adds it to the list, and selects it.
  - A message after an upload: the title of the added quiz, or the reason of the refusal.
  - "Start een nieuw spel" asks for a second tap within 4 seconds, then starts the selected quiz.
  - "Annuleer" closes the choice; the running game goes on until the second tap.

### Moderator Behavior
- The page never shows the question text, the answers, or a correct answer (`FUN-8`).
- The action button is disabled while a step is in progress.
- Every page loads again when the moderator chose another quiz, so no picture of the old quiz stays.
- No page loads again when the theme changes; the colors and the effect change in place.
- A double tap cannot skip a step: the server rejects a step that the page no longer shows.
- A new game gets a new join code, and all players must register again.

---

## Key Flows

### Starting an Evening
- The operator starts the server, with or without the name of a quiz (`FUN-1`), and opens the presenter page on the big screen.
- The moderator opens the moderator page on a phone and enters the PIN from the server window.
- Without a quiz name, the moderator chooses the quiz; the join code then appears on the big screen.
- Players scan the QR code, enter a name, and appear on the big screen.
- The moderator presses "Start de quiz"; the first slide appears on every screen.

### Playing One Question
- The moderator presses "Volgende"; everybody reads the question on the big screen.
- The moderator presses "Open voor antwoorden"; the answer buttons on the phones become active.
- The big screen and the moderator page count the answers that came in.
- With a time limit, the big screen counts down, and the question closes by itself when the time is up.
- The moderator presses "Sluit de vraag", or the time runs out; every screen shows the correct answer and the new scores.

### Reopening the Previous Question
- The moderator taps "Terug naar" twice; the question opens at once on every screen, without its old answers.
- The ranking drops the points of that question and keeps all others.
- After closing it, the moderator presses "Terug naar het spel" and goes on where the game was.

### Recovering From Trouble
- A phone that slept reconnects when its page is visible again and shows the current question.
- A restarted server resumes the saved game; the pages reconnect without anybody registering again.
- After the moderator chose another quiz, this needs a restart with that quiz; the server log names it.
- After a restart without a quiz name, the moderator chooses the same quiz, which resumes its unfinished game.
- A player who joined with a wrong name can be removed before the start and can register again.

---

## Responsive Behavior
- The player and moderator pages use one column of at most 34rem and work from 360 px wide (`TEC-5`).
- The presenter screen fills the window, with a fixed sidebar of 19rem, and targets 16:9 displays.
- The presenter screen has no phone layout.

---

## Accessibility
- The pages declare the language of the game.
- Answer buttons report their pressed state, and error messages are announced as alerts.
- The answer colors always come with a letter, and results with a symbol or text, so color is never the only signal.
- The pages have no light theme and no keyboard shortcuts; every theme is dark.
