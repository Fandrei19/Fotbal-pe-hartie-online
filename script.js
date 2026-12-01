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

        // --- GLOBAL VARS ---
        let peer = null;
        let conn = null;
        let myPlayerIndex = 0;

        let myName = "Eu";
        let opponentName = "Adversar";
        let p1NameDisplay = "P1";
        let p2NameDisplay = "P2";

        // Scor
        let scoreP1 = 0;
        let scoreP2 = 0;

        let myVoteRematch = false;
        let opVoteRematch = false;

        const peerConfig = {
            debug: 1,
            config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun4.l.google.com:19302' }] }
        };
        const maxGameCodeAttempts = 8;

        function generateGameCode() {
            return Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        }

        window.onload = function() {
            resizeCanvas();
            resizeConfettiCanvas();
            window.addEventListener('resize', () => {
                resizeCanvas();
                resizeConfettiCanvas();
            });
            const urlParams = new URLSearchParams(window.location.search);
            const gameId = urlParams.get('game');
            if (gameId) {
                document.getElementById('host-panel').style.display = 'none';
                document.getElementById('manual-join').style.display = 'none';
                const btn = document.getElementById('btn-join');
                btn.innerText = "Intră în Joc";
                btn.onclick = function() { joinGameAuto(gameId); };
                document.getElementById('manual-join').style.display = 'block';
                document.getElementById('remote-id-input').style.display = 'none';
            }
        };

        function getMyName() { const val = document.getElementById('username').value.trim(); return val || "Jucător"; }

        function createGame() {
            myPlayerIndex = 1;
            myName = getMyName();
            startMusic();
            document.getElementById('error-msg').style.display = 'none';
            document.getElementById('btn-create').disabled = true;
            document.getElementById('loading-host').style.display = 'block';
            document.getElementById('username').disabled = true;
            const createPeer = (attempt) => {
                const hostPeer = new Peer(generateGameCode(), peerConfig);
                peer = hostPeer;
                hostPeer.on('open', (id) => {
                    if (peer !== hostPeer) return;
                    document.getElementById('loading-host').style.display = 'none';
                    document.getElementById('share-link-box').style.display = 'block';
                    document.getElementById('game-code').innerText = id;
                    const link = `${window.location.href.split('?')[0]}?game=${id}`;
                    document.getElementById('final-link').innerText = link;
                    document.getElementById('manual-join').style.display = 'none';
                });
                hostPeer.on('connection', (c) => {
                    if (peer !== hostPeer) return;
                    conn = c;
                    setupConnection();
                });
                hostPeer.on('error', (err) => {
                    if (peer !== hostPeer) return;
                    if (err.type === 'unavailable-id' && attempt < maxGameCodeAttempts) {
                        hostPeer.destroy();
                        createPeer(attempt + 1);
                        return;
                    }
                    showError(err.type === 'unavailable-id' ? 'game-code-unavailable' : err.type);
                });
            };
            createPeer(1);
        }

        function joinGameManual() {
            myName = getMyName();
            const id = document.getElementById('remote-id-input').value.trim();
            if (!id) {
                showError('empty-code');
                return;
            }
            if (!/^\d{4}$/.test(id)) {
                showError('invalid-game-code');
                return;
            }
            joinGameAuto(id);
        }

        function joinGameAuto(hostId) {
            myPlayerIndex = 2;
            myName = getMyName();
            startMusic();
            document.getElementById('error-msg').style.display = 'none';
            document.getElementById('loading').style.display = 'block';
            document.getElementById('btn-join').disabled = true;
            document.getElementById('username').disabled = true;
            const joiningPeer = new Peer(null, peerConfig);
            peer = joiningPeer;
            joiningPeer.on('open', () => {
                conn = joiningPeer.connect(hostId, { reliable: true });
                setupConnection();
            });
            joiningPeer.on('error', (err) => showError(err.type));
        }

        function setupConnection() {
            conn.on('open', () => {
                conn.send({ type: 'name', name: myName });
                startGameOnline();
            });
            conn.on('data', (data) => {
                if (data.type === 'move') processMove(data.x, data.y, false);
                if (data.type === 'name') {
                    const player1Name = myPlayerIndex === 1 ? myName : data.name;
                    const player2Name = myPlayerIndex === 2 ? myName : data.name;
                    const duplicateName = player1Name.trim().toLowerCase() === player2Name.trim().toLowerCase();
                    p1NameDisplay = player1Name;
                    p2NameDisplay = duplicateName ? `${player2Name} (2)` : player2Name;
                    myName = myPlayerIndex === 1 ? p1NameDisplay : p2NameDisplay;
                    opponentName = myPlayerIndex === 1 ? p2NameDisplay : p1NameDisplay;
                    updateScoreUI();
                    updateUI();
                    draw();
                }
                if (data.type === 'rematch_req') {
                    opVoteRematch = true;
                    document.getElementById('rematch-status').innerText = `${opponentName} vrea revanșă!`;
                    checkRematchStart();
                }
                if (data.type === 'chat') {
                    receiveChat(data.msg);
                }
            });
            conn.on('close', () => { alert("Adversarul s-a deconectat!"); location.href = location.pathname; });
        }

        function showError(type) {
            const messages = {
                'empty-code': 'Introdu codul jocului primit de la gazdă.',
                'invalid-game-code': 'Codul jocului trebuie să conțină exact 4 cifre.',
                'game-code-unavailable': 'Nu am găsit un cod liber. Apasă din nou pentru a genera altul.',
                'peer-unavailable': 'Jocul nu mai este disponibil. Cere gazdei să genereze un link nou și să păstreze pagina deschisă până te conectezi.',
                'network': 'Conexiunea la serverul de joc a fost întreruptă. Verifică internetul și încearcă din nou.',
                'server-error': 'Serverul de joc a întâmpinat o eroare. Încearcă din nou peste puțin timp.'
            };
            const errorEl = document.getElementById('error-msg');
            errorEl.style.display = 'block';
            errorEl.innerText = messages[type] || `Eroare de conexiune: ${type}`;
            document.getElementById('loading').style.display = 'none';
            document.getElementById('loading-host').style.display = 'none';
            document.getElementById('btn-create').disabled = false;
            document.getElementById('btn-join').disabled = false;
            document.getElementById('username').disabled = false;
        }

        function startGameOnline() {
            document.getElementById('connection-screen').style.display = 'none';
            document.getElementById('game-container').style.display = 'flex';
            document.getElementById('scoreboard').style.display = 'flex';
            document.getElementById('chat-btn').style.display = 'block';

            if (myPlayerIndex === 1) { p1NameDisplay = myName; p2NameDisplay = "Așteptare..."; }
            else { p2NameDisplay = myName; p1NameDisplay = "Așteptare..."; }

            updateScoreUI();

            const roleEl = document.getElementById('my-role');
            if (myPlayerIndex === 1) { roleEl.innerText = "Tu ești ROȘU (Ataci JOS)"; roleEl.style.color = "#e74c3c"; }
            else { roleEl.innerText = "Tu ești ALBASTRU (Ataci SUS)"; roleEl.style.color = "#3498db"; }

            setTimeout(resizeCanvas, 100);
            resetBoard();
        }

        function updateScoreUI() {
            document.getElementById('score-p1-display').innerText = `${p1NameDisplay}: ${scoreP1}`;
            document.getElementById('score-p2-display').innerText = `${p2NameDisplay}: ${scoreP2}`;
        }

        // --- CHAT SYSTEM ---
        function toggleChat() {
            const win = document.getElementById('chat-window');
            const btn = document.getElementById('chat-btn');
            if (win.style.display === 'flex') {
                win.style.display = 'none';
                btn.setAttribute('aria-expanded', 'false');
            } else {
                win.style.display = 'flex';
                btn.setAttribute('aria-expanded', 'true');
                btn.classList.remove('has-new');
                const msgs = document.getElementById('chat-messages');
                msgs.scrollTop = msgs.scrollHeight;
            }
        }

        function sendChat() {
            const input = document.getElementById('chat-input');
            const msg = input.value.trim();
            if (!msg) return;
            addChatMessage(msg, true);
            if (conn && conn.open) conn.send({ type: 'chat', msg: msg });
            input.value = "";
        }

        document.getElementById('chat-input').addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && !event.isComposing) {
                event.preventDefault();
                sendChat();
            }
        });

        function receiveChat(msg) {
            addChatMessage(msg, false);
            const win = document.getElementById('chat-window');
            if (win.style.display === 'none' || win.style.display === '') {
                document.getElementById('chat-btn').classList.add('has-new');
            }
        }

        function addChatMessage(text, isMe) {
            const div = document.createElement('div');
            div.className = isMe ? 'msg msg-me' : 'msg msg-op';
            div.innerText = text;
            const container = document.getElementById('chat-messages');
            container.appendChild(div);
            container.scrollTop = container.scrollHeight;
        }

        // --- GAME LOGIC ---
        function requestRematch() {
            myVoteRematch = true;
            document.getElementById('btn-rematch').disabled = true;
            document.getElementById('rematch-status').innerText = "Ai cerut revanșă. Așteaptă...";
            if (conn && conn.open) conn.send({ type: 'rematch_req' });
            checkRematchStart();
        }

        function checkRematchStart() {
            if (myVoteRematch && opVoteRematch) resetBoard();
        }

        function sendMove(gx, gy) { if (conn && conn.open) conn.send({ type: 'move', x: gx, y: gy }); }

        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const confettiCanvas = document.getElementById('confetti-canvas');
        const confettiCtx = confettiCanvas.getContext('2d');
        const statusEl = document.getElementById('status');
        const msgEl = document.getElementById('message');
        const confettiColors = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#f39c12'];
        let confettiParticles = [];
        let confettiAnimationFrame = null;

        let cellSize = 40; let offsetX = 20; let offsetY = 40;
        const gridW = 8; const gridH = 10;
        const ORIGINAL_LOGICAL_WIDTH = 360; const ORIGINAL_LOGICAL_HEIGHT = 560;
        const TARGET_ASPECT_RATIO = ORIGINAL_LOGICAL_WIDTH / ORIGINAL_LOGICAL_HEIGHT;

        let currentPlayer = 1;
        let nextRoundStarter = 1;
        let currentPos = { x: 4, y: 6 };
        let visitedEdges = new Set();
        let visitedNodes = new Set();
        let gameOver = false;

        function resizeCanvas() {
            const container = document.getElementById('canvas-wrapper');
            if (!container) return;
            const availW = container.clientWidth; const availH = container.clientHeight;
            if (availW === 0 || availH === 0) return;
            const ratio = availW / availH;
            let finalW, finalH;
            if (ratio > TARGET_ASPECT_RATIO) { finalH = availH; finalW = finalH * TARGET_ASPECT_RATIO; }
            else { finalW = availW; finalH = finalW / TARGET_ASPECT_RATIO; }
            canvas.width = finalW; canvas.height = finalH;
            const scaleFactor = finalW / ORIGINAL_LOGICAL_WIDTH;
            cellSize = 40 * scaleFactor; offsetX = 20 * scaleFactor; offsetY = 40 * scaleFactor;
            draw();
        }

        function resizeConfettiCanvas() {
            const pixelRatio = window.devicePixelRatio || 1;
            confettiCanvas.width = Math.round(window.innerWidth * pixelRatio);
            confettiCanvas.height = Math.round(window.innerHeight * pixelRatio);
            confettiCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        }

        function startGoalConfetti() {
            const rect = canvas.getBoundingClientRect();
            const goal = gridToPixel(currentPos.x, currentPos.y);
            const originX = rect.left + goal.x * (rect.width / canvas.width);
            const originY = rect.top + goal.y * (rect.height / canvas.height);

            confettiParticles = Array.from({ length: 140 }, () => {
                const angle = Math.random() * Math.PI * 2;
                const speed = 3 + Math.random() * 6;
                return {
                    x: originX,
                    y: originY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 2.5,
                    rotation: Math.random() * Math.PI * 2,
                    rotationSpeed: (Math.random() - 0.5) * 0.24,
                    width: 3 + Math.random() * 4,
                    height: 5 + Math.random() * 7,
                    color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
                    life: 110 + Math.random() * 60
                };
            });

            if (confettiAnimationFrame === null) {
                confettiAnimationFrame = requestAnimationFrame(animateConfetti);
            }
        }

        function animateConfetti() {
            confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            const remainingParticles = [];

            confettiParticles.forEach(particle => {
                particle.vx *= 0.992;
                particle.vy += 0.12;
                particle.x += particle.vx;
                particle.y += particle.vy;
                particle.rotation += particle.rotationSpeed;
                particle.life--;

                if (particle.life <= 0 || particle.y > window.innerHeight + 20 ||
                    particle.x < -20 || particle.x > window.innerWidth + 20) return;

                confettiCtx.save();
                confettiCtx.globalAlpha = Math.min(1, particle.life / 18);
                confettiCtx.translate(particle.x, particle.y);
                confettiCtx.rotate(particle.rotation);
                confettiCtx.fillStyle = particle.color;
                confettiCtx.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height);
                confettiCtx.restore();
                remainingParticles.push(particle);
            });

            confettiParticles = remainingParticles;
            if (confettiParticles.length) {
                confettiAnimationFrame = requestAnimationFrame(animateConfetti);
            } else {
                confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
                confettiAnimationFrame = null;
            }
        }

        function addSolidEdge(x1, y1, x2, y2) { visitedEdges.add(`${x1},${y1}-${x2},${y2}`); visitedEdges.add(`${x2},${y2}-${x1},${y1}`); }

        function initBoundaries() {
            for (let x = 0; x <= gridW; x++) {
                if (x !== 4) visitedNodes.add(`${x},1`); if (x !== 4) visitedNodes.add(`${x},11`);
                for (let y = 1; y <= 11; y++) { if (x === 0 || x === gridW) visitedNodes.add(`${x},${y}`); }
            }
            for (let y = 1; y < 11; y++) { addSolidEdge(0, y, 0, y+1); addSolidEdge(gridW, y, gridW, y+1); }
            for (let x = 0; x < 3; x++) addSolidEdge(x, 1, x+1, 1);
            for (let x = 5; x < 8; x++) addSolidEdge(x, 1, x+1, 1);
            for (let x = 0; x < 3; x++) addSolidEdge(x, 11, x+1, 11);
            for (let x = 5; x < 8; x++) addSolidEdge(x, 11, x+1, 11);
        }

        function resetBoard() {
            currentPlayer = nextRoundStarter; currentPos = { x: 4, y: 6 };
            visitedEdges.clear(); visitedNodes.clear();
            initBoundaries(); visitedNodes.add(`${currentPos.x},${currentPos.y}`);
            gameOver = false; myVoteRematch = false; opVoteRematch = false;
            document.getElementById('rematch-area').style.display = 'none';
            document.getElementById('btn-rematch').disabled = false;
            document.getElementById('rematch-status').innerText = "Meci terminat!";
            msgEl.innerText = "";
            updateUI(); resizeCanvas();
            playSoundEffect(startWhistle, 'fluierul de start');
        }

        function getMousePos(evt) {
            const rect = canvas.getBoundingClientRect();
            const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
            const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
            return { x: clientX - rect.left, y: clientY - rect.top };
        }

        function gridToPixel(gx, gy) { return { x: (gx * cellSize) + offsetX, y: (gy * cellSize) + offsetY }; }
        function pixelToGrid(px, py) { return { x: Math.round((px - offsetX) / cellSize), y: Math.round((py - offsetY) / cellSize) }; }

        function drawFootball(x, y, radius) {
            const drawPentagon = (centerX, centerY, size, rotation) => {
                ctx.beginPath();
                for (let i = 0; i < 5; i++) {
                    const angle = rotation + (i * Math.PI * 2 / 5);
                    const px = centerX + Math.cos(angle) * size;
                    const py = centerY + Math.sin(angle) * size;
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.fill();
            };

            ctx.beginPath();
            ctx.ellipse(x, y + radius * 0.16, radius * 0.88, radius * 0.72, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(24, 39, 52, 0.18)';
            ctx.fill();

            const gradient = ctx.createRadialGradient(
                x - radius * 0.35, y - radius * 0.4, radius * 0.05,
                x, y, radius
            );
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.65, '#f3f5f6');
            gradient.addColorStop(1, '#c2cbd2');

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();

            ctx.save();
            ctx.beginPath();
            ctx.arc(x, y, radius * 0.96, 0, Math.PI * 2);
            ctx.clip();

            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const angle = -Math.PI / 2 + (i * Math.PI * 2 / 5);
                ctx.moveTo(x + Math.cos(angle) * radius * 0.3, y + Math.sin(angle) * radius * 0.3);
                ctx.lineTo(x + Math.cos(angle) * radius * 0.98, y + Math.sin(angle) * radius * 0.98);
            }
            ctx.strokeStyle = '#59656e';
            ctx.lineWidth = Math.max(0.7, radius * 0.07);
            ctx.stroke();

            ctx.fillStyle = '#202a31';
            drawPentagon(x, y, radius * 0.3, -Math.PI / 2);
            for (let i = 0; i < 5; i++) {
                const angle = -Math.PI / 2 + (i * Math.PI * 2 / 5) + Math.PI / 5;
                drawPentagon(
                    x + Math.cos(angle) * radius * 0.72,
                    y + Math.sin(angle) * radius * 0.72,
                    radius * 0.23,
                    angle
                );
            }
            ctx.restore();

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(34, 48, 58, 0.8)';
            ctx.lineWidth = Math.max(0.8, radius * 0.09);
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(x - radius * 0.32, y - radius * 0.42, radius * 0.12, radius * 0.06, -Math.PI / 4, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.fill();
        }

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Numele la porți
            ctx.font = `bold ${14 * (cellSize/40)}px Arial`;
            ctx.textAlign = "center";

            ctx.fillStyle = "#e74c3c";
            const topGatePos = gridToPixel(4, 0);
            ctx.fillText(p1NameDisplay, topGatePos.x, topGatePos.y - (5 * (cellSize/40)));

            ctx.fillStyle = "#3498db";
            const botGatePos = gridToPixel(4, 12);
            ctx.fillText(p2NameDisplay, botGatePos.x, botGatePos.y + (15 * (cellSize/40)));

            // Grila
            const scale = cellSize / 40;
            ctx.beginPath(); ctx.strokeStyle = '#c4ced8'; ctx.lineWidth = Math.max(1.25, 1.5 * scale);
            for (let i = 0; i <= 8; i++) { const s = gridToPixel(i, 0); const e = gridToPixel(i, 12); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); }
            for (let i = 0; i <= 12; i++) { const s = gridToPixel(0, i); const e = gridToPixel(8, i); ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); }
            ctx.stroke();

            // Contur
            ctx.beginPath(); ctx.strokeStyle = '#293848'; ctx.lineWidth = Math.max(2.5, 3.5 * scale);
            const tl = gridToPixel(0, 1); const bl = gridToPixel(0, 11);
            const tr = gridToPixel(8, 1); const br = gridToPixel(8, 11);
            const gL = gridToPixel(3,0).x; const gR = gridToPixel(5,0).x;
            ctx.moveTo(tl.x, tl.y); ctx.lineTo(bl.x, bl.y); ctx.moveTo(tr.x, tr.y); ctx.lineTo(br.x, br.y);
            ctx.moveTo(tl.x, tl.y); ctx.lineTo(gL, tl.y); ctx.moveTo(gR, tr.y); ctx.lineTo(tr.x, tr.y);
            ctx.moveTo(bl.x, bl.y); ctx.lineTo(gL, bl.y); ctx.moveTo(gR, br.y); ctx.lineTo(br.x, br.y);
            ctx.stroke();

            ctx.fillStyle = 'rgba(231, 76, 60, 0.15)'; ctx.fillRect(gL, gridToPixel(0,0).y, 2*cellSize, cellSize); ctx.strokeRect(gL, gridToPixel(0,0).y, 2*cellSize, cellSize);
            ctx.fillStyle = 'rgba(52, 152, 219, 0.15)'; ctx.fillRect(gL, gridToPixel(0,11).y, 2*cellSize, cellSize); ctx.strokeRect(gL, gridToPixel(0,11).y, 2*cellSize, cellSize);

            visitedEdges.forEach(k => {
                const p = k.split('-'); const p1 = p[0].split(','); const p2 = p[1].split(',');
                const s = gridToPixel(p1[0], p1[1]); const e = gridToPixel(p2[0], p2[1]);
                ctx.beginPath(); ctx.strokeStyle = '#263849'; ctx.lineWidth = Math.max(1.75, 2.4 * scale); ctx.lineCap='round';
                ctx.moveTo(s.x, s.y); ctx.lineTo(e.x, e.y); ctx.stroke();
            });

            const b = gridToPixel(currentPos.x, currentPos.y);
            drawFootball(b.x, b.y, Math.max(7, 9.5 * scale));
        }

        function isValidMove(nx, ny) {
            const dx = Math.abs(nx - currentPos.x); const dy = Math.abs(ny - currentPos.y);
            if (dx > 1 || dy > 1 || (dx === 0 && dy === 0)) return false;
            if (ny < 0 || ny > 12 || nx < 0 || nx > 8) return false;
            if ((ny === 0 || ny === 12) && (nx < 3 || nx > 5)) return false;
            if (ny === 1 && (nx < 0 || nx > 8)) return false; if (ny === 11 && (nx < 0 || nx > 8)) return false;
            const e1 = `${currentPos.x},${currentPos.y}-${nx},${ny}`; const e2 = `${nx},${ny}-${currentPos.x},${currentPos.y}`;
            if (visitedEdges.has(e1) || visitedEdges.has(e2)) return false;
            if (nx === 0 && currentPos.x === 0) return false; if (nx === 8 && currentPos.x === 8) return false;
            return true;
        }

        function checkBlocked() {
            for (let dx = -1; dx <= 1; dx++) { for (let dy = -1; dy <= 1; dy++) { if (dx===0 && dy===0) continue; if (isValidMove(currentPos.x+dx, currentPos.y+dy)) return false; } }
            return true;
        }

        function processMove(gx, gy, isMyInput) {
            if (isValidMove(gx, gy)) {
                if (isMyInput) sendMove(gx, gy);
                const edge = `${currentPos.x},${currentPos.y}-${gx},${gy}`; visitedEdges.add(edge);
                const targetKey = `${gx},${gy}`; const isBounce = visitedNodes.has(targetKey);
                currentPos = {x: gx, y: gy}; visitedNodes.add(targetKey);
                draw();

                if (currentPos.y === 0) { endGame(2, "Albastru"); return; }
                if (currentPos.y === 12) { endGame(1, "Roșu"); return; }
                if (checkBlocked()) {
                    const winId = currentPlayer === 1 ? 2 : 1;
                    endGame(winId, winId === 1 ? "Roșu" : "Albastru", true);
                    return;
                }

                if (isBounce) { msgEl.innerText = "Ricoșeu! Încă o mutare!"; msgEl.style.color = "#d35400"; }
                else { currentPlayer = currentPlayer === 1 ? 2 : 1; msgEl.innerText = ""; updateUI(); }
            }
        }

        function handleInput(e) {
            if (gameOver) return; if (currentPlayer !== myPlayerIndex) return;
            if (e.type === 'touchstart') { e.preventDefault(); }
            const pos = getMousePos(e); const gridPos = pixelToGrid(pos.x, pos.y);
            processMove(gridPos.x, gridPos.y, true);
        }

        function endGame(winnerId, colorName, isBlock = false) {
            gameOver = true;
            nextRoundStarter = winnerId === 1 ? 2 : 1;
            if (winnerId === 1) scoreP1++; else scoreP2++;
            updateScoreUI();
            if (!isBlock) {
                playSoundEffect(goalCheer, 'aplauzele de la gol');
                startGoalConfetti();
            }

            const winName = winnerId === 1 ? p1NameDisplay : p2NameDisplay;
            statusEl.innerText = isBlock ? `BLOCAJ! ${winName} Câștigă!` : `GOL! ${winName} Câștigă!`;
            statusEl.className = "win-text";
            msgEl.innerText = "Meci terminat.";
            document.getElementById('rematch-area').style.display = 'block';
        }

        function updateUI() {
            if(gameOver) return;
            const turnName = currentPlayer === myPlayerIndex ? myName : opponentName;
            statusEl.innerText = `Rândul lui: ${turnName}`;
            statusEl.className = currentPlayer === 1 ? 'p1-text' : 'p2-text';
            if (currentPlayer === myPlayerIndex) {
                msgEl.innerText = "E rândul tău!"; msgEl.style.color = "#27ae60";
                // CURSOR NEGRU AICI
                canvas.style.cursor = "url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path d=\"M12 2v20M2 12h20\" stroke=\"%23000000\" stroke-width=\"3\"/></svg>') 12 12, crosshair";
            } else {
                msgEl.innerText = "Așteaptă adversarul..."; msgEl.style.color = "#7f8c8d"; canvas.style.cursor = "not-allowed";
            }
        }

        canvas.addEventListener('mousedown', handleInput);
        canvas.addEventListener('touchstart', handleInput, {passive: false});
