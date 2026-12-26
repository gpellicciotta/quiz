# Question Bank Format
The JSON format of a question bank, as [banks.js](../../src/banks.js) checks and loads it.
A bank is a pool of questions, larger than one game, from which quizzes are drawn.

---

## Bank Folder
Each bank is one folder in the `data/` folder of the repository:

```text
data/{{bank}}/
  bank.json
  translations.{{language}}.json
  media/
  SOURCES.md
```

- The folder name is the bank name, in lowercase kebab-case.
- `bank.json` holds the questions in one language.
- Each `translations.{{language}}.json` file translates every question into one other language.
- `media/` holds the images that questions and answers show; it may have subfolders.
- `SOURCES.md` states where the data and every media file come from, with their licenses.
- A bank without `SOURCES.md` is invalid.

---

## Bank File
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
      "source": "https://example.org/traffic-code#art-66"
    }
  ]
}
```

- `format` is the whole number 1.
- `title` is a non-empty string.
- `language` is the language code of the texts, with two or three lowercase letters.
- `language` need not be an interface language of the screens.
- `questions` is a list of at least one question.

### Questions
- `id` is unique in the bank and uses lowercase letters, digits, and dashes.
- `tags` is a list of lowercase kebab-case tags, and may be empty.
- `question` is a non-empty string.
- `media` is optional and shows an image with the question.
- `options` holds two to six options.
- An option is a non-empty string, or an image answer: `{ "media": { "file": "...", "alt": "..." } }`.
- `correct` is the index of the correct option, counting from 0.
- `explanation` is optional and, when present, a non-empty string.
- `source` is required and is an `http` or `https` URL.
  - The project states no fact without a source.

### Media
- `file` is a path below `media/` with forward slashes, such as `signs/a1a.svg`.
- The path cannot contain `.` or `..` segments, backslashes, or a colon.
- The file must exist.
- `alt` is optional and describes the image.

### Unknown Keys
- The loader rejects unknown keys at every level: the bank, a question, a media object, and an option.

---

## Translation File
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

- The file name carries a language code of two or three lowercase letters.
- That code differs from the `language` of `bank.json`.
- A translation file covers every question of the bank, and no others.
- `question` is a non-empty string.
- `options` has as many non-empty strings as the question has options.
  - The entry for an image answer is its alt text.
- `explanation` is present exactly when the question has one.
- The loader rejects unknown keys in the file and in each entry.

---

## Loader
[banks.js](../../src/banks.js) has three functions; each takes the data folder and a bank name.

- `listBanks(directory)` describes each bank folder:
  - Its name, title, language, translation languages, question count, and tags with counts.
  - An error that summarizes the problems of an invalid bank.
- `checkBank(directory, name)` returns every problem as a message.
  - A message about a question names its id, or its position when the id is invalid.
- `loadBank(directory, name)` returns the valid bank with its translations by language code.
  - It throws `BankNotFoundError` for an unknown bank and `BankFormatError` for an invalid one.
  - `BankFormatError` names the first problems and holds all of them in `problems`.

---

## Commands
- `quiz banks list` prints each bank with its title, question count, languages, and tag count.
  - `--verbose` adds each tag with its question count.
- `quiz banks check [{{bank}}]` checks one bank, or every bank, and prints every problem with the bank name.
  - It exits with code 1 when any checked bank has a problem, and with code 2 for an unknown bank.
- Both commands print one JSON document with `--format json`.
- `python scripts/devops.py generate {{bank}}` draws a quiz file from a bank, as [devops.md](../devops.md#generating-a-quiz-from-a-bank) describes.
