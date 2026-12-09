export type UserRole = 'driver' | 'passenger' | 'admin';

export interface RegisterUserInput {
  full_name: string;
  phone: string;
  email?: string;
  password: string;
  role: 'driver' | 'passenger';
  captchaToken: string;
  captcha: string;
}

export interface LoginUserInput {
  identifier: string;
  password: string;
  captchaToken: string;
  captcha: string;
}

export interface AuthUserRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role_id: string;
  created_at: Date;
}

export interface LoginUserRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  password_hash: string;
  is_active: boolean;
  role_name: string;
}

export interface CurrentUserRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: string;
}
