import 'server-only';
import { connection } from 'next/server';

/** Public origin of the site, read at request time so one image serves any domain. */
export async function publicBaseUrl(): Promise<string> {
  await connection();
  return (process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}
