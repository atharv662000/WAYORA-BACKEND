import { Router } from 'express';
import { checkDatabaseHealth } from '../config/db.js';
import { env } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'wayora-backend',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

healthRouter.get('/db', async (_req, res) => {
  try {
    const { latencyMs } = await checkDatabaseHealth();
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      latencyMs,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown database error';
    console.error('Database health check failed:', reason);
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: 'PostgreSQL connectivity check failed.',
      timestamp: new Date().toISOString(),
    });
  }
});
