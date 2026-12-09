import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { allowRoles } from '../../middleware/role.middleware.js';
import {
  createReview,
  deleteReview,
  getDriverReviews,
  getMyReviews,
  getReviewById,
} from './reviews.controller.js';

export const reviewRouter = Router();

reviewRouter.post('/', requireAuth, allowRoles('passenger'), createReview);
reviewRouter.get(
  '/my-reviews',
  requireAuth,
  allowRoles('passenger'),
  getMyReviews,
);
reviewRouter.get('/driver/:driverId', requireAuth, getDriverReviews);
reviewRouter.get('/:id', requireAuth, getReviewById);
reviewRouter.delete(
  '/:id',
  requireAuth,
  allowRoles('passenger', 'admin'),
  deleteReview,
);
