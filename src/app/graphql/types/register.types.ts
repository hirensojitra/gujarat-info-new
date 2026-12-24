import { UserPublicInfo } from './login.types';

export interface RegisterInput {
  email: string;
  pass_key: string;
}

export interface RegisterPayload {
  token: string;
  user_id: string;
  role_id: string;
  username: string;
  is_email_verified: boolean;
  email_otp_token: string;
  otp_expires_at: string;
}

export interface GoogleAuthPayload {
  token: string;
  requiresPassword: Boolean;
  user: UserPublicInfo;
  /** True when the authenticator-app code is needed next (no session yet). */
  twoFactorRequired?: boolean | null;
  /** Pass to completeTwoStepSignIn with the code; valid 5 minutes. */
  twoFactorChallenge?: string | null;
}
