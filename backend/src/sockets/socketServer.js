import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

let ioInstance = null;

export function initSocketServer(httpServer) {
  const isOriginAllowed = (origin, cb) => {
    if (
      !origin ||
      origin === env.clientUrl ||
      /^https:\/\/chrip-ce1f8\.(web\.app|firebaseapp\.com)$/.test(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    ) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  };

  const io = new Server(httpServer, {
    cors: {
      origin: isOriginAllowed,
      credentials: true,
      methods: ['GET', 'POST']
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      socket.isGuest = true;
      return next();
    }
    try {
      const payload = jwt.verify(token, env.accessSecret, {
        issuer: 'chirp-api',
        audience: 'chirp-client'
      });
      socket.userId = payload.sub;
      socket.role = payload.role;
      socket.isGuest = false;
      next();
    } catch {
      next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('campus_feed');
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    // Direct Messaging Rooms & Typing Indicators
    socket.on('conversation:join', (conversationId) => {
      if (conversationId && typeof conversationId === 'string') {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId && typeof conversationId === 'string') {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    socket.on('typing:start', ({ conversationId }) => {
      if (socket.userId && conversationId) {
        socket.to(`conversation:${conversationId}`).emit('typing:start', {
          conversationId,
          userId: socket.userId
        });
      }
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (socket.userId && conversationId) {
        socket.to(`conversation:${conversationId}`).emit('typing:stop', {
          conversationId,
          userId: socket.userId
        });
      }
    });

    // Audio Spaces Signaling & Coordination
    socket.on('space:join', (spaceId) => {
      if (spaceId && typeof spaceId === 'string') {
        socket.join(`space:${spaceId}`);
        socket.to(`space:${spaceId}`).emit('space:peer_joined', {
          spaceId,
          userId: socket.userId
        });
      }
    });

    socket.on('space:leave', (spaceId) => {
      if (spaceId && typeof spaceId === 'string') {
        socket.leave(`space:${spaceId}`);
        socket.to(`space:${spaceId}`).emit('space:peer_left', {
          spaceId,
          userId: socket.userId
        });
      }
    });

    socket.on('space:signal', ({ spaceId, targetUserId, signal }) => {
      if (targetUserId) {
        io.to(`user:${targetUserId}`).emit('space:signal', {
          spaceId,
          fromUserId: socket.userId,
          signal
        });
      }
    });

    socket.on('space:hand_raise', ({ spaceId }) => {
      if (spaceId && socket.userId) {
        io.to(`space:${spaceId}`).emit('space:hand_raised', {
          spaceId,
          userId: socket.userId
        });
      }
    });

    socket.on('disconnect', () => {});
  });

  ioInstance = io;
  return io;
}

export function broadcastNewPost(post) {
  if (!ioInstance) return;
  ioInstance.to('campus_feed').emit('post:new', post);
}

export function sendRealtimeMessage(conversationId, message) {
  if (!ioInstance) return;
  ioInstance.to(`conversation:${conversationId}`).emit('message:new', {
    conversationId,
    message
  });
}

export function sendRealtimeNotification(recipientId, notification) {
  if (!ioInstance) return;
  ioInstance.to(`user:${recipientId}`).emit('notification:new', notification);
}

export function broadcastSpaceUpdate(spaceId, event, data) {
  if (!ioInstance) return;
  ioInstance.to(`space:${spaceId}`).emit(event, data);
}
