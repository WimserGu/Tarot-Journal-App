import { z } from 'zod';

import i18n from '../../i18n/i18n';

const authValidationKeys = [
  'auth.validation.invalidEmail',
  'auth.validation.passwordMinimum',
  'auth.validation.passwordRequired',
  'auth.validation.passwordMismatch',
] as const;

type AuthValidationKey = (typeof authValidationKeys)[number];

function isAuthValidationKey(message: string | undefined): message is AuthValidationKey {
  return authValidationKeys.some((key) => key === message);
}

export function getAuthValidationMessage(
  message: string | undefined,
  fallbackKey: AuthValidationKey | 'auth.validation.checkInput' | 'auth.validation.checkPassword',
): string {
  return i18n.t(isAuthValidationKey(message) ? message : fallbackKey);
}

export const emailSchema = z.string().trim().email('auth.validation.invalidEmail');
export const passwordSchema = z.string().min(8, 'auth.validation.passwordMinimum');
export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'auth.validation.passwordRequired'),
});
export const signUpSchema = z
  .object({ email: emailSchema, password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.validation.passwordMismatch',
  });
export const updatePasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.validation.passwordMismatch',
  });
