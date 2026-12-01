        // --- MUZICA ---
        const musicBtn = document.getElementById('music-toggle');
        const bgMusic = document.getElementById('bg-music');
        const startWhistle = document.getElementById('start-whistle');
        const goalCheer = document.getElementById('goal-cheer');
        const musicVolume = document.getElementById('music-volume');
        const musicVolumeValue = document.getElementById('music-volume-value');
        let isPlaying = false;
        let isStartingMusic = false;
        bgMusic.volume = Number(musicVolume.value) / 100;

        function playSoundEffect(audio, description) {
            audio.currentTime = 0;
            const playback = audio.play();
            if (playback) {
                playback.catch(error => {
                    if (error.name === 'NotAllowedError') {
                        console.warn(`Redarea sunetului "${description}" a fost blocată de browser.`, error);
                        return;
                    }
                    console.error(`Nu s-a putut reda sunetul "${description}".`, error);
                });
            }
        }

        function updateMusicButton(playing) {
            const label = playing ? 'Oprește muzica' : 'Pornește muzica';
            const isAudible = playing && bgMusic.volume > 0;
            musicBtn.classList.toggle('playing', isAudible);
            musicBtn.classList.toggle('muted', !isAudible);
            musicBtn.setAttribute('aria-label', label);
            musicBtn.setAttribute('aria-pressed', String(playing));
            musicBtn.title = label;
        }

        async function startMusic() {
            if (isPlaying || isStartingMusic) return;
            isStartingMusic = true;
            try {
                await bgMusic.play();
                isPlaying = true;
                updateMusicButton(true);
            } catch (error) {
                isPlaying = false;
                updateMusicButton(false);
                if (error.name !== 'NotAllowedError') {
                    console.error('Nu s-a putut reda muzica.', error);
                    alert('Nu s-a putut reda melodia. Verifică dacă fișierul audio este disponibil.');
                }
            } finally {
                isStartingMusic = false;
            }
        }

        musicVolume.addEventListener('input', () => {
            const volume = Number(musicVolume.value);
            bgMusic.volume = volume / 100;
            musicVolumeValue.textContent = `${volume}%`;
            musicVolume.setAttribute('aria-valuetext', `${volume}%`);
            updateMusicButton(isPlaying);
        });

        musicBtn.addEventListener('click', async () => {
            if (isPlaying) {
                bgMusic.pause();
                isPlaying = false;
                updateMusicButton(false);
                return;
            }

            await startMusic();
        });

