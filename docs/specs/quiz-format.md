# Quiz Format
The markdown format of a quiz file, as [questions.js](../../src/questions.js) parses it.

---

## Files
- Each quiz is one markdown file in [quizzes/](../../quizzes/).
- The file name without `.md` is the quiz name that `quiz serve` and `quiz list` use.
- Name quiz files in lowercase kebab-case, such as `sport-2026.md`.
- The image files of a quiz go in a flat folder beside it with the quiz name, such as `quizzes/sport-2026/`.

---

## Front Matter
A quiz file can start with YAML front matter that holds its metadata:

```markdown
---
language: nl
theme: christmas
---

# 2026 Kerstquiz
```

- The front matter starts on the first line of the file and sits between two `---` lines.
- Each line is one `{{key}}: {{value}}` pair; blank lines and `#` comment lines are allowed.
- `language` names the language of the screens: `en`, `nl`, `fr`, or `it`.
- Without `language`, the screens are English; `quiz serve --language {{code}}` overrides the quiz.
- `language` sets the interface only; write the questions and answers in any language.
- `theme` names the look of the screens: `plain`, `christmas`, `autumn`, `spring`, `valentine`, or `underwater`.
- Without `theme`, the screens are plain; `quiz serve --theme {{name}}` overrides the quiz.
- `points` sets the points for each correct answer: a whole number from 1 to 100, by default 1.
- `time-limit` sets the seconds to answer each question: a whole number from 5 to 600, by default no limit.
- `quiz serve --time-limit {{seconds}}` overrides the quiz; `0` turns the limit off.
- The parser reads flat `{{key}}: {{value}}` pairs only, not nested YAML, and rejects unknown keys.

---

## Slides
- Every heading starts a new slide, whatever its level.
- The first heading is the title of the quiz.
- A heading that begins with the word `Vraag`, `Question`, or `Domanda` starts a question slide.
- Every other heading starts an info slide.
- An info slide shows its paragraphs and its `-` bullet lists on the presenter screen only.

---

## Questions
A question slide holds the question text, an optional image, and two to six answers:

```markdown
# Vraag 1 - Japan

Which chain do people in Japan order from at Christmas? (Extra: since the seventies)

![A festive bucket]({{image-url}})

A. McDonald's
B. Burger King
C. KFC (Correct: {{source-url}}) (Extra: known as Kentucky for Christmas)
D. Pizza Hut
```

- Answers start with `A.` to `F.`, each on its own line.
- The letters run in order from `A`, without gaps, so three answers use `A.`, `B.`, and `C.`.
- After the first answer, a line that starts with a capital letter and a period counts as an answer.
- A line that starts with `E.` or `F.` on an info slide stays ordinary text.
- Exactly one answer carries `(Correct)` or `(Correct: {{source-url}})`.
- `(Extra: {{text}})` after the question or an answer adds a note that appears once the question is closed.
- A question scores the `points` of the front matter.
- `(Points: {{number}})` at the end of a question heading sets the points of that question instead.
- The screens show the heading without the points marker.
- Markdown links in text are reduced to their link text.
- The server refuses to start a quiz that breaks these rules and names the file and the question at fault.
- `quiz list` marks such a quiz as invalid with the same error.

### Images
A question can show one image, written as `![{{alt}}]({{reference}})` between the question and the answers:

```markdown
![A flag with three vertical bands](flag-be.svg)
```

- A reference that starts with `http://` or `https://` is a remote image; the screens load it from the internet.
- Any other reference is a file name in the media folder of the quiz, such as `flag-be.svg`.
- A file name uses lowercase letters, digits, dots, dashes, and underscores and starts with a letter or digit.
- It ends in `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp`, or `.gif`.
- A reference with a slash, a backslash, or another scheme, such as `file:`, is an error.
- The screens load a local image from `/media/{{file}}`, so a quiz with local images works offline.
- The server refuses to start a quiz whose media folder lacks a named file and names the question and the file.
- The phones receive the file name and the alt text while the question is still open.
- Neither the file name nor the alt text may reveal the answer.

### Image Answers
An answer can be an image instead of text, written as `![{{alt}}]({{reference}})` after its letter:

```markdown
A. ![Flag with three vertical bands](flag-a.svg)
B. ![Flag with three horizontal bands](flag-b.svg) (Correct: {{source-url}}) (Extra: red, white, and blue)
C. Neither of these
```

- An answer image follows the rules of a question image, including the check that its file exists.
- An error about an answer image names the question and the answer letter.
- `(Correct)`, `(Correct: {{source-url}})`, and `(Extra: {{text}})` after the image keep their meaning.
- Text next to the image stays as the answer text; the screens show both.
- An answer holds at most one image, and an answer with neither text nor image is an error.
- A question may mix text answers and image answers.
- The phones receive every answer image and its alt text while the question is still open.
- Give the files neutral names, such as `flag-a.svg`, not `flag-belgium.svg`.
- Keep the alt text neutral too, such as `Flag A`, so that neither reveals the correct answer.

### Generated Quizzes
The `generate` devops action writes quiz files from a question bank, as [devops.md](../devops.md#generating-a-quiz-from-a-bank) describes.

- A heading starts at the first character of a line, so the generator indents question text that starts with `#`.
- The parser trims that space, so the text stays the same.
- The generator writes `(` and `)` in a source URL as `%28` and `%29`, because `(Correct: ...)` ends at the first `)`.
- It writes each question, answer, and explanation on one line, with runs of whitespace as one space.
- It replaces `[` and `]` in alt text with `(` and `)`, because the alt text ends at the first `]`.
- Text that the format cannot hold unchanged, such as `(Correct)` inside an answer, stops the generator.

### Example
A question with three answers and its own points:

```markdown
# Vraag 2 - Rudolph (Points: 2)

Which color is the nose of Rudolph?

A. Blue
B. Red (Correct) (Extra: it glows in the dark)
C. Green
```
