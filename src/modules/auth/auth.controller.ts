import type { Request, Response } from 'express';
import {
  AuthServiceError,
  getCurrentUserService,
  loginUserService,
  registerUserService,
} from './auth.service.js';
import { loginSchema, registrationSchema } from './auth.validation.js';

export async function registerUser(req: Request, res: Response) {
  const validation = registrationSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid registration details.',
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  try {
    const { user, accessToken } = await registerUserService(validation.data);

    return res.status(201).json({
      status: 'success',
      message: 'Registration successful.',
      user,
      accessToken,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return res.status(409).json({
        status: 'error',
        message: 'Phone number or email is already registered.',
      });
    }

    console.error('Registration error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Registration failed. Please try again.',
    });
  }
}

export async function loginUser(req: Request, res: Response) {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid email or mobile number or password format.',
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  try {
    const { user, accessToken } = await loginUserService(validation.data);

    return res.status(200).json({
      status: 'success',
      message: 'Login successful.',
      user,
      accessToken,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    console.error('Login error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Login failed. Please try again.',
    });
  }
}

export async function getCurrentUser(req: Request, res: Response) {
  try {
    const userId = req.authUser?.id;

    if (!userId) {
      return res.status(401).json({
        status: 'error',
        message: 'Unauthorized.',
      });
    }

    const user = await getCurrentUserService(userId);

    return res.status(200).json({
      status: 'success',
      message: 'User details fetched successfully.',
      user,
    });
  } catch (error) {
    if (error instanceof AuthServiceError) {
      return res.status(error.statusCode).json({
        status: 'error',
        message: error.message,
      });
    }

    console.error('Get current user error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Could not fetch user details.',
    });
  }
}
