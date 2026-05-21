require('dotenv').config();

const express = require('express');
const cors = require('cors');
const http = require('http');
const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const path = require('path');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

// Create HTTP server
const server = http.createServer(app);

// WebSocket server
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.isAuthenticated = false;
  ws.userId = null;

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());

      // First message must be an auth message
      if (!ws.isAuthenticated) {
        if (message.type === 'auth' && message.token) {
          const decoded = jwt.verify(message.token, process.env.JWT_SECRET);
          ws.isAuthenticated = true;
          ws.userId = decoded.id;
          ws.send(JSON.stringify({ type: 'auth_success', message: 'Authenticated successfully.' }));
        } else {
          ws.send(JSON.stringify({ type: 'error', message: 'Authentication required. Send {type:"auth", token:"..."}.' }));
        }
        return;
      }

      // Ignore subsequent messages from authenticated clients
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid message or authentication failed.' }));
    }
  });

  ws.on('close', () => {
    ws.isAuthenticated = false;
    ws.userId = null;
  });
});

/**
 * Broadcast a message to all authenticated WebSocket clients matching a specific userId.
 * @param {string} userId - The user ID to target.
 * @param {object} data - The data to send.
 */
function broadcast(userId, data) {
  const message = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.isAuthenticated && client.userId === userId && client.readyState === 1) {
      client.send(message);
    }
  });
}

// Store the broadcast function so routes can access it
app.set('broadcast', broadcast);

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Task Management Server running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server ready on ws://localhost:${PORT}`);
});
