## Technical Specifications

### Context
- A question slide can hold one image: `![{{alt}}]({{url}})`; the views send that URL to the screens as written.
- T0003 serves the media folder of a quiz at `/media/{{file}}`.
- `parseQuiz` in `src/questions.js` is pure; `loadQuiz` and `listQuizzes` in `src/quizzes.js` read the files.

### Requirements
- A reference that starts with `http://` or `https://` stays a remote URL.
- Every other reference is a file name in the media folder and follows the file name rule of T0003.
- A reference with a slash, a backslash, or another scheme is a format error that names the question.
- The views carry a local image as `/media/{{file}}`.
- `loadQuiz` fails with the question title and the file name when a local image does not exist.
- `listQuizzes` lists such a quiz with that error, as it does for a quiz that does not parse.
- Keep `parseQuiz` free of file access.
- State in `docs/specs/quiz-format.md` that phones receive the file name and the alt text of an image.
- State there that neither may reveal the answer.
- Update `TEC-1` in `docs/requirements.md`: quizzes with local images need no internet connection.

### Declared Files
- src/questions.js
- src/quizzes.js
- tests/questions.test.js
- tests/quizzes.test.js
- tests/server.test.js
- docs/specs/quiz-format.md
- docs/requirements.md
- src/server.js (added during execution: imports the shared media name rule)
- src/cli.js (added during execution: takes the media folder from `loadQuiz`)
- tests/cli.slow.test.js (added during execution: `quiz serve` refuses a missing image)
- docs/specs/architecture-spec.md (added during execution)
- docs/specs/rest-api-spec.md (added during execution)

### Tests
- Unit: a local reference parses to `/media/{{file}}`, and a remote reference stays unchanged.
- Unit: references with a slash, a backslash, or a `file:` scheme fail with the question title.
- Unit: `loadQuiz` fails for a missing file and succeeds once the file exists in a temporary media folder.
- Integration: a server started from a temporary quiz with a local image sends `/media/{{file}}` in the views and serves that file.

### Visual Verification
- Play a temporary quiz with one local SVG and one local JPEG on the presenter screen and the player page.

Completion check: `python scripts/devops.py check`
Size estimate: 7 files, 180 lines
Size note: 12 counted files, 220 lines; one shared media rule and folder helper avoid duplicate code, and no part merges alone.
