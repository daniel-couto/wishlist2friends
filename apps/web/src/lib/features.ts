import 'server-only';
import { connection } from 'next/server';

/** Runtime flags read from the server's environment (not baked in at build time). */
export async function isGoogleSignInEnabled(): Promise<boolean> {
  await connection();
  return process.env.GOOGLE_SIGN_IN === 'on';
}
