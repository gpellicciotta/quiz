import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../src/languages.js';
import { createParticles, DEFAULT_THEME, isTheme, THEME_NAMES, THEMES } from '../src/web/assets/themes.js';

const css = readFileSync(fileURLToPath(new URL('../src/web/assets/theme.css', import.meta.url)), 'utf8');
const MIN_CONTRAST = 4.5;
const TEXT_TOKENS = ['--text', '--muted', '--accent', '--heading'];
const RANGES = ['duration', 'sway', 'swayDuration', 'opacity'];
const KINDS = ['dot', 'ring', 'glyph', 'emoji'];

// The tokens of one palette: the :root block for the default theme, else the block of its data-theme selector.
function palette(theme) {
    const selector = theme === DEFAULT_THEME ? ':root {' : `html[data-theme="${theme}"] {`;
    const start = css.indexOf(selector);
    if (start < 0) {
        return null;
    }
    const block = css.slice(start + selector.length, css.indexOf('}', start));
    return Object.fromEntries([...block.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
}

function channels(hex) {
    return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
}

function luminance(hex) {
    const [red, green, blue] = channels(hex).map((channel) => {
        const share = channel / 255;
        return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one, other) {
    const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
}

// Repeatable numbers from 0 up to 1.
function seeded(seed) {
    let state = seed;
    return () => {
        state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
        return state / 2_147_483_648;
    };
}

describe('the themes', () => {
    it('are plain, christmas, autumn, spring, valentine and underwater, with plain as the default', () => {
        expect(THEME_NAMES).toEqual(['plain', 'christmas', 'autumn', 'spring', 'valentine', 'underwater']);
        expect(DEFAULT_THEME).toBe('plain');
        expect(THEMES.plain.effect).toBeNull();
    });

    it('know their own names only', () => {
        for (const name of THEME_NAMES) {
            expect(isTheme(name), name).toBe(true);
        }
        for (const name of ['disco', 'Plain', '', 'toString', 'constructor', null, undefined, 3]) {
            expect(isTheme(name), String(name)).toBe(false);
        }
    });

    it('all have an effect with a count, a direction, and ordered ranges, except plain', () => {
        for (const name of THEME_NAMES.filter((theme) => theme !== DEFAULT_THEME)) {
            const { effect } = THEMES[name];
            expect(effect.count, name).toBeGreaterThan(0);
            expect(effect.count, name).toBeLessThanOrEqual(40);
            expect(['down', 'up'], name).toContain(effect.direction);
            expect(effect.tilt, name).toBeGreaterThanOrEqual(0);
            for (const range of RANGES) {
                expect(effect[range][0], `${name} ${range}`).toBeGreaterThan(0);
                expect(effect[range][1], `${name} ${range}`).toBeGreaterThanOrEqual(effect[range][0]);
            }
            expect(effect.opacity[1], name).toBeLessThanOrEqual(1);
            expect(effect.shapes.length, name).toBeGreaterThan(0);
            for (const shape of effect.shapes) {
                expect(KINDS, name).toContain(shape.kind);
                expect(shape.weight, name).toBeGreaterThan(0);
                expect(shape.size[0], name).toBeGreaterThan(0);
                expect(shape.size[1], name).toBeGreaterThanOrEqual(shape.size[0]);
                expect(Boolean(shape.glyph), `${name} ${shape.kind}`).toBe(['glyph', 'emoji'].includes(shape.kind));
            }
        }
    });

    it('keep the snow of the christmas theme and let hearts and bubbles rise', () => {
        expect(THEMES.christmas.effect).toMatchObject({ count: 36, direction: 'down' });
        expect(THEMES.christmas.effect.shapes.map((shape) => shape.glyph ?? shape.kind)).toEqual(['dot', '\u2744\uFE0E']);
        expect(THEMES.autumn.effect.direction).toBe('down');
        expect(THEMES.spring.effect.direction).toBe('down');
        expect(THEMES.valentine.effect.direction).toBe('up');
        expect(THEMES.underwater.effect.direction).toBe('up');
        expect(THEMES.underwater.effect.shapes.map((shape) => shape.kind)).toEqual(['ring']);
    });
});

describe('the theme picker of the moderator', () => {
    it('has a name for every theme, a title, and its error in every language', async () => {
        for (const language of LANGUAGES) {
            const messages = (await import(`../src/web/assets/lang-${language}.js`)).default;
            const names = THEME_NAMES.map((name) => messages[`theme.${name}`]);
            for (const [index, name] of names.entries()) {
                expect(name, `${language} ${THEME_NAMES[index]}`).toMatch(/\S/);
            }
            expect(new Set(names).size, language).toBe(THEME_NAMES.length);
            expect(messages['theme.title'], language).toMatch(/\S/);
            expect(messages['error.unknown-theme'], language).toMatch(/\S/);
            const themed = Object.keys(messages).filter((key) => key.startsWith('theme.') && key !== 'theme.title');
            expect(themed.sort(), language).toEqual(THEME_NAMES.map((name) => `theme.${name}`).sort());
        }
    });

    it('shows the error of an unknown theme as a message', () => {
        const common = readFileSync(fileURLToPath(new URL('../src/web/assets/common.js', import.meta.url)), 'utf8');
        expect(common).toMatch(/ERROR_CODES = \[[^\]]*'unknown-theme'/);
    });
});

describe('the palettes in theme.css', () => {
    it('exist for every theme and set the same tokens', () => {
        const tokens = Object.keys(palette(DEFAULT_THEME)).sort();
        expect(tokens).toEqual([
            '--accent', '--accent-rgb', '--heading', '--muted', '--ornament', '--ornament-color',
            '--particle-glow', '--particle-glyph', '--particle-rgb', '--sky', '--surface-rgb', '--text',
        ]);
        for (const name of THEME_NAMES) {
            expect(palette(name), name).not.toBeNull();
            expect(Object.keys(palette(name)).sort(), name).toEqual(tokens);
        }
    });

    it('have no palette for a theme that does not exist', () => {
        const named = [...css.matchAll(/data-theme="([^"]+)"/g)].map((match) => match[1]);
        expect(named.length).toBeGreaterThan(0);
        for (const name of named) {
            expect(isTheme(name), name).toBe(true);
        }
    });

    it('keep every text color readable on every stop of the sky', () => {
        for (const name of THEME_NAMES) {
            const tokens = palette(name);
            const stops = tokens['--sky'].match(/#[0-9a-f]{6}\b/g);
            expect(stops.length, name).toBeGreaterThanOrEqual(2);
            for (const token of TEXT_TOKENS) {
                expect(tokens[token], `${name} ${token}`).toMatch(/^#[0-9a-f]{6}$/);
                for (const stop of stops) {
                    expect(contrast(tokens[token], stop), `${name} ${token} on ${stop}`).toBeGreaterThanOrEqual(MIN_CONTRAST);
                }
            }
        }
    });

    it('spell the accent as the same color in both of its tokens', () => {
        for (const name of THEME_NAMES) {
            const tokens = palette(name);
            expect(tokens['--accent-rgb'], name).toBe(channels(tokens['--accent']).join(', '));
            expect(tokens['--surface-rgb'], name).toMatch(/^\d+, \d+, \d+$/);
            expect(tokens['--particle-rgb'], name).toMatch(/^\d+, \d+, \d+$/);
        }
    });

    it('give an ornament to the christmas theme and none to the plain one', () => {
        expect(palette('plain')['--ornament']).toBe('none');
        expect(palette('christmas')['--ornament']).toBe('"\\2744\\FE0E"');
        expect(palette('christmas')['--sky']).toBe('radial-gradient(ellipse at 50% 115%, #1d4a3a 0%, #10283a 45%, #0a1424 100%)');
        expect(palette('christmas')['--accent']).toBe('#ffd682');
    });
});

describe('the particles of an effect', () => {
    it('are as many as the effect counts, each within the ranges of the effect', () => {
        for (const name of THEME_NAMES.filter((theme) => theme !== DEFAULT_THEME)) {
            const { effect } = THEMES[name];
            const particles = createParticles(effect, seeded(7));
            expect(particles, name).toHaveLength(effect.count);
            for (const particle of particles) {
                const shape = effect.shapes.find((candidate) => candidate.kind === particle.kind && (candidate.glyph ?? null) === particle.glyph);
                expect(shape, `${name} ${particle.kind}`).toBeDefined();
                expect(particle.size, name).toBeGreaterThanOrEqual(shape.size[0]);
                expect(particle.size, name).toBeLessThanOrEqual(shape.size[1]);
                for (const range of RANGES) {
                    expect(particle[range], `${name} ${range}`).toBeGreaterThanOrEqual(effect[range][0]);
                    expect(particle[range], `${name} ${range}`).toBeLessThanOrEqual(effect[range][1]);
                }
                expect(particle.left, name).toBeGreaterThanOrEqual(0);
                expect(particle.left, name).toBeLessThanOrEqual(100);
                // A negative delay starts a particle midway, so the screen is filled from the first frame.
                expect(particle.delay, name).toBeLessThanOrEqual(0);
                expect(particle.delay, name).toBeGreaterThanOrEqual(-particle.duration);
                expect(particle.tilt, name).toBe(effect.tilt);
            }
        }
    });

    it('repeat with the same random numbers and differ with others', () => {
        const { effect } = THEMES.christmas;
        expect(createParticles(effect, seeded(3))).toEqual(createParticles(effect, seeded(3)));
        expect(createParticles(effect, seeded(3))).not.toEqual(createParticles(effect, seeded(4)));
    });

    it('choose a shape by its weight', () => {
        const { effect } = THEMES.christmas;
        expect(createParticles(effect, () => 0).every((particle) => particle.kind === 'dot')).toBe(true);
        expect(createParticles(effect, () => 0.999).every((particle) => particle.kind === 'glyph')).toBe(true);
        const kinds = createParticles({ ...effect, count: 400 }, seeded(11)).map((particle) => particle.kind);
        const crystals = kinds.filter((kind) => kind === 'glyph').length;
        expect(crystals).toBeGreaterThan(60);
        expect(crystals).toBeLessThan(140);
    });
});
