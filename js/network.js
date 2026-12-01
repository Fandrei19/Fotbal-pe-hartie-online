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

