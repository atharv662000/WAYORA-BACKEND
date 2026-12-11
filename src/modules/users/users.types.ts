export interface UserProfile {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  role: string;
  is_verified: boolean;
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended' | null;
  verification_reason: string | null;
  verified_at: Date | null;
}
