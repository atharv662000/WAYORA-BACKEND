import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './routes/auth/auth.routes.js';
import { vehicleRouter } from './routes/auth/vehicle.routes.js';
import { locationRouter } from './routes/auth/location.routes.js';
import { routeRouter } from './routes/auth/route.routes.js';
import { rideRouter } from './routes/auth/ride.routes.js';
import { bookingRouter } from './routes/auth/booking.routes.js';
import { reviewRouter } from './routes/auth/review.routes.js';
import { notificationRouter } from './routes/auth/notification.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'Origin not allowed by CORS.', 'CORS_FORBIDDEN'));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'wayora-backend',
      environment: env.NODE_ENV,
      health: {
        app: '/api/health',
        database: '/api/health/db',
      },
    });
  });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/vehicles', vehicleRouter);
  app.use('/api/locations', locationRouter);
  app.use('/api/routes', routeRouter);
  app.use('/api/rides', rideRouter);
  app.use('/api/bookings', bookingRouter);
  app.use('/api/reviews', reviewRouter);
  app.use('/api/notifications', notificationRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
