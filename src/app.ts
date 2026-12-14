import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { vehicleRouter } from './modules/vehicles/vehicles.routes.js';
import { locationRouter } from './modules/locations/locations.routes.js';
import { routeRouter } from './modules/routes/routes.routes.js';
import { rideRouter } from './modules/rides/rides.routes.js';
import { bookingRouter } from './modules/bookings/bookings.routes.js';
import { reviewRouter } from './modules/reviews/reviews.routes.js';
import { notificationRouter } from './modules/notifications/notifications.routes.js';
import { captchaRouter } from './modules/captcha/captcha.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { communityRouter } from './modules/communities/communities.routes.js';
import { complaintRouter } from './modules/complaints/complaints.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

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
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      optionsSuccessStatus: 204,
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
  app.use('/api/users', usersRouter);
  app.use('/api/vehicles', vehicleRouter);
  app.use('/api/locations', locationRouter);
  app.use('/api/routes', routeRouter);
  app.use('/api/rides', rideRouter);
  app.use('/api/bookings', bookingRouter);
  app.use('/api/reviews', reviewRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/captcha', captchaRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/communities', communityRouter);
  app.use('/api/complaints', complaintRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
