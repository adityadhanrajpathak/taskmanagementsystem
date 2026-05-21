/* ═══════════════════════════════════════════════
   WebSocket Client with Auto-Reconnect & Status
   ═══════════════════════════════════════════════ */
const TaskWebSocket = {
    ws: null,
    reconnectDelay: 3000,
    maxReconnectDelay: 30000,
    currentDelay: 3000,
    reconnectTimer: null,
    intentionalClose: false,

    connect() {
        if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
            return;
        }

        const token = API.getToken();
        if (!token) return;

        this.intentionalClose = false;
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;

        try {
            this.ws = new WebSocket(wsUrl);

            this.ws.onopen = () => {
                console.log('[WS] Connected');
                this.currentDelay = this.reconnectDelay;

                // Authenticate
                this.ws.send(JSON.stringify({
                    type: 'auth',
                    token: token
                }));
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    console.log('[WS] Received:', data.type);

                    // Handle auth success — mark as connected
                    if (data.type === 'auth_success') {
                        this.updateConnectionStatus(true);
                        window.dispatchEvent(new CustomEvent('ws:connected'));
                    }

                    // Dispatch custom events for task updates
                    if (data.type) {
                        window.dispatchEvent(new CustomEvent(`ws:${data.type}`, {
                            detail: data
                        }));
                    }
                } catch (err) {
                    console.error('[WS] Parse error:', err);
                }
            };

            this.ws.onclose = (event) => {
                console.log('[WS] Disconnected');
                this.updateConnectionStatus(false);
                window.dispatchEvent(new CustomEvent('ws:disconnected'));

                if (!this.intentionalClose) {
                    this.scheduleReconnect();
                }
            };

            this.ws.onerror = (error) => {
                console.error('[WS] Error:', error);
                this.updateConnectionStatus(false);
            };
        } catch (err) {
            console.error('[WS] Connection failed:', err);
            this.updateConnectionStatus(false);
            this.scheduleReconnect();
        }
    },

    scheduleReconnect() {
        if (this.reconnectTimer) return;

        console.log(`[WS] Reconnecting in ${this.currentDelay / 1000}s...`);
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
            // Exponential backoff
            this.currentDelay = Math.min(this.currentDelay * 1.5, this.maxReconnectDelay);
        }, this.currentDelay);
    },

    disconnect() {
        this.intentionalClose = true;
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.updateConnectionStatus(false);
    },

    isConnected() {
        return this.ws && this.ws.readyState === WebSocket.OPEN;
    },

    /**
     * Update the connection dot indicator in the header.
     */
    updateConnectionStatus(connected) {
        const dot = document.getElementById('connection-dot');
        if (!dot) return;

        if (connected) {
            dot.classList.add('connected');
            dot.classList.remove('disconnected');
            dot.title = 'Connected — Real-time updates active';
        } else {
            dot.classList.remove('connected');
            dot.classList.add('disconnected');
            dot.title = 'Disconnected — Reconnecting...';
        }
    }
};

window.TaskWebSocket = TaskWebSocket;
