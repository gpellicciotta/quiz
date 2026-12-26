# Question Bank Format
The JSON format of a question bank, as [banks.js](../../src/banks.js) checks and loads it.
A bank is a pool of questions, larger than one game, from which quizzes are drawn.
A bank holds written questions, items with templates, or both.
An item is a thing with fields, such as a country with a name, a capital, and a flag.
A template turns items into questions: it shows one field and asks for another.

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
- `bank.json` holds the questions, the items, and the templates in one language.
- Each `translations.{{language}}.json` file translates the bank into one other language.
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
- `questions` is optional and, when present, a list of at least one question.
- `items` and `templates` are optional, but come together; each is a list of at least one entry.
- A bank has `questions`, or `items` with `templates`, or all three.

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

### Items and Templates
```json
{
  "format": 1,
  "title": "Countries of the world",
  "language": "en",
  "items": [
    {
      "id": "be",
      "tags": ["europe", "un-member"],
      "source": "https://en.wikipedia.org/wiki/Belgium",
      "fields": {
        "name": "Belgium",
        "capital": "Brussels",
        "region": "Europe",
        "flag": { "file": "flags/be.svg" }
      }
    }
  ],
  "templates": [
    {
      "id": "flag-to-name",
      "tags": ["flag"],
      "question": "Which country has this flag?",
      "show": "flag",
      "alt": "Flag",
      "ask": "name",
      "options": 4,
      "distractors": "region"
    },
    {
      "id": "name-to-capital",
      "tags": ["capital"],
      "question": "What is the capital of {{name}}?",
      "ask": "capital",
      "options": 4,
      "distractors": "region"
    }
  ]
}
```

An item:
- `id` is unique among the items and uses lowercase letters, digits, and dashes.
- `tags` is a list of lowercase kebab-case tags, and may be empty.
- `source` is required and is an `http` or `https` URL.
  - It is the source of every question that a template asks about the item.
- `fields` maps at least one field name, in lowercase kebab-case, to a value.
- A field value is a non-empty string, which makes a text field, or a media object, a media field.
- A field has the same kind in every item that has it.
- An item may lack a field; a template that needs that field skips the item.

A template:
- `id` is unique among the templates and uses lowercase letters, digits, and dashes.
- `tags` is a list of lowercase kebab-case tags, and may be empty.
- `question` is a non-empty string with optional `{{field}}` placeholders.
  - A placeholder names a text field; an underscore in its name reads as a dash.
  - No placeholder names the `ask` field, which would give the answer away.
- `show` is optional and names a media field, which becomes the question image.
- `ask` names the field that is the correct answer; a media field gives image answers.
- `show` and `ask` name different fields.
- `alt` is optional: the neutral alt text of the shown image and of image answers.
  - It is allowed only when the question shows an image or asks a media field.
  - The generator never uses the `alt` of an item's media, which could give the answer away.
- `options` is the number of answers, a whole number from two to six.
- `distractors` is optional and names a text field that groups the wrong answers.
- The items have at least `options` different values of the `ask` field.
- At least one item has every field that the template shows, asks, or names.

### Pool
- The pool of a bank holds its written questions and every pair of an item and a template.
- A pair needs an item with the `show` field, the `ask` field, and every placeholder field.
- The id of a pair is `{{template}}:{{item}}`, such as `flag-to-name:be`.
- The tags of a pair are the tags of its item and of its template.
- The wrong answers of a pair are the `ask` values of other items.
  - Items with the same `distractors` value as the asked item come first, in a seeded order.
  - When too few such items exist, the other items fill the gap.
- All answers of one question differ: no two texts are equal, and no two images show one file.
- A quiz asks each item at most once, unless the pool has too few items for its length.

### Media
- `file` is a path below `media/` with forward slashes, such as `signs/a1a.svg`.
- The path cannot contain `.` or `..` segments, backslashes, or a colon.
- The file must exist.
- `alt` is optional and describes the image.

### Unknown Keys
- The loader rejects unknown keys at every level.
  - That covers the bank, a question, an item, a template, a media object, and an option.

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

A bank with items and templates translates them as well:

```json
{
  "items": {
    "be": { "name": "België", "capital": "Brussel", "region": "Europa" }
  },
  "templates": {
    "flag-to-name": { "question": "Welk land heeft deze vlag?", "alt": "Vlag" },
    "name-to-capital": { "question": "Wat is de hoofdstad van {{name}}?" }
  }
}
```

- The file name carries a language code of two or three lowercase letters.
- That code differs from the `language` of `bank.json`.
- The file has `questions`, `items`, and `templates` exactly when `bank.json` has them.
- `questions` covers every question of the bank, and no others.
  - `question` is a non-empty string.
  - `options` has as many non-empty strings as the question has options.
  - The entry for an image answer is its alt text.
  - `explanation` is present exactly when the question has one.
- `items` holds every text field of an item, by item id; media fields stay untranslated.
  - A translation may leave an item out; that language then skips the item.
  - A skipped item is neither asked nor offered as a wrong answer.
- `templates` covers every template with its `question`, and its `alt` exactly when the template has one.
  - The placeholders follow the rules of the bank template.
- The loader rejects unknown keys in the file and in each entry.

---

## Loader
[banks.js](../../src/banks.js) has three functions; each takes the data folder and a bank name.

- `listBanks(directory)` describes each bank folder:
  - Its name, title, language, translation languages, written question count, and item count.
  - The number of questions per template, the size of the pool, and the pool's tags with counts.
  - An error that summarizes the problems of an invalid bank.
- `checkBank(directory, name)` returns every problem as a message.
  - A message about a question, item, or template names its id, or its position when the id is invalid.
- `loadBank(directory, name)` returns the valid bank with its translations by language code.
  - `questions`, `items`, and `templates` are lists, empty when the bank lacks them.
  - Each translation has `questions`, `items`, and `templates` objects, empty when the bank lacks them.
  - It throws `BankNotFoundError` for an unknown bank and `BankFormatError` for an invalid one.
  - `BankFormatError` names the first problems and holds all of them in `problems`.

---

## Commands
- `quiz banks list` prints each bank with its title, question count, languages, and tag count.
  - A bank with templates also shows its item count, its template count, and the size of its pool.
  - `--verbose` adds each template and each tag with its question count.
- `quiz banks check [{{bank}}]` checks one bank, or every bank, and prints every problem with the bank name.
  - It exits with code 1 when any checked bank has a problem, and with code 2 for an unknown bank.
- Both commands print one JSON document with `--format json`.
- `python scripts/devops.py generate {{bank}}` draws a quiz file from a bank's pool.
  - `--templates {{ids}}` limits the pool to the pairs of those templates, without the written questions.
  - [devops.md](../devops.md#generating-a-quiz-from-a-bank) describes the other options.
