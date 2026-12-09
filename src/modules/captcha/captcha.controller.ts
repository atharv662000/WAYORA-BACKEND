import type { Request, Response } from 'express';
import { generateCaptcha } from './captcha.service.js';

export async function getCaptcha(_req: Request, res: Response) {
  try {
    const captcha = await generateCaptcha();
    return res.status(200).json(captcha);
  } catch (error) {
    console.error('CAPTCHA generation error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Could not generate CAPTCHA. Please try again.',
    });
  }
}
