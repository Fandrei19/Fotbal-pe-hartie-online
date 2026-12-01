        // --- CHAT SYSTEM ---
        const chatInput = document.getElementById('chat-input');
        const maxChatInputHeight = 120;

        function resizeChatInput() {
            chatInput.style.height = 'auto';
            const contentHeight = chatInput.scrollHeight;
            chatInput.style.height = `${Math.min(contentHeight, maxChatInputHeight)}px`;
            chatInput.style.overflowY = contentHeight > maxChatInputHeight ? 'auto' : 'hidden';
        }

        chatInput.addEventListener('input', resizeChatInput);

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
            const msg = chatInput.value.trim();
            if (!msg) return;
            addChatMessage(msg, true);
            if (conn && conn.open) conn.send({ type: 'chat', msg: msg });
            chatInput.value = "";
            chatInput.scrollTop = 0;
            resizeChatInput();
        }

        chatInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
                event.preventDefault();
                sendChat();
            }
        });

        function receiveChat(msg) {
            addChatMessage(msg, false);
            playSoundEffect(messageSound, 'message notification');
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

