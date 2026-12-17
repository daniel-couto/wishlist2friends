import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { Logger } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { and, eq } from 'drizzle-orm';
import type { Env } from '../../../config/env.js';
import type { Database } from '../../../shared/db/database.js';
import type { MailMessage, Mailer } from '../../../shared/mail/mailer.js';
import { accounts, sessions, users, verifications } from './identity.schema.js';
import { hashPassword, verifyPassword } from './password-hasher.js';

/**
 * Better Auth wiring (ADR-0010). Better Auth is an infrastructure adapter: the rest of the app
 * only sees the authenticated user id through AuthGuard / @CurrentUser().
 *
 * Mounted at /api/auth/* on the api; the browser reaches it through the web origin
 * (Next.js rewrite), so cookies are first-party, HttpOnly, Secure (in production) and SameSite=Lax.
 */
const mailLogger = new Logger('AuthMail');

/**
 * Sends without blocking the auth response (timing must not reveal whether an account exists), but
 * never drops a failure silently: a bare `void` turned SMTP errors into unhandled rejections that left
 * no trace in the logs. The address is not logged (LGPD minimization).
 */
export function sendInBackground(mailer: Mailer, message: MailMessage, kind: string): void {
  mailer.send(message).catch((error: unknown) => {
    mailLogger.error(
      { kind, error: error instanceof Error ? error.message : String(error) },
      'auth e-mail failed',
    );
  });
}

export function createAuth(env: Env, db: Database, mailer: Mailer) {
  const googleClientIds = [env.GOOGLE_CLIENT_ID, ...(env.GOOGLE_EXTRA_CLIENT_IDS?.split(',') ?? [])]
    .map((id) => id?.trim())
    .filter((id): id is string => Boolean(id));

  return betterAuth({
    appName: 'Wish2Friends',
    baseURL: env.PUBLIC_BASE_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.PUBLIC_BASE_URL],
    telemetry: { enabled: false },
    databaseHooks: {
      ...minimizationHooks,
      account: {
        ...minimizationHooks.account,
        create: {
          ...minimizationHooks.account.create,
          after: async (account) => {
            await notifyGoogleLinked(db, mailer, account);
          },
        },
      },
    },
    account: {
      // Google sign-in with an e-mail that already has an account (ADR-0039). Spelled out instead
      // of relying on defaults, and pinned by tests:
      // - Google is not "trusted": the link happens only when Google says it verified the e-mail;
      // - the local account must have confirmed its e-mail too, so a password set by someone who
      //   registered the address first (and never proved owning it) never ends up on the owner's
      //   account (pre-account takeover);
      // - the e-mail must be the same, and the Google profile never overwrites name or e-mail.
      accountLinking: {
        enabled: true,
        trustedProviders: [],
        requireLocalEmailVerified: true,
        allowDifferentEmails: false,
        updateUserInfoOnLink: false,
      },
    },
    database: drizzleAdapter(db, {
      provider: 'pg',
      usePlural: true,
      schema: { users, sessions, accounts, verifications },
    }),
    advanced: {
      database: { generateId: false }, // Postgres generates uuid ids (defaultRandom)
      useSecureCookies: env.NODE_ENV === 'production',
      cookiePrefix: 'w2f',
      // Only a header our own edge sets (and overwrites) is trustworthy for rate limiting.
      ipAddress: { ipAddressHeaders: [env.CLIENT_IP_HEADER] },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 24, // sliding renewal at most once a day
      freshAge: 60 * 10, // sensitive actions (e.g. Pix key change) need a sign-in from the last 10 minutes
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 30,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/request-password-reset': { window: 300, max: 3 },
        '/send-verification-email': { window: 300, max: 3 },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      password: { hash: hashPassword, verify: verifyPassword },
      sendResetPassword: async ({ user, url }) => {
        sendInBackground(
          mailer,
          {
            to: user.email,
            subject: 'Redefinir sua senha no Wish2Friends',
            preview: 'Use o botão para criar uma nova senha. O link vale por 1 hora.',
            greeting: 'Olá!',
            intro: [
              'Recebemos um pedido para redefinir a senha da sua conta no Wish2Friends.',
              'Para criar uma nova senha, use o botão abaixo. O link vale por 1 hora e só funciona uma vez.',
            ],
            action: { label: 'Criar nova senha', url },
            outro: [
              'Se não foi você, ignore este e-mail: sua senha atual continua valendo e nada muda na sua conta.',
            ],
            reason:
              'Você recebeu este e-mail porque alguém pediu para redefinir a senha da conta ligada a este endereço no Wish2Friends.',
          },
          'reset-password',
        );
        return Promise.resolve();
      },
    },
    user: {
      // LGPD erasure: the user confirms through an e-mailed link; FKs cascade to every owned row.
      deleteUser: {
        enabled: true,
        sendDeleteAccountVerification: async ({ user, url }) => {
          sendInBackground(
            mailer,
            {
              to: user.email,
              subject: 'Confirme a exclusão da sua conta no Wish2Friends',
              preview: 'Confirme para excluir sua conta e todas as suas listas.',
              greeting: 'Olá.',
              intro: [
                'Recebemos um pedido para excluir sua conta no Wish2Friends.',
                'Ao confirmar, sua conta e todas as suas listas são apagadas definitivamente. Isso não pode ser desfeito.',
              ],
              action: { label: 'Confirmar exclusão da conta', url },
              outro: [
                'Se não foi você, ignore este e-mail e troque sua senha: sua conta continua como está.',
              ],
              reason:
                'Você recebeu este e-mail porque a exclusão desta conta foi pedida dentro do Wish2Friends.',
            },
            'delete-account',
          );
          return Promise.resolve();
        },
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        sendInBackground(
          mailer,
          {
            to: user.email,
            subject: 'Confirme seu e-mail no Wish2Friends',
            preview: 'Falta só um passo para ativar sua conta.',
            greeting: 'Olá!',
            intro: [
              'Obrigado por criar sua conta no Wish2Friends.',
              'Para ativá-la, confirme que este endereço é seu usando o botão abaixo.',
            ],
            action: { label: 'Confirmar meu e-mail', url },
            outro: [
              'Se o link expirar, entre com seu e-mail e senha para receber outro.',
              'Se você não criou uma conta, ignore este e-mail: sem a confirmação, a conta não é ativada.',
            ],
            reason:
              'Você recebeu este e-mail porque este endereço foi usado para criar uma conta no Wish2Friends.',
          },
          'verify-email',
        );
        return Promise.resolve();
      },
    },
    socialProviders:
      googleClientIds.length > 0 && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: googleClientIds,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              prompt: 'select_account',
              // Same rule as e-mail sign-up: no session for an address nobody has verified.
              requireEmailVerification: true,
            },
          }
        : {},
  });
}

/**
 * Tells the owner when Google is connected to an account that already had a password: a link they
 * did not expect is the one signal that someone else controls a Google account with their address.
 * Accounts created through Google have no password row, so a plain sign-up sends nothing.
 */
async function notifyGoogleLinked(
  db: Database,
  mailer: Mailer,
  account: { providerId: string; userId: string },
): Promise<void> {
  if (account.providerId !== 'google') return;
  const [row] = await db
    .select({ email: users.email })
    .from(accounts)
    .innerJoin(users, eq(users.id, accounts.userId))
    .where(and(eq(accounts.userId, account.userId), eq(accounts.providerId, 'credential')))
    .limit(1);
  if (!row) return;
  sendInBackground(
    mailer,
    {
      to: row.email,
      subject: 'Google conectado à sua conta no Wish2Friends',
      preview: 'Agora você também pode entrar com o Google.',
      greeting: 'Olá!',
      intro: [
        'Sua conta no Wish2Friends foi conectada a uma conta Google com este mesmo e-mail.',
        'A partir de agora você pode entrar com o Google ou com seu e-mail e senha, como antes.',
      ],
      outro: [
        'Se não foi você, proteja sua conta Google (troque a senha dela) e crie uma nova senha no Wish2Friends com "Esqueci minha senha", na tela de entrada.',
      ],
      reason:
        'Você recebeu este e-mail porque uma conta Google foi conectada à conta do Wish2Friends ligada a este endereço.',
    },
    'google-linked',
  );
}

/**
 * Data minimization (ADR-0034): Better Auth would store data the app never reads.
 * - sessions: no IP address or user agent (no screen lists sessions; rate limiting is in memory);
 * - accounts: no Google OAuth tokens (the app never calls Google APIs after sign-in);
 * - users: no profile photo URL (never shown).
 * Each hook rewrites the row before it is written, on create and on update.
 */
const NO_SESSION_METADATA = { ipAddress: null, userAgent: null };
const NO_OAUTH_TOKENS = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
  scope: null,
};
const NO_PHOTO = { image: null };

function strip<T extends object>(fields: object) {
  return (data: T) => Promise.resolve({ data: { ...data, ...fields } });
}

const minimizationHooks = {
  session: {
    create: { before: strip(NO_SESSION_METADATA) },
    update: { before: strip(NO_SESSION_METADATA) },
  },
  account: {
    create: { before: strip(NO_OAUTH_TOKENS) },
    update: { before: strip(NO_OAUTH_TOKENS) },
  },
  user: {
    create: { before: strip(NO_PHOTO) },
    update: { before: strip(NO_PHOTO) },
  },
};

export type Auth = ReturnType<typeof createAuth>;
export const AUTH = Symbol('Auth');
