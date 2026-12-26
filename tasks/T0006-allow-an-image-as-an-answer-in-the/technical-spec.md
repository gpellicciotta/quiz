## Technical Specifications

### Context
- `parseAnswer` in `src/questions.js` reduces an answer to plain text and rejects an empty answer.
- T0004 resolves local image references; T0005 shows `image` on an answer.

### Requirements
- An answer whose text is one image becomes `{ letter, text: '', image: { url, alt } }`.
- `(Correct)`, `(Correct: {{source-url}})`, and `(Extra: {{text}})` after the image keep their meaning.
- Text next to the image stays as the answer text.
- A local answer image must exist in the media folder; the error names the question and the answer letter.
- A question may mix text answers and image answers.
- Describe image answers in `docs/specs/quiz-format.md`, with the warning about file names and alt text.

### Declared Files
- src/questions.js
- src/quizzes.js
- tests/questions.test.js
- tests/quizzes.test.js
- docs/specs/quiz-format.md

### Tests
- Unit: an image answer parses with its image, its correct marker, its source, and its extra text.
- Unit: an answer with neither text nor image still fails with the question title.
- Unit: `loadQuiz` fails for a missing answer image and names the question and the letter.
- Integration: `quiz serve` starts a temporary quiz with four image answers, in `tests/cli.slow.test.js`.

### Visual Verification
- Play a temporary quiz with four image answers on the three screens, through one closed question.

Completion check: `python scripts/devops.py check`
Size estimate: 5 files, 140 lines
