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

