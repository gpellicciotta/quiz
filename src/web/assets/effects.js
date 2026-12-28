// Shows a theme on a page: its palette, and its effect of sparse, decorative particles behind the content.

import { createParticles, DEFAULT_THEME, isTheme, THEMES } from './themes.js';

const LAYER_CLASS = 'effect-layer';

let applied = null;

function createParticle(particle) {
    const node = document.createElement('span');
    node.className = `particle particle-${particle.kind}`;
    node.style.setProperty('--particle-size', `${particle.size.toFixed(1)}px`);
    node.style.setProperty('--particle-sway', `${particle.sway.toFixed(0)}px`);
    node.style.setProperty('--particle-sway-duration', `${particle.swayDuration.toFixed(1)}s`);
    node.style.setProperty('--particle-tilt', `${particle.tilt}deg`);
    node.style.left = `${particle.left.toFixed(2)}%`;
    node.style.opacity = particle.opacity.toFixed(2);
    node.style.animationDuration = `${particle.duration.toFixed(1)}s`;
    node.style.animationDelay = `${particle.delay.toFixed(1)}s`;

    const shape = document.createElement('span');
    shape.className = 'particle-shape';
    shape.textContent = particle.glyph ?? '';
    node.append(shape);
    return node;
}

function createLayer(effect) {
    const layer = document.createElement('div');
    layer.className = `${LAYER_CLASS} effect-${effect.direction}`;
    layer.setAttribute('aria-hidden', 'true');
    layer.append(...createParticles(effect).map(createParticle));
    return layer;
}

/**
 * Applies a theme to the page; an unknown name gives the default theme.
 * The palette follows the data-theme attribute.
 * The effect shows only on a page whose body has the data-effects attribute, and never with reduced motion.
 * @param {string} name a theme name, as the server sends it in every view
 */
export function applyTheme(name) {
    const theme = isTheme(name) ? name : DEFAULT_THEME;
    if (theme === applied) {
        return;
    }
    applied = theme;
    document.documentElement.dataset.theme = theme;
    document.querySelector(`.${LAYER_CLASS}`)?.remove();

    const { effect } = THEMES[theme];
    if (!effect || !document.body.hasAttribute('data-effects')) {
        return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }
    // As the first child of the body, the layer paints below the slides.
    document.body.prepend(createLayer(effect));
}

// The server puts the theme of the game in the data-theme attribute of every page.
applyTheme(document.documentElement.dataset.theme);
