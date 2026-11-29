import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { adminUsers } from "../db/schema";
import { getDummyHash, hashPassword, verifyPassword, PASSWORD_MIN_LENGTH } from "./password";
import { clientIp, ipRateLimit } from "./request";
import {
  createSession,
  deleteSession,
  deleteExpiredSessions,
  findValidSession,
  isSessionTokenShape,
  SESSION_COOKIE_NAME,
  touchSession,
  type AdminUserRow,
} from "./session-store";

const MAX_FAILED_LOGINS = 8;
const LOGIN_LOCK_MINUTES = 20;

export type AdminSessionUser = Pick<AdminUserRow, "id" | "email" | "name" | "role">;

/**
 * Reads the session for the current request. Works in Server Components,
 * Server Actions and Route Handlers. Performs routine session
 * housekeeping (sliding expiry, cleanup of expired rows).
 */
export async function getSessionUser(): Promise<AdminSessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!isSessionTokenShape(token)) return null;

  const db = getDb();
  const row = await findValidSession(db, token);
  if (!row) return null;

  try {
    await touchSession(db, row.session.id);
  } catch {
    // A failed touch must never break an authenticated request.
  }
  return { id: row.user.id, email: row.user.email, name: row.user.name, role: row.user.role };
}

/** Guard for admin pages. Redirects signed-out users to the login screen. */
export async function requireAdmin(): Promise<AdminSessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  return user;
}

/**
 * Guard for server actions. Returns null instead of redirecting so the
 * caller can produce a clean error response for programmatic callers.
 */
export async function getAdminOrNull(): Promise<AdminSessionUser | null> {
  return getSessionUser();
}

export type LoginResult = { ok: true } | { ok: false; message: string };

/** Verifies credentials, applies lockout, and creates the session cookie. */
export async function login(email: string, password: string): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === "" || password === "") {
    return { ok: false, message: "Enter your email and password." };
  }

  const headerList = await headers();
  const ip = clientIp(headerList);
  const throttle = ipRateLimit(ip, "admin-login", 10, 10 * 60 * 1000);
  if (!throttle.ok) {
    return {
      ok: false,
      message: `Too many attempts. Please try again in about ${throttle.retryAfterSec} seconds.`,
    };
  }

  const db = getDb();
  const userRows = await db.select().from(adminUsers).where(eq(adminUsers.email, normalizedEmail));
  const user = userRows[0];

  const failure = await verifyAgainst(user, password);
  if (failure !== null) {
    if (user) {
      const attempts = user.failedLoginAttempts + 1;
      await db
        .update(adminUsers)
        .set({
          failedLoginAttempts: attempts,
          lockedUntil:
            attempts >= MAX_FAILED_LOGINS
              ? new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000)
              : user.lockedUntil,
        })
        .where(eq(adminUsers.id, user.id));
    }
    return { ok: false, message: failure };
  }

  // Success: reset counters, create session, clean up old rows.
  await db
    .update(adminUsers)
    .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(adminUsers.id, user!.id));

  const cookieStore = await cookies();
  const { token, expiresAt } = await createSession(db, {
    userId: user!.id,
    userAgent: headerList.get("user-agent"),
  });
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.APP_URL?.startsWith("https://"),
    expires: expiresAt,
    path: "/",
  });

  await deleteExpiredSessions(db);
  return { ok: true };
}

/** Returns the user-facing failure message, or null when the credentials are valid. */
async function verifyAgainst(
  user: AdminUserRow | undefined,
  password: string,
): Promise<string | null> {
  if (!user || !user.isActive) {
    await verifyPassword(password, await getDummyHash());
    return "Incorrect email or password.";
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000));
    return `This account is temporarily locked. Try again in about ${minutes} minute(s).`;
  }
  const valid = await verifyPassword(password, user.passwordHash);
  return valid ? null : "Incorrect email or password.";
}

/** Ends the current session and clears the cookie. */
export async function logout(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (isSessionTokenShape(token)) {
    await deleteSession(getDb(), token);
  }
  store.delete(SESSION_COOKIE_NAME);
}

/** For the create-admin CLI and tests: hashed password + user creation in one place. */
export async function createAdminUser(input: {
  email: string;
  name: string;
  password: string;
  role?: "owner" | "manager";
}): Promise<{ id: number }> {
  if (input.password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  }
  const db = getDb();
  const passwordHash = await hashPassword(input.password);
  const rows = await db
    .insert(adminUsers)
    .values({
      email: input.email.trim().toLowerCase(),
      name: input.name.trim(),
      passwordHash,
      role: input.role ?? "owner",
    })
    .returning({ id: adminUsers.id });
  return rows[0]!;
}
