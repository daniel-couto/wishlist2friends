import { z } from 'zod';

export const MobileSignInRequestSchema = z
  .object({
    email: z.string().trim().min(3).max(254),
    password: z.string().min(1).max(128),
  })
  .meta({ id: 'MobileSignInRequest' });

export const MobileConfigSchema = z
  .object({
    googleClientId: z
      .string()
      .nullable()
      .describe(
        'Google web client id the app asks the ID token for; null hides "Continuar com o Google"',
      ),
  })
  .meta({ id: 'MobileConfig' });

export const MobileGoogleSignInRequestSchema = z
  .object({
    idToken: z.string().min(1).max(8192).describe('Google ID token from Credential Manager'),
    nonce: z.string().min(16).max(256).describe('The nonce the app put in this Google request'),
  })
  .meta({ id: 'MobileGoogleSignInRequest' });

export const MobileRefreshRequestSchema = z
  .object({ refreshToken: z.string().min(20).max(200) })
  .meta({ id: 'MobileRefreshRequest' });

export const MobileTokenPairSchema = z
  .object({
    accessToken: z.string().describe('Send as "Authorization: Bearer <token>"'),
    accessTokenExpiresIn: z.number().int().describe('Seconds'),
    refreshToken: z
      .string()
      .describe(
        'Single use: each refresh returns a new one; reusing an old one signs the device out',
      ),
  })
  .meta({ id: 'MobileTokenPair' });

export type MobileSignInRequest = z.infer<typeof MobileSignInRequestSchema>;
export type MobileConfig = z.infer<typeof MobileConfigSchema>;
export type MobileGoogleSignInRequest = z.infer<typeof MobileGoogleSignInRequestSchema>;
export type MobileRefreshRequest = z.infer<typeof MobileRefreshRequestSchema>;
export type MobileTokenPair = z.infer<typeof MobileTokenPairSchema>;
