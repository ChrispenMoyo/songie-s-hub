import { createHash, randomBytes } from "node:crypto";
import { and, eq, lt, or } from "drizzle-orm";
import type { Db } from "../db";
import { adminSessions, adminUsers } from "../db/schema";

export const SESSION_COOKIE_NAME = "sh_admin_session";

/** Hard limit from sign-in, no matter how active the session is. */
export const SESSION_ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000;
/** Expired after this much inactivity. */
export const SESSION_IDLE_MS = 12 * 60 * 60 * 1000;
/** `last_seen_at` is persisted at most this often to avoid a write on every request. */
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type AdminUserRow = typeof adminUsers.$inferSelect;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isSessionTokenShape(value: string | undefined): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

export function createSession(
  db: Db,
  input: { userId: number; userAgent: string | null; now?: Date },
): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const now = input.now ?? new Date();
  const expiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_MS);
  db.insert(adminSessions)
    .values({
      id: hashToken(token),
      userId: input.userId,
      createdAt: now,
      expiresAt,
      lastSeenAt: now,
      userAgent: input.userAgent?.slice(0, 300) ?? null,
    })
    .run();
  return { token, expiresAt };
}

export function findValidSession(
  db: Db,
  token: string,
  now: Date = new Date(),
): { session: typeof adminSessions.$inferSelect; user: AdminUserRow } | null {
  const row = db
    .select({ session: adminSessions, user: adminUsers })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(eq(adminSessions.id, hashToken(token)))
    .get();
  if (!row) return null;
  if (row.session.expiresAt.getTime() <= now.getTime()) return null;
  if (row.session.lastSeenAt.getTime() + SESSION_IDLE_MS <= now.getTime()) return null;
  if (!row.user.isActive) return null;
  return row;
}

/** Sliding expiry. Cheap no-op when touched recently. */
export function touchSession(db: Db, sessionId: string, now: Date = new Date()): void {
  db.update(adminSessions)
    .set({ lastSeenAt: now })
    .where(and(eq(adminSessions.id, sessionId), lt(adminSessions.lastSeenAt, new Date(now.getTime() - TOUCH_INTERVAL_MS))))
    .run();
}

export function deleteSession(db: Db, token: string): void {
  db.delete(adminSessions).where(eq(adminSessions.id, hashToken(token))).run();
}

/** Housekeeping; safe to call from any admin request. */
export function deleteExpiredSessions(db: Db, now: Date = new Date()): void {
  const idleBefore = new Date(now.getTime() - SESSION_IDLE_MS);
  db.delete(adminSessions)
    .where(or(lt(adminSessions.expiresAt, now), lt(adminSessions.lastSeenAt, idleBefore)))
    .run();
}
