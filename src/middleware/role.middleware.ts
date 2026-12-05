
import type { RequestHandler } from 'express';

type UserRole = 'admin' | 'driver' | 'passenger';

export function allowRoles(...allowedRoles: UserRole[]): RequestHandler {
  return (req, res, next) => {
    if (!req.authUser) {
      res.status(401).json({
        status: 'error',
        message: 'Authentication required.',
      });
      return;
    }

    if (!allowedRoles.includes(req.authUser.role as UserRole)) {
      res.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this resource.',
      });
      return;
    }

    next();
  };
}
