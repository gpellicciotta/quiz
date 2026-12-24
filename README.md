# Quiz
Quiz is a live quiz server for one moderator and a few players on a home network.

---

## Status
The server plays any quiz from [quizzes/](quizzes/):
- [kerstquiz-2026.md](quizzes/kerstquiz-2026.md): the 2026 Kerstquiz, with Christmas traditions and the year 2026.
- [sport-2026.md](quizzes/sport-2026.md): Sport in 2026, with the sports achievements of the year.

---

## Playing
One computer runs the server and shows the presenter screen on a big screen.
The moderator and the players use their phones on the same wifi network.

```bash
npm install
node src/cli.js list
node src/cli.js serve sport-2026
```

1. Open the presenter address that the server prints, on the big screen.
2. Open the moderator address on a phone and enter the PIN that the server prints.
3. Let the players scan the QR code on the big screen and enter their name.
4. Press "Start de quiz" on the moderator page; registration closes at that moment.
5. For each question, show it, open it for answers, and close it.

- Players can change their answer until the moderator closes the question.
- A closed question shows the correct answer and updates the ranking on the big screen.
- The moderator page never shows a correct answer, so the moderator can play in a second browser tab.
- Windows asks once to allow Node.js through the firewall; allow it for private networks.

---

## Writing a Quiz
Add a markdown file to [quizzes/](quizzes/), following the [quiz format](docs/specs/quiz-format.md).
Check it with `node src/cli.js list`, which reports every quiz that does not parse.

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
