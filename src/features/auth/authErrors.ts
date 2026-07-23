import i18n from '../../i18n/i18n';

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_already_registered'
  | 'email_not_verified'
  | 'weak_password'
  | 'invalid_email'
  | 'unauthorized'
  | 'expired_recovery_link'
  | 'network'
  | 'rate_limited'
  | 'unknown';
export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message: string = getAuthErrorMessage(code),
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
type RemoteAuthError = { code?: string; message?: string; status?: number };

const authErrorKeys: Record<AuthErrorCode, string> = {
  invalid_credentials: 'auth.errors.invalidCredentials',
  email_already_registered: 'auth.errors.emailAlreadyRegistered',
  email_not_verified: 'auth.errors.emailNotVerified',
  weak_password: 'auth.errors.weakPassword',
  invalid_email: 'auth.errors.invalidEmail',
  unauthorized: 'auth.errors.unauthorized',
  expired_recovery_link: 'auth.errors.expiredRecoveryLink',
  network: 'auth.errors.network',
  rate_limited: 'auth.errors.rateLimited',
  unknown: 'auth.errors.unknown',
};

export function getAuthErrorMessage(code: AuthErrorCode): string {
  return i18n.t(authErrorKeys[code]);
}

export function getAuthMessageKey(key: string): string {
  return i18n.t(key);
}

export function mapAuthError(error: RemoteAuthError): AuthError {
  const message = error.message?.toLowerCase() ?? '';
  if (error.status === 429 || message.includes('rate limit'))
    return new AuthError('rate_limited');
  if (message.includes('fetch') || message.includes('network') || message.includes('timeout'))
    return new AuthError('network');
  if (message.includes('invalid login credentials'))
    return new AuthError('invalid_credentials');
  if (message.includes('email not confirmed'))
    return new AuthError('email_not_verified');
  if (message.includes('unauthorized') || message.includes('session missing'))
    return new AuthError('unauthorized');
  if (message.includes('already registered') || message.includes('already been registered'))
    return new AuthError('email_already_registered');
  if (message.includes('password') && (message.includes('weak') || message.includes('characters')))
    return new AuthError('weak_password');
  if (message.includes('invalid') && message.includes('email'))
    return new AuthError('invalid_email');
  if (message.includes('expired') || message.includes('otp_expired'))
    return new AuthError('expired_recovery_link');
  return new AuthError('unknown');
}
