## Technical Specifications

### Context
- The user decided on 2026-12-26 that bank data lives in this repository, in `data/`.
- The first bank is the Belgian traffic rules (T0009), with 353 written questions in five languages.
- The format borrows the field names of that project and stays readable JSON.

### Bank Folder
```text
data/{{bank}}/
  bank.json
  translations.{{language}}.json
  media/
  SOURCES.md
```

- The folder name is the bank name: lowercase kebab-case.
- `SOURCES.md` states where the data and every media file come from, with their licenses.

### Format of `bank.json`
```json
{
  "format": 1,
  "title": "Belgische verkeersregels",
  "language": "nl",
  "questions": [
    {
      "id": "rec-a1a",
      "tags": ["recognize", "gevaar"],
      "question": "Wat betekent dit verkeersbord?",
      "media": { "file": "signs/a1a.svg", "alt": "Verkeersbord" },
      "options": ["Gevaarlijke bocht naar links", "Gevaarlijke bocht naar rechts"],
      "correct": 0,
      "explanation": "Dit gevaarsbord waarschuwt voor een gevaarlijke bocht naar links.",
      "source": "https://www.wegcode.be/nl/regelgeving/1975120109~hra8v386pu#art-66"
    }
  ]
}
```

- `format` is the whole number 1.
- `language` is the language code of the texts in `bank.json`; it need not be an interface language.
- `id` is unique in the bank: lowercase letters, digits, and dashes.
- `tags` is a list of lowercase kebab-case tags and may be empty.
- `media` is optional; `file` is a path below `media/` with forward slashes, and `alt` is optional.
- `options` holds two to six entries.
- An option is a string, or an object `{ "media": { "file": "...", "alt": "..." } }` for an image answer.
- `correct` is the index of the correct option.
- `explanation` is optional.
- `source` is required and is an `http` or `https` URL, as the project forbids facts without a source.
- The loader rejects unknown keys at every level.

### Format of a Translation File
```json
{
  "questions": {
    "rec-a1a": {
      "question": "Que signifie ce panneau de signalisation ?",
      "options": ["Virage à gauche dangereux", "Virage à droite dangereux"],
      "explanation": "Ce panneau de danger avertit d'un virage à gauche dangereux."
    }
  }
}
```

- The file name carries the language code; the code differs from the language of `bank.json`.
- A translation file covers every question of the bank and no others.
- `options` has as many entries as the question; the entry for an image answer is its alt text.
- `explanation` is present exactly when the question has one.

### Loader
- Add `src/banks.js` with `listBanks(directory)`, `checkBank(directory, name)`, and `loadBank(directory, name)`.
- `listBanks` describes each bank: name, title, language, translation languages, question count, tags with counts, and an error.
- `checkBank` returns every problem as a message that names the question id; it also checks that each media file exists.
- `checkBank` reports a missing `SOURCES.md`.
- `loadBank` returns the validated bank with its translations, or throws with the first problems.
- Keep the module free of dependencies.

### Documentation
- Add `docs/specs/question-bank-format.md` with the content of this specification and link it from `docs/index.md`.
- Add `data/` and `banks.js` to the architecture list in `AGENTS.md`.

### Declared Files
- AGENTS.md
- docs/index.md
- docs/specs/architecture-spec.md
- src/banks.js
- tests/banks.test.js
- tests/fixtures/banks/
- docs/specs/question-bank-format.md

The size estimate leaves out the new files and folders at the end of this list.

### Tests
- Unit: a valid fixture bank in `tests/fixtures/banks/` loads with its questions and one translation.
- Unit: each rule above has a failing fixture or an in-test variant, and its message names the question id.
- Unit: `listBanks` lists a broken bank with its error next to a valid one.
- Integration: none (no command or route uses the loader yet; T0008 adds the commands)

Completion check: `python scripts/devops.py check`
Size estimate: 3 files, 60 lines
