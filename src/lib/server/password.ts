import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/**
 * scrypt parameters. N=2^16, r=8 uses ~64 MB per hash, which is slow
 * enough to make offline cracking expensive and still well under a
 * second on a small server. They are stored with the hash so they can
 * be raised later without invalidating existing passwords.
 */
const SCRYPT_N = 2 ** 16;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY_BYTES = 256 * 1024 * 1024;

/** Bounds applied to parameters read back from a stored hash, so a tampered row cannot force huge allocations. */
const LIMITS = { n: [2 ** 8, 2 ** 20], r: [1, 16], p: [1, 8] } as const;

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 200;

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: n, r, p, maxmem: MAX_MEMORY_BYTES }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** Returns `scrypt$N$r$p$<salt>$<key>` (salt and key base64). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return ["scrypt", SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [n, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    n < LIMITS.n[0] ||
    n > LIMITS.n[1] ||
    r < LIMITS.r[0] ||
    r > LIMITS.r[1] ||
    p < LIMITS.p[0] ||
    p > LIMITS.p[1]
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4] ?? "", "base64");
  const expected = Buffer.from(parts[5] ?? "", "base64");
  if (salt.length === 0 || expected.length !== KEY_LENGTH) return false;

  const actual = await derive(password, salt, n, r, p);
  return timingSafeEqual(actual, expected);
}

let dummyHash: Promise<string> | undefined;

/**
 * A hash of an unguessable random string. Verifying against it when the
 * email does not exist costs the same as a real check, so response time
 * never reveals which accounts exist.
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(32).toString("base64url"));
  return dummyHash;
}
