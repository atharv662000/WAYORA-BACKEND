
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { verifyCaptcha } from './captcha.controller.js';

const registrationSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  email: z.string().trim().email().max(150).optional(),
  password: z.string().min(8).max(72),
  role: z.enum(['driver', 'passenger']).default('passenger'),
  captchaToken: z.string().min(1),
  captcha: z.string().length(6),
});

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
    const {
      full_name,
      phone,
      email,
      password,
      role,
      captchaToken,
      captcha,
    } = validation.data;

    const isCaptchaValid = await verifyCaptcha(captchaToken, captcha);

    if (!isCaptchaValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or expired CAPTCHA. Please try again.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users
        (full_name, phone, email, password_hash, role_id)
       SELECT $1, $2, $3, $4, id
       FROM user_roles
       WHERE role_name = $5
       RETURNING id, full_name, phone, email, role_id, created_at`,
      [full_name, phone, email || null, passwordHash, role],
    );

    if (result.rowCount === 0) {
      return res.status(500).json({
        status: 'error',
        message: `The ${role} role is not configured.`,
      });
    }

    const insertedUser = result.rows[0];

    const roleResult = await pool.query(
      'SELECT role_name FROM user_roles WHERE id = $1',
      [insertedUser.role_id],
    );

    const savedRole = roleResult.rows[0]?.role_name;

    if (savedRole !== 'driver' && savedRole !== 'passenger') {
      return res.status(500).json({
        status: 'error',
        message: 'Invalid registration role saved.',
      });
    }

    const user = {
      ...insertedUser,
      role: savedRole,
    };

    const accessToken = jwt.sign(
      { role: savedRole },
      env.JWT_SECRET,
      { subject: user.id, expiresIn: '15m' },
    );

    return res.status(201).json({
      status: 'success',
      message: 'Registration successful.',
      user,
      accessToken,
    });
  } catch (error) {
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

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(150),
  password: z.string().min(1).max(72),
  captchaToken: z.string().min(1),
  captcha: z.string().length(6),
});

export async function loginUser(req: Request, res: Response) {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid email or mobile number or password format.',
    });
  }

  try {
    const { identifier, password, captchaToken, captcha } = validation.data;

    const isCaptchaValid = await verifyCaptcha(captchaToken, captcha);

    if (!isCaptchaValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or expired CAPTCHA. Please try again.',
      });
    }

    const result = await pool.query(
      `SELECT u.id, u.full_name, u.phone, u.email,
              u.password_hash, u.is_active, r.role_name
       FROM users u
       LEFT JOIN user_roles r ON r.id = u.role_id
       WHERE u.phone = $1 OR LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [identifier],
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email/mobile number or password.',
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        status: 'error',
        message: 'Your account is inactive. Contact support.',
      });
    }

    const accessToken = jwt.sign(
      { role: user.role_name },
      env.JWT_SECRET,
      { subject: user.id, expiresIn: '15m' },
    );

    return res.status(200).json({
      status: 'success',
      message: 'Login successful.',
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        role: user.role_name,
      },
      accessToken,
    });
  } catch (error) {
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

    const result = await pool.query(
      `SELECT u.id, u.full_name, u.phone, u.email,
              r.role_name AS role
       FROM users u
       JOIN user_roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.is_active = true
       LIMIT 1`,
      [userId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found or account inactive.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'User details fetched successfully.',
      user: result.rows[0],
    });
  } catch (error) {
    console.error('Get current user error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Could not fetch user details.',
    });
  }
}
