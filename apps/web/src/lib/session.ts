import 'server-only';
import { MeSchema } from '@w2f/contracts';
import { serverGet } from './server-api';

/** The signed-in user, or null. Reads cookies: call only inside a <Suspense> boundary. */
export function getCurrentUser() {
  return serverGet('/v1/me', MeSchema, { onUnauthorized: 'null' });
}

/** The signed-in user, redirecting to the sign-in page (and back to `returnTo`) when absent. */
export async function requireUser(returnTo: string) {
  const user = await serverGet('/v1/me', MeSchema, { returnTo });
  if (!user) throw new Error('unreachable: serverGet redirects on 401');
  return user;
}
