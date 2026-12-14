
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findAuthContextById } from '../modules/auth/auth.repository.js';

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

type AuthContextRevalidator = (userId: string) => Promise<{
  id: string;
  is_active: boolean;
  verification_status: string | null;
  role_name: string;
} | null>;

export function createRequireAuth(
  revalidateAuthContext: AuthContextRevalidator,
): RequestHandler {
  return (req, res, next) => {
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

    const subject = decoded.sub;
    const tokenRole = decoded.role;

    void (async () => {
      try {
        const currentUser = await revalidateAuthContext(subject);

        if (!currentUser) {
          res.status(401).json({
            status: 'error',
            message: 'Authentication account no longer exists.',
          });
          return;
        }

        if (!currentUser.is_active) {
          res.status(403).json({
            status: 'error',
            message: 'This account is inactive.',
          });
          return;
        }

        if (currentUser.verification_status === 'suspended') {
          res.status(403).json({
            status: 'error',
            message: 'This account is suspended.',
          });
          return;
        }

        if (currentUser.role_name !== tokenRole) {
          res.status(403).json({
            status: 'error',
            message: 'Authentication role is no longer valid.',
          });
          return;
        }

        req.authUser = {
          id: currentUser.id,
          role: currentUser.role_name,
        };

        next();
      } catch {
        res.status(500).json({
          status: 'error',
          message: 'Unable to verify authentication account.',
        });
      }
    })();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'Invalid or expired authentication token.',
    });
  }
  };
}

export const requireAuth = createRequireAuth(findAuthContextById);
