// Translation helpers; they hold no page state, so tests can run them outside a browser.

const PLACEHOLDER_RE = /\{\{([a-z-]+)\}\}/g;

/**
 * @param {string} language language code, such as "nl"
 * @param {Record<string, string>} messages the texts of that language, by key
 * @param {Record<string, string>} [fallback] texts to use for keys the language lacks
 */
export function createTranslator(language, messages, fallback = {}) {
    const rules = new Intl.PluralRules(language);

    function lookup(key) {
        return messages[key] ?? fallback[key] ?? null;
    }

    /** Returns the text for a key, with every {{name}} replaced by its value. */
    function t(key, values = {}) {
        const template = lookup(key);
        if (template === null) {
            return key;
        }
        return template.replace(PLACEHOLDER_RE, (match, name) => (name in values ? String(values[name]) : match));
    }

    /** Returns the text for a count, from the keys "<key>.one", "<key>.other" and so on. */
    function plural(key, count, values = {}) {
        const specific = `${key}.${rules.select(count)}`;
        return t(lookup(specific) === null ? `${key}.other` : specific, { count, ...values });
    }

    return { t, plural };
}
