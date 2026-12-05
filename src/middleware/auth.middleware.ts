
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: string;
      };
    }
  }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    res.status(401).json({
      status: 'error',
      message: 'Authentication token is required.',
    });
    return;
  }

  const token = authorization.slice(7);

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (
      typeof decoded === 'string' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.role !== 'string'
    ) {
      res.status(401).json({
        status: 'error',
        message: 'Invalid authentication token.',
      });
      return;
    }

    req.authUser = {
      id: decoded.sub,
      role: decoded.role,
    };

    next();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'Invalid or expired authentication token.',
    });
  }
};
