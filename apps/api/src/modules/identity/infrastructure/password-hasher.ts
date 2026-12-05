import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id parameters from the Better Auth docs example (64 MiB, 3 iterations, 4 lanes, 32-byte output),
 * which exceed the OWASP Password Storage Cheat Sheet minimum (19 MiB, 2 iterations, 1 lane).
 * Algorithm 2 = Argon2id in @node-rs/argon2.
 */
const OPTIONS = {
  algorithm: 2,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
  outputLen: 32,
} as const;

export const hashPassword = (password: string): Promise<string> => hash(password, OPTIONS);

export const verifyPassword = ({
  hash: digest,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> => verify(digest, password).catch(() => false);
