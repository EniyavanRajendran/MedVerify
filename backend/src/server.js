import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';
import { setSocketIo } from './services/notificationService.js';

async function startServer() {
  await connectDatabase();
  const app = createApp();
  const httpServer = http.createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true
    }
  });

  // Authenticated, role-restricted WebSocket channel joining
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Socket authentication required'));
      const decoded = jwt.verify(token, env.jwtAccessSecret);
      socket.user = decoded;
      next();
    } catch {
      next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    const { sub, role, organisationId } = socket.user;
    socket.join(`user:${sub}`);
    socket.join(`role:${role}`);
    if (organisationId) {
      socket.join(`org:${organisationId}`);
    }
    logger.info('Authenticated socket connected', { userId: sub, role });
  });

  setSocketIo(io);

  httpServer.listen(env.port, () => {
    logger.info(`MEDVERIFY Backend running on http://127.0.0.1:${env.port} (FABRIC_MODE=${env.fabricMode})`);
  });
}

startServer().catch((err) => {
  logger.error('Fatal server startup error', { error: err.message });
  process.exit(1);
});
