<script>
    (function() {
        // Sparse, decorative snowfall drawn behind the slide content.
        const FLAKE_COUNT = 36;
        const CRYSTAL_RATIO = 0.25; // share of flakes drawn as a crystal glyph instead of a soft dot

        function random(min, max) {
            return min + Math.random() * (max - min);
        }

        function createFlake() {
            const flake = document.createElement('span');
            const isCrystal = Math.random() < CRYSTAL_RATIO;
            flake.className = isCrystal ? 'snowflake snowflake-crystal' : 'snowflake snowflake-dot';

            const size = isCrystal ? random(14, 30) : random(4, 11);
            const duration = random(12, 28);
            flake.style.setProperty('--flake-size', size.toFixed(1) + 'px');
            flake.style.setProperty('--flake-sway', random(15, 60).toFixed(0) + 'px');
            flake.style.setProperty('--flake-sway-duration', random(3, 7).toFixed(1) + 's');
            flake.style.left = random(0, 100).toFixed(2) + '%';
            flake.style.opacity = random(0.25, 0.8).toFixed(2);
            flake.style.animationDuration = duration.toFixed(1) + 's';
            // A negative delay starts each flake mid-fall, so the sky is filled from the first frame.
            flake.style.animationDelay = (-random(0, duration)).toFixed(1) + 's';

            const shape = document.createElement('span');
            shape.className = 'snowflake-shape';
            if (isCrystal) {
                // U+FE0E forces the monochrome text glyph instead of a color emoji.
                shape.textContent = '\u2744\uFE0E';
            }
            flake.appendChild(shape);
            return flake;
        }

        function startSnow() {
            if (document.querySelector('.snow-layer')) {
                return;
            }
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                return;
            }

            const layer = document.createElement('div');
            layer.className = 'snow-layer';
            layer.setAttribute('aria-hidden', 'true');
            for (let i = 0; i < FLAKE_COUNT; i++) {
                layer.appendChild(createFlake());
            }
            // As the first child of the body, the layer paints below the slides.
            document.body.insertBefore(layer, document.body.firstChild);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startSnow);
        }
        else {
            startSnow();
        }
    })();
</script>
