import { pool } from '../../config/db.js';
import type { CaptchaChallengeRow } from './captcha.types.js';

export async function insertCaptchaChallenge(
  tokenHash: string,
  answerHash: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO captcha_challenges
      (token_hash, answer_hash, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '5 minutes')`,
    [tokenHash, answerHash],
  );
}

export async function verifyAndConsumeCaptchaChallenge(
  tokenHash: string,
  suppliedAnswerHash: string,
): Promise<boolean> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query<CaptchaChallengeRow>(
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

    const challenge = result.rows[0]!;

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
