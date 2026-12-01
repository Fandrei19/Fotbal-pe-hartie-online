        const statusEl = document.getElementById('status');
        const msgEl = document.getElementById('message');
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

