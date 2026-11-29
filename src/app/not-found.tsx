import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { STORE_NAME } from "@/lib/constants";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-surface-muted px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">404</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
        This page has wandered off
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        The page you are looking for does not exist or has moved. The shop is still right where you
        left it, though.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Back to {STORE_NAME}</ButtonLink>
        <ButtonLink href="/shop" variant="outline">
          Browse the shop
        </ButtonLink>
      </div>
      <p className="mt-6 text-sm text-text-muted">
        Need help?{" "}
        <Link href="/contact" className="font-semibold text-primary hover:underline">
          Contact us
        </Link>
      </p>
    </div>
  );
}
