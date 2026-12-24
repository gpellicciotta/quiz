<script>
    (function() {
        // This function handles the reveal/unreveal logic on double-click
        function toggleAnswers(event) {
            const currentSlide = Reveal.getCurrentSlide();

            // Make sure we are on a question slide, otherwise do nothing
            if (!currentSlide || !currentSlide.querySelector('.answer-grid')) {
                return;
            }

            const answerBoxes = currentSlide.querySelectorAll('.answer-box');
            if (answerBoxes.length === 0) {
                return;
            }

            // Check if the answers are already revealed by inspecting the first box
            const isAlreadyRevealed = answerBoxes[0].classList.contains('revealed');

            if (isAlreadyRevealed) {
                // If they are revealed, hide them all by removing the classes
                answerBoxes.forEach(box => {
                    box.classList.remove('revealed', 'incorrect');
                });
            } else {
                // If they are not revealed, show the answers by adding the classes
                answerBoxes.forEach(box => {
                    box.classList.add('revealed');
                    if (!box.classList.contains('correct')) {
                        box.classList.add('incorrect');
                    }
                });
            }
        }

    // Wait for reveal.js to be ready before attaching the event listener
    Reveal.on('ready', event => {
        const revealContainer = document.querySelector('.reveal .slides');
        if (revealContainer) {
          // Attach a single event listener to the slides container
          revealContainer.addEventListener('dblclick', toggleAnswers);
        }
    });

})();
</script>