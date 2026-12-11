import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { verifyCaptcha } from '../captcha/captcha.service.js';
import {
  createUserWithRole,
  findActiveUserById,
  findRoleNameById,
  findUserForLogin,
} from './auth.repository.js';
import type { LoginUserInput, RegisterUserInput } from './auth.types.js';

export class AuthServiceError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export async function registerUserService(input: RegisterUserInput) {
  const isCaptchaValid = await verifyCaptcha(input.captchaToken, input.captcha);

  if (!isCaptchaValid) {
    throw new AuthServiceError(
      400,
      'Invalid or expired CAPTCHA. Please try again.',
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const insertedUser = await createUserWithRole({
    full_name: input.full_name,
    phone: input.phone,
    email: input.email || null,
    passwordHash,
    role: input.role,
  });

  if (!insertedUser) {
    throw new AuthServiceError(
      500,
      `The ${input.role} role is not configured.`,
    );
  }

  const savedRole = await findRoleNameById(insertedUser.role_id);

  if (savedRole !== 'driver' && savedRole !== 'passenger') {
    throw new AuthServiceError(500, 'Invalid registration role saved.');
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

  return { user, accessToken };
}

export async function loginUserService(input: LoginUserInput) {
  const isCaptchaValid = await verifyCaptcha(input.captchaToken, input.captcha);

  if (!isCaptchaValid) {
    throw new AuthServiceError(
      400,
      'Invalid or expired CAPTCHA. Please try again.',
    );
  }

  const user = await findUserForLogin(input.identifier);

  if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
    throw new AuthServiceError(401, 'Invalid email/mobile number or password.');
  }

  if (!user.is_active) {
    throw new AuthServiceError(
      403,
      'Your account is inactive. Contact support.',
    );
  }

  const accessToken = jwt.sign(
    { role: user.role_name },
    env.JWT_SECRET,
    { subject: user.id, expiresIn: '15m' },
  );

  return {
    user: {
      id: user.id,
      full_name: user.full_name,
      phone: user.phone,
      email: user.email,
      role: user.role_name,
      is_verified: user.is_verified,
      verification_status: user.verification_status,
      verification_reason: user.verification_reason,
    },
    accessToken,
  };
}

export async function getCurrentUserService(userId: string) {
  const user = await findActiveUserById(userId);

  if (!user) {
    throw new AuthServiceError(404, 'User not found or account inactive.');
  }

  return user;
}
