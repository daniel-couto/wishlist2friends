/** What the rest of the app knows about the signed-in user. */
export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
  /** When the current sign-in happened; sensitive changes need a recent one (re-authentication). */
  readonly sessionCreatedAt: Date;
}
