## Technical Specifications

### Context
- `ANSWER_RE` and `ANSWER_LETTERS` in `src/questions.js` allow exactly the letters `A` to `D`.
- T0001 made the game rules and the screens handle two to six answers.
- The user decided on two to six answers on 2026-12-26.

### Requirements
- A question holds two to six answers, with the letters `A` to `F` in order, starting at `A`, without gaps.
- The error for a wrong answer list names the question and states the rule.
- A line that starts with `E.` or `F.` inside an info slide stays ordinary text.
- `quizzes/kerstquiz-2026.md` and `quizzes/sport-2026.md` parse to the same slides as before.
- Describe the new rule in `docs/specs/quiz-format.md`, with a three-answer example.

### Declared Files
- src/questions.js
- tests/questions.test.js
- docs/specs/quiz-format.md
- docs/requirements.md
- README.md

### Tests
- Unit: questions with two, three, and six answers parse, with the correct letter and the points.
- Unit: one answer, seven answers, a gap (`A`, `B`, `D`), and a wrong order each fail with the question title.
- Integration: `quiz serve` starts a temporary quiz that mixes two-, four-, and six-answer questions, in `tests/cli.slow.test.js`.

### Visual Verification
- Play a temporary quiz with two-, three-, and six-answer questions on the three screens, through one closed question each.

Completion check: `python scripts/devops.py check`
Size estimate: 5 files, 120 lines
