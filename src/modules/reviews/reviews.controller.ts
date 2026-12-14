import type { Request, Response } from 'express';
import {
  createReviewService,
  deleteReviewService,
  getDriverReviewsService,
  getMyReviewsService,
  getReviewByIdService,
  ReviewServiceError,
} from './reviews.service.js';
import { createReviewSchema, uuidSchema } from './reviews.validation.js';

export async function createReview(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid review details',
      errors: parsed.error.flatten(),
    });
  }

  try {
    const review = await createReviewService(req.authUser.id, parsed.data);

    return res.status(201).json({
      status: 'success',
      message: 'Review submitted successfully.',
      review,
    });
  } catch (error: unknown) {
    if (error instanceof ReviewServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    const pgCode = (error as { code?: string }).code;
    if (pgCode === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'A review already exists for this booking.',
      });
    }
    throw error;
  }
}

export async function getDriverReviews(req: Request, res: Response) {
  const parsedDriverId = uuidSchema.safeParse(req.params.driverId);
  if (!parsedDriverId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid driver ID.' });
  }

  const result = await getDriverReviewsService(parsedDriverId.data);

  return res.status(200).json({
    status: 'success',
    ...result,
  });
}

export async function getMyReviews(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const reviews = await getMyReviewsService(req.authUser.id);

  return res.status(200).json({
    status: 'success',
    reviews,
  });
}

export async function getReviewById(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid review ID.' });
  }

  try {
    const review = await getReviewByIdService(
      parsedId.data,
      req.authUser.id,
      req.authUser.role,
    );

    return res.status(200).json({
      status: 'success',
      review,
    });
  } catch (error) {
    if (error instanceof ReviewServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}

export async function deleteReview(req: Request, res: Response) {
  if (!req.authUser) {
    return res
      .status(401)
      .json({ status: 'error', message: 'Authentication required.' });
  }

  const parsedId = uuidSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res
      .status(400)
      .json({ status: 'error', message: 'Invalid review ID.' });
  }

  try {
    await deleteReviewService(parsedId.data, req.authUser.id, req.authUser.role);

    return res.status(200).json({
      status: 'success',
      message: 'Review deleted successfully.',
    });
  } catch (error) {
    if (error instanceof ReviewServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }
    throw error;
  }
}
