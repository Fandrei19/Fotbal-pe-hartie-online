        // --- MUSIC ---
        const musicBtn = document.getElementById('music-toggle');
        const bgMusic = document.getElementById('bg-music');
        const startWhistle = document.getElementById('start-whistle');
        const goalCheer = document.getElementById('goal-cheer');
        const messageSound = document.getElementById('message-sound');
        const drawSound = document.getElementById('draw-sound');
        const turnSound = document.getElementById('turn-sound');
        const musicVolume = document.getElementById('music-volume');
        const musicVolumeValue = document.getElementById('music-volume-value');
        let isPlaying = false;
        let isStartingMusic = false;
        let musicAudioContext = null;
        let musicGainNode = null;
        bgMusic.volume = Number(musicVolume.value) / 100;

        function supportsNativeVolumeControl() {
            const originalVolume = bgMusic.volume;
            const testVolume = originalVolume === 0.25 ? 0.75 : 0.25;
            bgMusic.volume = testVolume;
            const isSupported = Math.abs(bgMusic.volume - testVolume) < 0.001;
            bgMusic.volume = originalVolume;
            return isSupported;
        }

        const nativeVolumeControl = supportsNativeVolumeControl();

        function setupMusicVolumeControl() {
            const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextConstructor) return;

            musicAudioContext = new AudioContextConstructor();
            const source = musicAudioContext.createMediaElementSource(bgMusic);
            musicGainNode = musicAudioContext.createGain();
            musicGainNode.gain.value = Number(musicVolume.value) / 100;
            source.connect(musicGainNode);
            musicGainNode.connect(musicAudioContext.destination);
            bgMusic.volume = 1;
        }

        function setMusicVolume(volume) {
            if (musicGainNode) {
                musicGainNode.gain.setTargetAtTime(volume, musicAudioContext.currentTime, 0.015);
            } else {
                bgMusic.volume = volume;
            }
        }

        function playSoundEffect(audio, description) {
            audio.currentTime = 0;
            const playback = audio.play();
            if (playback) {
                playback.catch(error => {
                    if (error.name === 'NotAllowedError') {
                        console.warn(`The browser blocked the "${description}" sound.`, error);
                        return;
                    }
                    console.error(`Could not play the "${description}" sound.`, error);
                });
            }
        }

        function updateMusicButton(playing) {
            const label = playing ? 'Pause music' : 'Play music';
            const isAudible = playing && Number(musicVolume.value) > 0;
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
                if (!nativeVolumeControl && !musicGainNode) setupMusicVolumeControl();
                const resumeAudioContext = musicAudioContext && musicAudioContext.state !== 'running'
                    ? musicAudioContext.resume()
                    : Promise.resolve();
                await Promise.all([resumeAudioContext, bgMusic.play()]);
                isPlaying = true;
                updateMusicButton(true);
            } catch (error) {
                bgMusic.pause();
                isPlaying = false;
                updateMusicButton(false);
                if (error.name !== 'NotAllowedError') {
                    console.error('Could not play the music.', error);
                    alert('Could not play the music. Check that the audio file is available.');
                }
            } finally {
                isStartingMusic = false;
            }
        }

        musicVolume.addEventListener('input', () => {
            const volume = Number(musicVolume.value);
            setMusicVolume(volume / 100);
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

