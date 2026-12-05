
import type { Request, Response } from 'express';
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';

const CAPTCHA_LENGTH = 6;
const CAPTCHA_TTL_MS = 5 * 60 * 1000;
const CAPTCHA_CHARACTERS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

function generateCaptchaText(): string {
  return Array.from({ length: CAPTCHA_LENGTH }, () =>
    CAPTCHA_CHARACTERS[randomInt(CAPTCHA_CHARACTERS.length)],
  ).join('');
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function hashAnswer(token: string, answer: string): string {
  return createHmac('sha256', env.JWT_REFRESH_SECRET)
    .update(`${token}:${answer.trim().toLowerCase()}`)
    .digest('hex');
}

function createCaptchaImage(answer: string): string {
  const characters = answer.split('').map((character, index) => {
    const x = 25 + index * 29;
    const rotation = randomInt(-15, 16);

    return `<text x="${x}" y="48" transform="rotate(${rotation} ${x} 48)" fill="#263b55" font-size="27" font-weight="bold" font-family="Arial">${character}</text>`;
  }).join('');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="205" height="70" viewBox="0 0 205 70">
      <rect width="205" height="70" rx="8" fill="#edf2f7"/>
      <path d="M5 18 L195 52 M10 58 L190 12 M30 5 L175 65" stroke="#9aaabd" stroke-width="1.5"/>
      ${characters}
    </svg>
  `;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export async function getCaptcha(_req: Request, res: Response) {
  try {
    const answer = generateCaptchaText();
    const token = randomBytes(32).toString('base64url');
    const expires = Date.now() + CAPTCHA_TTL_MS;

    await pool.query(
      `INSERT INTO captcha_challenges
        (token_hash, answer_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '5 minutes')`,
      [hashToken(token), hashAnswer(token, answer)],
    );

    return res.status(200).json({
      token,
      image: createCaptchaImage(answer),
      expires,
    });
  } catch (error) {
    console.error('CAPTCHA generation error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Could not generate CAPTCHA. Please try again.',
    });
  }
}


export async function verifyCaptcha(token: string, answer: string): Promise<boolean> {
  if (!token || !answer || answer.length !== CAPTCHA_LENGTH) {
    return false;
  }

  const tokenHash = hashToken(token);
  const suppliedAnswerHash = hashAnswer(token, answer);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      `SELECT id, answer_hash, attempts, max_attempts
       FROM captcha_challenges
       WHERE token_hash = $1
         AND consumed_at IS NULL
         AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash],
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return false;
    }

    const challenge = result.rows[0];

    if (challenge.attempts >= challenge.max_attempts) {
      await client.query(
        `UPDATE captcha_challenges
         SET consumed_at = NOW()
         WHERE id = $1`,
        [challenge.id],
      );
      await client.query('COMMIT');
      return false;
    }

    if (challenge.answer_hash !== suppliedAnswerHash) {
      const nextAttempts = challenge.attempts + 1;

      await client.query(
        `UPDATE captcha_challenges
         SET attempts = $1,
             consumed_at = CASE
               WHEN $1 >= max_attempts THEN NOW()
               ELSE consumed_at
             END
         WHERE id = $2`,
        [nextAttempts, challenge.id],
      );

      await client.query('COMMIT');
      return false;
    }

    await client.query(
      `UPDATE captcha_challenges
       SET consumed_at = NOW()
       WHERE id = $1`,
      [challenge.id],
    );

    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
