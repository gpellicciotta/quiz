## Technical Specifications

### Context
- T0007 defined the bank format for written questions; T0010 added the devops action `generate`.
- The country data (T0012) is a list of facts: 249 countries with a name, a capital, a region, and a flag.

### Format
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

- A field value is a string or a media object.
- `question` may hold `{{field}}` placeholders for string fields of the item.
- `show` is optional and names a media field that becomes the question image; `alt` is its neutral alt text.
- `ask` names the field that is the correct answer; a media field gives image answers.
- `options` is the number of answers, from two to six.
- `distractors` is optional and names a string field; wrong answers come first from items with the same value.
- When too few such items exist, the other items fill the gap.
- An item without the `show`, `ask`, or a placeholder field is skipped for that template.
- All answers of one question differ in value.
- The source of a generated question is the `source` of its item, which is required.
- A translation file gains `items` (the string fields per item id) and `templates` (`question` and `alt` per template id).
- A translation may leave an item out; that item is then skipped in that language.

### Generation
- The pool of a bank is its written questions plus every valid pair of an item and a template.
- `--tags` matches the tags of a written question, or the tags of the item of a pair.
- Add `--templates {{ids}}` to the devops action `generate`: a comma-separated list that limits the pairs to those templates.
- An item appears at most once in a quiz as the asked item, unless the pool is too small.
- The seed fixes the pairs, the wrong answers, and the answer order.
- `quiz banks list` shows the item count, the templates, and the size of the pool.

### Declared Files
- src/banks.js
- src/generate.js
- src/cli.js
- scripts/devops.py
- scripts/generate-quiz.js
- tests/banks.test.js
- tests/generate.test.js
- tests/generate.slow.test.js
- docs/specs/question-bank-format.md
- README.md

### Tests
- Unit: a fixture bank with items and templates validates; each rule above has a failing variant with a clear message.
- Unit: a template with a media `ask` field yields image answers, and one with a placeholder yields the filled question.
- Unit: wrong answers come from the same `distractors` value first, never repeat, and never equal the correct answer.
- Unit: an item without the asked field is skipped, and the same seed gives the same quiz.
- Integration: `scripts/generate-quiz.js` with `--templates` on the fixture bank writes a quiz that `loadQuiz` accepts.

Completion check: `python scripts/devops.py check`
Size estimate: 10 files, 390 lines
Size note: two of the ten files only pass the new option on, so a split would not make the task smaller to review.
Combined task: the format and its generation are not verifiable apart, as only generation proves that a template works.
