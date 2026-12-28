// The visual themes of the three screens.
// A theme has a palette in theme.css and an optional effect: sparse particles that drift behind the content.
// This module touches no DOM, so the server and the tests load it too.

export const DEFAULT_THEME = 'plain';

/**
 * An effect is data: `count` particles drift 'down' or 'up'.
 * A range is [lowest, highest]: `duration` and `swayDuration` in seconds, `sway` in px, `opacity` from 0 to 1.
 * `tilt` is the angle in degrees that a particle leans to either side while it sways.
 * Each shape has a `weight`, its share of the particles, and a `size` range in px.
 * A 'dot' is a soft disc and a 'ring' a bubble, both in the particle color of the palette.
 * A 'glyph' is a text symbol in the glyph color of the palette, and an 'emoji' keeps its own colors.
 */
export const THEMES = {
    plain: { effect: null },
    christmas: {
        effect: {
            count: 36,
            direction: 'down',
            duration: [12, 28],
            sway: [15, 60],
            swayDuration: [3, 7],
            opacity: [0.25, 0.8],
            tilt: 25,
            shapes: [
                { kind: 'dot', weight: 3, size: [4, 11] },
                // U+FE0E forces the monochrome text glyph instead of a color emoji.
                { kind: 'glyph', glyph: '\u2744\uFE0E', weight: 1, size: [14, 30] },
            ],
        },
    },
    autumn: {
        effect: {
            count: 22,
            direction: 'down',
            duration: [10, 22],
            sway: [30, 90],
            swayDuration: [2.5, 5],
            opacity: [0.45, 0.9],
            tilt: 55,
            shapes: [
                { kind: 'emoji', glyph: '\u{1F342}', weight: 2, size: [16, 30] },
                { kind: 'emoji', glyph: '\u{1F341}', weight: 1, size: [16, 28] },
            ],
        },
    },
    spring: {
        effect: {
            count: 28,
            direction: 'down',
            duration: [11, 24],
            sway: [25, 80],
            swayDuration: [3, 6],
            opacity: [0.4, 0.9],
            tilt: 40,
            shapes: [
                { kind: 'dot', weight: 2, size: [5, 10] },
                { kind: 'emoji', glyph: '\u{1F338}', weight: 1, size: [14, 26] },
            ],
        },
    },
    valentine: {
        effect: {
            count: 26,
            direction: 'up',
            duration: [11, 24],
            sway: [10, 40],
            swayDuration: [3, 6],
            opacity: [0.25, 0.75],
            tilt: 15,
            shapes: [
                { kind: 'glyph', glyph: '\u2665\uFE0E', weight: 1, size: [12, 30] },
            ],
        },
    },
    underwater: {
        effect: {
            count: 30,
            direction: 'up',
            duration: [9, 20],
            sway: [6, 28],
            swayDuration: [2, 5],
            opacity: [0.3, 0.8],
            tilt: 0,
            shapes: [
                { kind: 'ring', weight: 1, size: [6, 26] },
            ],
        },
    },
};

export const THEME_NAMES = Object.keys(THEMES);

/** Tells whether a value is the name of a theme. */
export function isTheme(name) {
    return typeof name === 'string' && Object.hasOwn(THEMES, name);
}

function between([lowest, highest], random) {
    return lowest + random() * (highest - lowest);
}

function pickShape(shapes, random) {
    const total = shapes.reduce((sum, shape) => sum + shape.weight, 0);
    let rest = random() * total;
    for (const shape of shapes) {
        rest -= shape.weight;
        if (rest < 0) {
            return shape;
        }
    }
    return shapes.at(-1);
}

/**
 * Describes the particles of an effect as plain data, for the page to draw.
 * @param {object} effect an effect of THEMES
 * @param {() => number} [random] gives numbers from 0 up to 1
 * @returns {object[]} per particle its kind, glyph, size in px, left in percent, opacity, and timing in seconds
 */
export function createParticles(effect, random = Math.random) {
    return Array.from({ length: effect.count }, () => {
        const shape = pickShape(effect.shapes, random);
        const duration = between(effect.duration, random);
        return {
            kind: shape.kind,
            glyph: shape.glyph ?? null,
            size: between(shape.size, random),
            left: random() * 100,
            opacity: between(effect.opacity, random),
            duration,
            // A negative delay starts each particle midway, so the screen is filled from the first frame.
            delay: -random() * duration,
            sway: between(effect.sway, random),
            swayDuration: between(effect.swayDuration, random),
            tilt: effect.tilt,
        };
    });
}
