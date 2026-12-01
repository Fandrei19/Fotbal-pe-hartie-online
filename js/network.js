        // --- GLOBAL VARS ---
        let peer = null;
        let conn = null;
        let myPlayerIndex = 0;

        let myName = "You";
        let opponentName = "Opponent";
        let p1NameDisplay = "Player 1";
        let p2NameDisplay = "Player 2";

        // Scores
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
                btn.innerText = "Join game";
                btn.onclick = function() { joinGameAuto(gameId); };
                document.getElementById('manual-join').style.display = 'block';
                document.getElementById('remote-id-input').style.display = 'none';
            }
        };

        function getMyName() { const val = document.getElementById('username').value.trim(); return val || "Player"; }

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
                    document.getElementById('rematch-status').innerText = `${opponentName} wants a rematch!`;
                    checkRematchStart();
                }
                if (data.type === 'chat') {
                    receiveChat(data.msg);
                }
            });
            conn.on('close', () => { alert("Your opponent disconnected."); location.href = location.pathname; });
        }

        function showError(type) {
            const messages = {
                'empty-code': 'Enter the game code provided by the host.',
                'invalid-game-code': 'The game code must be exactly 4 digits.',
                'game-code-unavailable': 'Could not find an available code. Try creating the game again.',
                'peer-unavailable': 'This game is no longer available. Ask the host to create a new game and share the new link.',
                'network': 'Connection to the game server was interrupted. Check your internet connection and try again.',
                'server-error': 'The game server encountered an error. Please try again in a moment.'
            };
            const errorEl = document.getElementById('error-msg');
            errorEl.style.display = 'block';
            errorEl.innerText = messages[type] || `Connection error: ${type}`;
            document.getElementById('loading').style.display = 'none';
            document.getElementById('loading-host').style.display = 'none';
            document.getElementById('btn-create').disabled = false;
            document.getElementById('btn-join').disabled = false;
            document.getElementById('username').disabled = false;
        }

