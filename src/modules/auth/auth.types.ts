export type UserRole = 'driver' | 'passenger' | 'admin';
export type DriverVerificationStatus =
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'suspended';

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
  is_verified: boolean;
  verification_status: DriverVerificationStatus | null;
  verification_reason: string | null;
  created_at: Date;
}

export interface LoginUserRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  password_hash: string;
  is_active: boolean;
  is_verified: boolean;
  verification_status: DriverVerificationStatus | null;
  verification_reason: string | null;
  role_name: string;
}

export interface CurrentUserRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: string;
  is_verified: boolean;
  verification_status: DriverVerificationStatus | null;
  verification_reason: string | null;
}
