(() => {
    const stages = [...document.querySelectorAll('.video-stage')];
    const states = new Map();
    let apiReady = false;
    let apiLoading = false;
    const players = [];

    function loadYouTubeAPI() {
        if (window.YT && window.YT.Player) {
            apiReady = true;
            createPlayers();
            return;
        }
        if (apiLoading) return;
        apiLoading = true;
        const previousCallback = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof previousCallback === 'function') previousCallback();
            apiReady = true;
            createPlayers();
        };
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
    }

    function createPlayers() {
        if (!apiReady) return;
        stages.forEach(stage => {
            const frame = stage.querySelector('iframe.lesson-video');
            if (!frame || states.has(frame)) return;
            const overlay = stage.querySelector('.video-quiz');
            const feedback = stage.querySelector('.quiz-feedback');
            const continueButton = stage.querySelector('.quiz-continue');
            let asked = false;
            let answered = false;
            let player;
            let pollId = null;

            const resetQuiz = () => {
                asked = false;
                answered = false;
                overlay.hidden = true;
                feedback.textContent = '';
                continueButton.hidden = true;
                overlay.querySelectorAll('.quiz-options button').forEach(option => {
                    option.disabled = false;
                    option.classList.remove('answer-correct', 'answer-wrong');
                });
            };

            player = new YT.Player(frame, {
                events: {
                    onReady: () => {},
                    onStateChange: event => {
                        if (event.data === YT.PlayerState.PLAYING && !pollId) {
                            pollId = window.setInterval(() => {
                                if (!asked && player && player.getCurrentTime() >= 60) {
                                    asked = true;
                                    player.pauseVideo();
                                    overlay.hidden = false;
                                    overlay.querySelector('.quiz-options button')?.focus();
                                }
                            }, 400);
                        }
                        if (event.data === YT.PlayerState.ENDED) {
                            if (pollId) window.clearInterval(pollId);
                            pollId = null;
                            resetQuiz();
                        }
                        if (event.data === YT.PlayerState.PAUSED && pollId) {
                            // Keep the timer available when the viewer pauses manually.
                        }
                    }
                }
            });

            overlay.querySelectorAll('.quiz-options button').forEach(button => {
                button.addEventListener('click', () => {
                    if (answered) return;
                    answered = true;
                    const correct = button.dataset.correct === 'true';
                    feedback.textContent = correct
                        ? 'Jawaban benar. Bagus! Anda dapat melanjutkan video.'
                        : 'Belum tepat. Tidak apa-apa, materi dapat dipelajari kembali setelah video dilanjutkan.';
                    overlay.querySelectorAll('.quiz-options button').forEach(option => {
                        option.disabled = true;
                        if (option.dataset.correct === 'true') option.classList.add('answer-correct');
                        if (option === button && !correct) option.classList.add('answer-wrong');
                    });
                    continueButton.hidden = false;
                    continueButton.focus();
                });
            });

            continueButton.addEventListener('click', () => {
                overlay.hidden = true;
                if (player && typeof player.playVideo === 'function') player.playVideo();
            });

            states.set(frame, {
                pause: () => {
                    if (player && typeof player.pauseVideo === 'function') player.pauseVideo();
                    resetQuiz();
                },
                resetQuiz
            });
            players.push(player);
        });
    }

    document.addEventListener('amarasi:navigate', () => {
        stages.forEach(stage => {
            const frame = stage.querySelector('iframe.lesson-video');
            states.get(frame)?.pause();
        });
    });

    loadYouTubeAPI();
})();
