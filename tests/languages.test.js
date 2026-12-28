import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, LANGUAGES } from '../src/languages.js';
import { createTranslator } from '../src/web/assets/i18n.js';

const assets = fileURLToPath(new URL('../src/web/assets/', import.meta.url));
const pdfDocument = fileURLToPath(new URL('../src/pdf-document.js', import.meta.url));
const PLACEHOLDER_RE = /\{\{[a-z-]+\}\}/g;
const PLURAL_SUFFIX_RE = /\.(zero|one|two|few|many|other)$/;

const messages = {};
for (const language of LANGUAGES) {
    messages[language] = (await import(`../src/web/assets/lang-${language}.js`)).default;
}
const english = messages.en;

describe('the interface languages', () => {
    it('are English, Dutch, French and Italian, with English as the default', () => {
        expect(LANGUAGES).toEqual(['en', 'nl', 'fr', 'it']);
        expect(DEFAULT_LANGUAGE).toBe('en');
    });

    it('all translate exactly the same keys', () => {
        for (const language of LANGUAGES) {
            expect(Object.keys(messages[language]).sort(), language).toEqual(Object.keys(english).sort());
        }
    });

    it('have a non-empty text with the same placeholders for every key', () => {
        for (const language of LANGUAGES) {
            for (const [key, text] of Object.entries(messages[language])) {
                expect(text.trim(), `${language} ${key}`).not.toBe('');
                // A singular form may spell out its number, so it may drop the count.
                const expected = (english[key].match(PLACEHOLDER_RE) ?? []).filter((name) => name !== '{{count}}').sort();
                const actual = (text.match(PLACEHOLDER_RE) ?? []).filter((name) => name !== '{{count}}').sort();
                expect(actual, `${language} ${key}`).toEqual(expected);
            }
        }
    });

    it('define every key that the pages and the PDF documents use', () => {
        const used = new Set();
        const plurals = new Set();
        const pages = readdirSync(assets).filter((name) => name.endsWith('.js') && !name.startsWith('lang-')).map((name) => assets + name);
        for (const file of [...pages, pdfDocument]) {
            const source = readFileSync(file, 'utf8');
            for (const match of source.matchAll(/\bt\('([^']+)'/g)) {
                used.add(match[1]);
            }
            for (const match of source.matchAll(/\bplural\('([^']+)'/g)) {
                plurals.add(match[1]);
            }
        }
        expect(used.size).toBeGreaterThan(30);
        for (const key of used) {
            expect(english, key).toHaveProperty([key]);
        }
        for (const key of plurals) {
            expect(english, key).toHaveProperty([`${key}.one`]);
            expect(english, key).toHaveProperty([`${key}.other`]);
        }
        const known = new Set([...used, ...[...plurals].flatMap((key) => [`${key}.one`, `${key}.other`])]);
        // The pages build these keys from an error code, an action, or a theme name; themes.test.js checks the theme names.
        const dynamic = (key) => ['error.', 'action.', 'theme.'].some((prefix) => key.startsWith(prefix));
        expect(Object.keys(english).filter((key) => !known.has(key) && !dynamic(key))).toEqual([]);
    });

    it('keep the pages free of text outside the language files', () => {
        for (const file of ['player.js', 'moderator.js', 'presenter.js']) {
            const source = readFileSync(assets + file, 'utf8');
            expect(source, file).not.toMatch(/'[^']*\b(de|het|een|je|van)\b [^']*'/);
        }
    });
});

describe('createTranslator', () => {
    const { t, plural } = createTranslator('nl', { 'hello': 'Dag {{name}}!', 'points.one': '1 punt', 'points.other': '{{count}} punten' }, { 'only-english': 'Fallback' });

    it('fills in the placeholders', () => {
        expect(t('hello', { name: 'Anna' })).toBe('Dag Anna!');
    });

    it('falls back to the fallback messages, and then to the key itself', () => {
        expect(t('only-english')).toBe('Fallback');
        expect(t('missing.key')).toBe('missing.key');
    });

    it('picks the plural form of the language', () => {
        expect(plural('points', 1)).toBe('1 punt');
        expect(plural('points', 0)).toBe('0 punten');
        expect(plural('points', 5)).toBe('5 punten');
    });

    it('follows the plural rules of each language', () => {
        const french = createTranslator('fr', messages.fr, english);
        expect(french.plural('points', 0)).toBe('0 point');
        expect(french.plural('points', 2)).toBe('2 points');
        expect(createTranslator('en', english).plural('points', 0)).toBe('0 points');
        expect(createTranslator('it', messages.it, english).plural('points', 1)).toBe('1 punto');
    });

    it('uses the "other" form when a language has no text for a plural category', () => {
        expect(createTranslator('fr', { 'points.other': '{{count}} points' }).plural('points', 1)).toBe('1 points');
    });
});

it('every plural key ends in a plural category', () => {
    const stems = Object.keys(english).filter((key) => PLURAL_SUFFIX_RE.test(key)).map((key) => key.replace(PLURAL_SUFFIX_RE, ''));
    for (const stem of new Set(stems)) {
        expect(english, stem).toHaveProperty([`${stem}.other`]);
    }
});
