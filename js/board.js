        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');
        const confettiCanvas = document.getElementById('confetti-canvas');
        const confettiCtx = confettiCanvas.getContext('2d');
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

        canvas.addEventListener('mousedown', handleInput);
        canvas.addEventListener('touchstart', handleInput, {passive: false});
