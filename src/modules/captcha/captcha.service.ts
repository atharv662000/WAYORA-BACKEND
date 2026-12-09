import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { env } from '../../config/env.js';
import {
  insertCaptchaChallenge,
  verifyAndConsumeCaptchaChallenge,
} from './captcha.repository.js';
import type { CaptchaGenerateResponse } from './captcha.types.js';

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
  const characters = answer
    .split('')
    .map((character, index) => {
      const x = 25 + index * 29;
      const rotation = randomInt(-15, 16);

      return `<text x="${x}" y="48" transform="rotate(${rotation} ${x} 48)" fill="#263b55" font-size="27" font-weight="bold" font-family="Arial">${character}</text>`;
    })
    .join('');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="205" height="70" viewBox="0 0 205 70">
      <rect width="205" height="70" rx="8" fill="#edf2f7"/>
      <path d="M5 18 L195 52 M10 58 L190 12 M30 5 L175 65" stroke="#9aaabd" stroke-width="1.5"/>
      ${characters}
    </svg>
  `;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export async function generateCaptcha(): Promise<CaptchaGenerateResponse> {
  const answer = generateCaptchaText();
  const token = randomBytes(32).toString('base64url');
  const expires = Date.now() + CAPTCHA_TTL_MS;

  await insertCaptchaChallenge(hashToken(token), hashAnswer(token, answer));

  return {
    token,
    image: createCaptchaImage(answer),
    expires,
  };
}

export async function verifyCaptcha(
  token: string,
  answer: string,
): Promise<boolean> {
  if (!token || !answer || answer.length !== CAPTCHA_LENGTH) {
    return false;
  }

  return verifyAndConsumeCaptchaChallenge(
    hashToken(token),
    hashAnswer(token, answer),
  );
}
