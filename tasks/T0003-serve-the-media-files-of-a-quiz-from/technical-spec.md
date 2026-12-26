## Technical Specifications

### Context
- The server serves only its own `.js` and `.css` assets; question images are remote URLs today.
- `loadQuiz` in `src/quizzes.js` returns the path of the quiz file; `quiz serve` also accepts a path to a markdown file.
- Generated quizzes about traffic signs and flags need local images (T0010).

### Requirements
- The media folder of `quizzes/{{quiz}}.md` is `quizzes/{{quiz}}/`; a quiz without that folder has no media.
- `createQuizServer` takes an optional `mediaDirectory`; `src/cli.js` derives it from the quiz file path.
- `GET /media/{{file}}` serves a file directly inside the media folder; the folder is flat.
- A file name holds lowercase letters, digits, dots, dashes, and underscores, and starts with a letter or a digit.
- Allowed extensions: `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, and `.gif`, each with its own content type.
- Every other name, a missing file, and a server without a media folder return 404 with the error format of the REST API.
- Send `X-Content-Type-Options: nosniff` with every media file.
- Send SVG files with a content security policy that blocks scripts when someone opens the file directly.
- Log a startup line that names the media folder and its file count, or says that the quiz has none.
- Document the route in `docs/specs/rest-api-spec.md` and the folder in `docs/specs/architecture-spec.md`.

### Declared Files
- src/server.js
- src/cli.js
- tests/server.test.js
- docs/specs/rest-api-spec.md
- docs/specs/architecture-spec.md
- AGENTS.md

### Tests
- Unit: none (the route is only reachable over HTTP)
- Integration: a server with a temporary media folder serves an SVG and a PNG with status 200 and the right content type.
- Integration: an encoded `../` path, a nested path, an unknown extension, and a missing file each return 404.
- Integration: a server without a media folder returns 404 for `/media/x.png`.

Completion check: `python scripts/devops.py check`
Size estimate: 6 files, 160 lines
