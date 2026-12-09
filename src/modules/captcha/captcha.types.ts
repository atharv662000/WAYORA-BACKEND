export interface CaptchaChallengeRow {
  id: string;
  answer_hash: string;
  attempts: number;
  max_attempts: number;
}

export interface CaptchaGenerateResponse {
  token: string;
  image: string;
  expires: number;
}
