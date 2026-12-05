import { createHash, hkdfSync, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import type { Database } from '../../../shared/db/database.js';
import type { CurrentUser } from '../interface/http/current-user.js';
import { mobileRefreshTokens, sessions, users } from './identity.schema.js';

/** Access tokens are short-lived; the refresh token (rotating) keeps the app signed in. */
export const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AUDIENCE = 'w2f-mobile';
const ISSUER = 'w2f-api';

export interface TokenPair {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
}

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Token flow for the Android app (ADR-0025). Sign-in itself is Better Auth's (same password
 * rules, e-mail verification and session row); this class only turns that session into a
 * short-lived signed access token plus a rotating refresh token, and checks them on each request.
 */
export class MobileTokens {
  private readonly key: Uint8Array;

  constructor(
    private readonly db: Database,
    secret: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    // A dedicated key derived from the auth secret: no new secret to configure.
    this.key = new Uint8Array(hkdfSync('sha256', secret, 'w2f', 'w2f mobile access token v1', 32));
  }

  /** Issues the first pair for a Better Auth session token returned by sign-in. */
  async issueForSessionToken(sessionToken: string): Promise<TokenPair | null> {
    const [session] = await this.db
      .select({ id: sessions.id, userId: sessions.userId })
      .from(sessions)
      .where(eq(sessions.token, sessionToken))
      .limit(1);
    if (!session) return null;
    return this.issue(session.id, session.userId);
  }

  /** Rotates a refresh token. A reused token revokes the session (likely theft). */
  async refresh(refreshToken: string): Promise<TokenPair | null> {
    const now = this.now();
    const [row] = await this.db
      .select({
        id: mobileRefreshTokens.id,
        sessionId: mobileRefreshTokens.sessionId,
        usedAt: mobileRefreshTokens.usedAt,
        expiresAt: mobileRefreshTokens.expiresAt,
        userId: sessions.userId,
        sessionExpiresAt: sessions.expiresAt,
      })
      .from(mobileRefreshTokens)
      .innerJoin(sessions, eq(sessions.id, mobileRefreshTokens.sessionId))
      .where(eq(mobileRefreshTokens.tokenHash, hash(refreshToken)))
      .limit(1);
    if (!row) return null;
    if (row.usedAt) {
      await this.db.delete(sessions).where(eq(sessions.id, row.sessionId));
      return null;
    }
    if (row.expiresAt <= now || row.sessionExpiresAt <= now) return null;
    // Only one concurrent refresh wins the token.
    const claimed = await this.db
      .update(mobileRefreshTokens)
      .set({ usedAt: now })
      .where(and(eq(mobileRefreshTokens.id, row.id), isNull(mobileRefreshTokens.usedAt)))
      .returning({ id: mobileRefreshTokens.id });
    if (claimed.length === 0) return null;
    // Sliding session, like the web cookie session.
    await this.db
      .update(sessions)
      .set({ expiresAt: new Date(now.getTime() + REFRESH_TTL_MS), updatedAt: now })
      .where(eq(sessions.id, row.sessionId));
    return this.issue(row.sessionId, row.userId);
  }

  /** Ends the app session (all its tokens) when given any of its refresh tokens. */
  async signOut(refreshToken: string): Promise<void> {
    const [row] = await this.db
      .select({ sessionId: mobileRefreshTokens.sessionId })
      .from(mobileRefreshTokens)
      .where(eq(mobileRefreshTokens.tokenHash, hash(refreshToken)))
      .limit(1);
    if (row) await this.db.delete(sessions).where(eq(sessions.id, row.sessionId));
  }

  /** The user behind a valid access token whose session still exists, or null. */
  async verifyAccessToken(token: string): Promise<CurrentUser | null> {
    let sid: unknown;
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        audience: AUDIENCE,
        issuer: ISSUER,
        currentDate: this.now(),
      });
      sid = payload.sid;
    } catch {
      return null;
    }
    if (typeof sid !== 'string') return null;
    const [row] = await this.db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        emailVerified: users.emailVerified,
        sessionCreatedAt: sessions.createdAt,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, sid), gt(sessions.expiresAt, this.now())))
      .limit(1);
    return row ?? null;
  }

  private async issue(sessionId: string, userId: string): Promise<TokenPair> {
    const now = this.now();
    const refreshToken = randomBytes(32).toString('base64url');
    await this.db.insert(mobileRefreshTokens).values({
      sessionId,
      tokenHash: hash(refreshToken),
      createdAt: now,
      expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    });
    const iat = Math.floor(now.getTime() / 1000);
    const accessToken = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setAudience(AUDIENCE)
      .setIssuer(ISSUER)
      .setIssuedAt(iat)
      .setExpirationTime(iat + ACCESS_TTL_SECONDS)
      .sign(this.key);
    return { accessToken, accessTokenExpiresIn: ACCESS_TTL_SECONDS, refreshToken };
  }
}

export const MOBILE_TOKENS = Symbol('MobileTokens');
