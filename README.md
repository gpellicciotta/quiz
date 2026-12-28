# Quiz
Quiz is a live quiz server for one moderator and a few players on a home network.

---

## Status
The server plays any quiz from [quizzes/](quizzes/):
- [kerstquiz-2026.md](quizzes/kerstquiz-2026.md): the 2026 Kerstquiz, with Christmas traditions and the year 2026.
- [sport-2026.md](quizzes/sport-2026.md): Sport in 2026, with the sports achievements of the year.
- [verkeersregels.md](quizzes/verkeersregels.md): 20 questions about the Belgian traffic rules.
- [landen-vlaggen.md](quizzes/landen-vlaggen.md): 20 questions about the flags of countries.
- [landen-hoofdsteden.md](quizzes/landen-hoofdsteden.md): 20 questions about capitals.
- [landen-kaarten.md](quizzes/landen-kaarten.md): 20 questions about countries on the map.
- [landen-mix.md](quizzes/landen-mix.md): 20 questions that mix flags, capitals, and maps.

---

## Screens
The presenter screen shows each question, reveals the answer, and always shows the ranking:

![The presenter screen with a closed question, the picks per answer, and the ranking](docs/img/presenter.jpg)

Players answer on their phone, and the moderator drives the quiz from a second phone page:

![The player page with a selected answer](docs/img/player.png) ![The moderator page with an open question](docs/img/moderator.png)

The screens come in English, Dutch, French, and Italian; the screenshots show the Dutch screens.
They also come in six themes; the screenshots show the `christmas` theme.
All quizzes are written in Dutch.

---

## Installing
Install the dependencies, then link the `quiz` command once:

```bash
npm install
npm link
```

- `npm link` makes `quiz` available in every terminal; `npm unlink -g quiz` removes it again.
- Without the link, replace `quiz` with `node src/cli.js` in the commands below.

---

## Playing
One computer runs the server and shows the presenter screen on a big screen.
The moderator and the players use their phones on the same wifi network.

```bash
quiz list
quiz serve sport-2026
```

Run `quiz serve` without a name to let the moderator choose the first quiz on the moderator page.

1. Open the presenter address that the server prints, on the big screen.
2. Open the moderator address on a phone and enter the PIN that the server prints.
3. Let the players scan the QR code on the big screen and enter their name.
4. Press the start button on the moderator page; registration closes at that moment.
5. For each question, show it, open it for answers, and close it.

- Players can change their answer until the moderator closes the question.
- With `--time-limit 30`, the big screen counts down 30 seconds, and the question then closes by itself.
- A closed question shows the correct answer and updates the ranking on the big screen.
- The moderator can go back to the previous question and open it again; its answers and points are then discarded.
- The moderator page never shows a correct answer, so the moderator can play in a second browser tab.
- The screens use the language the quiz names, or English; `--language fr` picks another one.
- The screens use the theme the quiz names, or the plain one; `--theme autumn` picks another one.
- The themes are `plain`, `christmas`, `autumn`, `spring`, `valentine`, and `underwater`.
- The moderator page has a theme picker that changes the look of all screens at once, also during a game.
- "New game" on the moderator page lets the moderator choose another quiz or upload a new `.md` file.
- The server saves each game, and a restart resumes it; pass `--new-game` to start again.
- After choosing another quiz, restart the server with that quiz's name to resume its game.
- After a restart without a name, choose the same quiz again to resume its unfinished game.
- Type `q` and press Enter to stop the server.
- Windows asks once to allow Node.js through the firewall; allow it for private networks.

---

## Printing a Quiz
Write a quiz as two PDF files, one with the questions and one with the answers:

```bash
quiz export sport-2026
```

- `sport-2026-questions.pdf` is for the players: one question per landscape A4 page, without the correct answers.
- `sport-2026-answers.pdf` is for the moderator: a compact list with the correct answer and its explanation per question.
- The files go to `work/pdf/`; `--output {{folder}}` picks another folder.
- The command prints with the installed Chrome or Edge; `--browser {{path}}` names another Chromium-based browser.

---

## Writing a Quiz
Add a markdown file to [quizzes/](quizzes/), following the [quiz format](docs/specs/quiz-format.md).
Each question has two to six answers, `A.` to `F.`, and exactly one is marked `(Correct)`.
Check it with `quiz list`, which reports every quiz that does not parse.

Question banks in `data/` follow the [question bank format](docs/specs/question-bank-format.md).
A bank holds written questions, or items with templates that turn facts into questions, or both.
List them with `quiz banks list`, and check them with `quiz banks check`, which prints every problem.

The `belgian-traffic-rules` bank holds 353 questions on the Belgian traffic rules, in Dutch with four translations.
It comes from [verkeersregels-quiz](https://github.com/gpellicciotta/verkeersregels-quiz), with 197 traffic signs and 55 photos.
Its [SOURCES.md](data/belgian-traffic-rules/SOURCES.md) states the origin and license of every file.
The `countries` bank holds 249 countries and territories, with their name, capital, region, flag, and map.
It comes from [country-study-help](https://github.com/gpellicciotta/country-study-help), in English, Dutch, and Italian.
This project draws its maps from the public domain data of [Natural Earth](https://www.naturalearthdata.com/).
Its templates ask for the country by flag, capital, or map, and for the flag, capital, or map by country.
Its [SOURCES.md](data/countries/SOURCES.md) states the origin and license of the data, the flags, and the maps.
[devops.md](docs/devops.md#importing-a-question-bank) explains how to import a bank again.

Draw a quiz from a bank, then serve it like any other quiz:

```bash
python scripts/devops.py generate belgian-traffic-rules --name verkeer --tags recognize --seed 2026
quiz serve verkeer
```

[devops.md](docs/devops.md#generating-a-quiz-from-a-bank) lists the options, such as the length, the language, and the seed.
For a bank with templates, `--templates {{ids}}` draws only the questions of those templates.

---

## Development
Bootstrap the checkout, then run all checks:

```bash
python scripts/bootstrap-dev-environment.py
python scripts/devops.py check
```

See [requirements.md](docs/requirements.md) for scope, [devops.md](docs/devops.md) for operations, and [index.md](docs/index.md) for all documentation.

---

## License
Quiz is released under the [MIT License](LICENSE.md).
