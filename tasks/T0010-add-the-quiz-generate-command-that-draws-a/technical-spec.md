## Technical Specifications

### Context
- T0002, T0004, and T0006 let a quiz file hold two to six answers, local images, and image answers.
- T0007 added the bank loader; T0009 added the bank `belgian-traffic-rules`.
- A written file keeps a drawn quiz reviewable, and the saved game resumes against it after a restart.

### Command
```bash
python scripts/devops.py generate {{bank}} [--name {{quiz}}] [--tags {{tags}}] [--length {{number}}]
    [--language {{code}}] [--seed {{number}}] [--points {{number}}] [--force] [--dry-run] [--format text|json]
```

- The user decided on 2026-12-26 that generating is an action of `scripts/devops.py`, not a `quiz` subcommand.
- The action stays thin: it runs `scripts/generate-quiz.js` with Node.js and returns its exit code.

- `--name`: the quiz name; by default the bank name. Refuse an existing quiz unless `--force` is given.
- `--tags`: a comma-separated list; a question qualifies when it carries any of them. By default all questions qualify.
- `--length`: the number of questions, by default 20; `all` takes every qualifying question.
- Fewer qualifying questions than `--length` is an error that states both numbers.
- `--language`: the language of the questions; by default the bank language. It must be a language of the bank.
- `--seed`: a whole number that fixes the draw and the answer order; print the seed that was used.
- `--points`: the `points` value of the front matter, by default 1.
- `--dry-run`: report the quiz, the question ids, and the files, and write nothing.
- Invalid options exit 2; an unknown bank exits 2 and lists the banks; a failed write exits 1.

### Output
- Write `quizzes/{{name}}.md` and the media folder `quizzes/{{name}}/`; `--force` replaces both.
- The title is the bank title.
- Set `language` in the front matter when the question language is an interface language; leave it out otherwise.
- Each question heading is the word for question in that language and a number: `Vraag`, `Domanda`, or `Question`.
- Shuffle the answers of each question with the seeded generator.
- The correct answer carries `(Correct: {{source}})` and, when present, `(Extra: {{explanation}})`.
- Copy each used media file under a neutral name: `q{{nn}}.{{ext}}` for a question and `q{{nn}}-{{letter}}.{{ext}}` for an answer.
- Percent-encode parentheses in source URLs, because the correct marker ends at the first `)`.
- Add a first info slide that names the bank, the tags, and the seed.

### Round Trip
- Text from a bank can hold parentheses, brackets, a leading dash, or a leading `#`.
- The generated file must parse back to the same question text, answers, correct answer, explanation, and source.
- Escape or reword in the generator where the quiz format needs it; change the parser only for a real gap, and document it.

### Structure
- Put the draw and the markdown writer in `src/generate.js` as pure functions; keep options and file access in `scripts/generate-quiz.js`.
- Use a small seeded random generator in the module; add no dependency.

### Declared Files
- scripts/devops.py
- README.md
- docs/devops.md
- docs/specs/architecture-spec.md
- docs/specs/quiz-format.md
- AGENTS.md
- .gitignore
- src/generate.js
- scripts/generate-quiz.js
- tests/generate.test.js
- tests/generate.slow.test.js

The size estimate leaves out the new files and folders at the end of this list.

### Tests
- Unit: the same seed gives the same questions and answer order, and another seed gives a different draw.
- Unit: the tag filter, `--length all`, and the error for too few questions.
- Unit: a fixture bank with awkward text and URLs survives the round trip through `parseQuiz`.
- Unit: the media names in the output are neutral, and the correct answers spread over the letters.
- Integration: `scripts/generate-quiz.js` on a fixture bank writes the file and the media, and `loadQuiz` accepts the result.
- Integration: an existing quiz is refused without `--force`, and `--dry-run` writes nothing.
- Integration: record the output and the exit code of the devops action for a valid draw and for an unknown bank.

### Visual Verification
- Generate a 20-question quiz from `belgian-traffic-rules` and play it on the three screens.
- Cover one sign question, one photo question with three answers, and one question with image answers.

### Notes
- Decide whether generated quizzes are committed or ignored, and record the decision in `.gitignore` or `docs/devops.md`.

Completion check: `python scripts/devops.py check`
Size estimate: 7 files, 160 lines
