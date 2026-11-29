import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32, as used by ULID
const TIME_LENGTH = 10;
const RANDOM_LENGTH = 16;

/**
 * A ULID-shaped identifier: 26 chars, time-ordered (so keys sort by
 * upload date) and unguessable (80 random bits). Used for storage keys
 * because it is safe in URLs and file paths on every operating system.
 */
export function ulid(now: Date = new Date()): string {
  let time = "";
  let ms = BigInt(now.getTime());
  for (let i = 0; i < TIME_LENGTH; i += 1) {
    time = ALPHABET[Number(ms % 32n)] + time;
    ms /= 32n;
  }

  const bytes = randomBytes(RANDOM_LENGTH); // 256 % 32 === 0, so no modulo bias
  let random = "";
  for (let i = 0; i < RANDOM_LENGTH; i += 1) {
    random += ALPHABET[bytes[i]! % 32];
  }
  return time + random;
}
