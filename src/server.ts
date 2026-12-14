import type { Server } from 'node:http';
import { createApp } from './app.js';
import { closeDatabasePool } from './config/db.js';
import { env } from './config/env.js';
import { SERVER_HOST } from './server.binding.js';

const app = createApp();
let isShuttingDown = false;

const server: Server = app.listen(env.PORT, SERVER_HOST, () => {
  console.log(`WAYORA backend listening on http://${SERVER_HOST}:${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`Received ${signal}. Shutting down WAYORA backend gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out after 10s. Forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
    await closeDatabasePool();
    console.log('HTTP server and PostgreSQL pool closed cleanly.');
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown shutdown error';
    console.error('Error during graceful shutdown:', message);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
