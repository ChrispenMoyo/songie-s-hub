/**
 * Creates or resets admin accounts. No passwords are ever hardcoded —
 * they come from arguments or are generated randomly and printed once.
 *
 *   pnpm admin:create                        # interactive prompts
 *   pnpm admin:create -- --email a@b.c --name Owner   # generates a password
 *   pnpm admin:reset-password -- --email a@b.c        # prints a new password
 *
 * For automation: pipe the password via stdin with --password-stdin.
 */
import { createInterface } from "node:readline/promises";
import { randomBytes } from "node:crypto";
import { stdin, stdout } from "node:process";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { adminUsers } from "../src/lib/db/schema";
import { createAdminUser } from "../src/lib/server/auth";
import { PASSWORD_MIN_LENGTH } from "../src/lib/server/password";

interface Args {
  command: "create" | "reset-password";
  email?: string;
  name?: string;
  role?: "owner" | "manager";
  useStdinPassword: boolean;
}

function parseArgs(argv: string[]): Args {
  const command = argv[0] === "reset-password" ? "reset-password" : "create";
  const args: Args = { command, useStdinPassword: false };
  for (let i = 1; i < argv.length; i += 1) {
    switch (argv[i]) {
      case "--email":
        args.email = argv[++i];
        break;
      case "--name":
        args.name = argv[++i];
        break;
      case "--role":
        args.role = argv[++i] === "manager" ? "manager" : "owner";
        break;
      case "--password-stdin":
        args.useStdinPassword = true;
        break;
      default:
        console.error(`Unknown argument: ${argv[i]}`);
        process.exit(2);
    }
  }
  return args;
}

function generatePassword(): string {
  // ~26 chars of URL-safe randomness, comfortably above the minimum length.
  return randomBytes(20).toString("base64url");
}

async function ask(question: string, fallback?: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  const answer = (await rl.question(question)).trim();
  rl.close();
  return answer === "" ? (fallback ?? "") : answer;
}

async function readStdinPassword(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stdin) chunks.push(chunk as Buffer);
  const password = Buffer.concat(chunks).toString("utf8").trim();
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`The password provided on stdin is shorter than ${PASSWORD_MIN_LENGTH} characters.`);
  }
  return password;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  let email = args.email ?? (await ask("Admin email: "));
  email = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  const existing = getDb().select().from(adminUsers).where(eq(adminUsers.email, email)).get();

  if (args.command === "create" && existing) {
    throw new Error(`An admin with email ${email} already exists. Use reset-password to change the password.`);
  }
  if (args.command === "reset-password" && !existing) {
    throw new Error(`No admin with email ${email} exists. Use create to add one.`);
  }

  const password = args.useStdinPassword ? await readStdinPassword() : generatePassword();

  if (args.command === "create") {
    const name = args.name ?? (await ask("Display name: ", "Store Owner"));
    const role = args.role ?? "owner";
    const { id } = await createAdminUser({ email, name, password, role });
    console.log(`Created admin #${id} (${email}, role: ${role}).`);
  } else {
    const { hashPassword } = await import("../src/lib/server/password");
    getDb()
      .update(adminUsers)
      .set({ passwordHash: await hashPassword(password), failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(adminUsers.email, email))
      .run();
    console.log(`Password reset for ${email}. All existing sessions remain valid; sign in again.`);
  }

  if (!args.useStdinPassword) {
    console.log("");
    console.log(`Password for ${email}: ${password}`);
    console.log("Store it in your password manager now — it is not shown again.");
  } else {
    console.log("Password set from stdin.");
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
