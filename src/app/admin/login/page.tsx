import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/lib/server/auth";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { clientIp } from "@/lib/server/request";
import { STORE_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

async function loginAction(formData: FormData): Promise<void> {
  "use server";
  const headerList = await headers();
  const ip = clientIp(headerList);
  const throttle = rateLimit(`admin-login-form:${ip}`, 10, 10 * 60 * 1000);
  if (!throttle.ok) {
    redirect(`/admin/login?error=${encodeURIComponent("Too many attempts. Please wait a few minutes.")}`);
  }
  const result = await login(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
  if (!result.ok) {
    redirect(`/admin/login?error=${encodeURIComponent(result.message)}`);
  }
  redirect("/admin");
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-muted px-4">
      <div className="w-full max-w-sm">
        <p className="text-center text-lg font-extrabold tracking-tight text-primary-strong">
          {STORE_NAME}
        </p>
        <p className="mt-1 text-center text-sm text-text-muted">Store admin</p>

        <form
          action={loginAction}
          className="mt-6 space-y-4 rounded-(--radius-card) border border-border bg-surface p-6 shadow-(--shadow-card)"
        >
          {error && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-primary-strong">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              autoFocus
              className="mt-1.5 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 hover:border-muted focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-semibold text-primary-strong">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="mt-1.5 w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 hover:border-muted focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 w-full rounded-lg bg-primary font-semibold text-white hover:bg-primary-strong"
          >
            Sign in
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-text-muted">
          Admin accounts are created by the owner via the setup script — there is no public sign-up.{" "}
          <Link href="/" className="font-semibold text-primary hover:underline">
            Back to the shop
          </Link>
        </p>
      </div>
    </div>
  );
}
