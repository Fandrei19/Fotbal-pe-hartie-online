        const statusEl = document.getElementById('status');
        const msgEl = document.getElementById('message');
        let wasMyTurn = false;

        function startGameOnline() {
            document.getElementById('connection-screen').style.display = 'none';
            document.getElementById('game-container').style.display = 'flex';
            document.getElementById('scoreboard').style.display = 'flex';
            document.getElementById('chat-btn').style.display = 'flex';

            if (myPlayerIndex === 1) { p1NameDisplay = myName; p2NameDisplay = opponentName; }
            else { p2NameDisplay = myName; p1NameDisplay = opponentName; }

            updateScoreUI();

            const roleEl = document.getElementById('my-role');
            if (myPlayerIndex === 1) { roleEl.innerText = "You are RED (attacking down)"; roleEl.style.color = "#e74c3c"; }
            else { roleEl.innerText = "You are BLUE (attacking up)"; roleEl.style.color = "#3498db"; }

            setTimeout(resizeCanvas, 100);
            resetBoard();
        }

        function updateScoreUI() {
            document.getElementById('score-p1-display').innerText = `${p1NameDisplay}: ${scoreP1}`;
            document.getElementById('score-p2-display').innerText = `${p2NameDisplay}: ${scoreP2}`;
        }

        // --- GAME LOGIC ---
        function requestRematch() {
            myVoteRematch = true;
            document.getElementById('btn-rematch').disabled = true;
            document.getElementById('rematch-status').innerText = "Rematch requested. Waiting for your opponent...";
            if (conn && conn.open) conn.send({ type: 'rematch_req' });
            checkRematchStart();
        }

        function checkRematchStart() {
            if (myVoteRematch && opVoteRematch) resetBoard();
        }

        function sendMove(gx, gy) { if (conn && conn.open) conn.send({ type: 'move', x: gx, y: gy }); }

        function resetBoard() {
            currentPlayer = nextRoundStarter; currentPos = { x: 4, y: 6 };
            visitedEdges.clear(); visitedNodes.clear();
            initBoundaries(); visitedNodes.add(`${currentPos.x},${currentPos.y}`);
            gameOver = false; myVoteRematch = false; opVoteRematch = false;
            wasMyTurn = false;
            document.getElementById('rematch-area').style.display = 'none';
            document.getElementById('btn-rematch').disabled = false;
            document.getElementById('rematch-status').innerText = "Match over!";
            msgEl.innerText = "";
            updateUI(); resizeCanvas();
            playSoundEffect(startWhistle, 'start whistle');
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
                if (isMyInput) {
                    sendMove(gx, gy);
                    playSoundEffect(drawSound, 'line draw');
                }
                const edge = `${currentPos.x},${currentPos.y}-${gx},${gy}`; visitedEdges.add(edge);
                const targetKey = `${gx},${gy}`; const isBounce = visitedNodes.has(targetKey);
                currentPos = {x: gx, y: gy}; visitedNodes.add(targetKey);
                draw();

                if (currentPos.y === 0) { endGame(2, "Blue"); return; }
                if (currentPos.y === 12) { endGame(1, "Red"); return; }
                if (checkBlocked()) {
                    const winId = currentPlayer === 1 ? 2 : 1;
                    endGame(winId, winId === 1 ? "Red" : "Blue", true);
                    return;
                }

                if (isBounce) { msgEl.innerText = "Rebound! Take another turn."; msgEl.style.color = "#d35400"; }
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
                playSoundEffect(goalCheer, 'goal cheer');
                startGoalConfetti();
            }

            const winName = winnerId === 1 ? p1NameDisplay : p2NameDisplay;
            statusEl.innerText = isBlock ? `BLOCKED! ${winName} wins!` : `GOAL! ${winName} wins!`;
            statusEl.className = "win-text";
            msgEl.innerText = "Match over.";
            document.getElementById('rematch-area').style.display = 'block';
        }

        function updateUI() {
            if(gameOver) return;
            const isMyTurn = currentPlayer === myPlayerIndex;
            const turnName = isMyTurn ? myName : opponentName;
            statusEl.innerText = `${turnName}'s turn`;
            statusEl.className = currentPlayer === 1 ? 'p1-text' : 'p2-text';
            if (isMyTurn) {
                if (!wasMyTurn) playSoundEffect(turnSound, 'your turn');
                wasMyTurn = true;
                msgEl.innerText = "Your turn!"; msgEl.style.color = "#27ae60";
                // Custom black cursor
                canvas.style.cursor = "url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\"><path d=\"M12 2v20M2 12h20\" stroke=\"%23000000\" stroke-width=\"3\"/></svg>') 12 12, crosshair";
            } else {
                wasMyTurn = false;
                msgEl.innerText = `Waiting for ${opponentName}...`; msgEl.style.color = "#7f8c8d"; canvas.style.cursor = "not-allowed";
            }
        }

