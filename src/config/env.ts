
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendEnvPath = path.resolve(currentDir, '../../.env');

dotenv.config({ path: backendEnvPath });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  DATABASE_URL: z
    .string()
    .trim()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (value) => /^postgres(?:ql)?:\/\//i.test(value),
      'DATABASE_URL must be a valid PostgreSQL connection string',
    ),

  CORS_ORIGIN: z.string().trim().min(1, 'CORS_ORIGIN is required'),

  PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  PG_SSL: z.enum(['true', 'false']).default('false'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');

  throw new Error(`Invalid backend environment configuration: ${details}`);
}

const allowedOrigins = parsed.data.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (parsed.data.NODE_ENV === 'production') {
  const productionOrigin = 'https://13.201.141.23';
  if (!allowedOrigins.includes(productionOrigin)) {
    allowedOrigins.push(productionOrigin);
  }
}

if (allowedOrigins.length === 0) {
  throw new Error(
    'Invalid backend environment configuration: CORS_ORIGIN must contain at least one origin',
  );
}

if (parsed.data.JWT_SECRET === parsed.data.JWT_REFRESH_SECRET) {
  throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
}

export const env = {
  ...parsed.data,
  allowedOrigins,
} as const;
