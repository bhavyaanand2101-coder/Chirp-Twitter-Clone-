import http from 'node:http';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import app from './app.js';
import { initSocketServer } from './sockets/socketServer.js';

await connectDB();
const httpServer = http.createServer(app);
initSocketServer(httpServer);

const server = httpServer.listen(env.port, () => console.log(`Chirp API listening on port ${env.port}`));
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(async () => {
    const mongoose = (await import('mongoose')).default;
    await mongoose.disconnect();
    process.exit(0);
  }));
}
