"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-surface-muted px-4 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-primary-strong sm:text-3xl">
        Please try again
      </h1>
      <p className="mt-3 max-w-md text-text-muted">
        An unexpected error occurred. It has nothing to do with your order list — it is safe to try
        again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-7 inline-flex min-h-11 items-center rounded-lg bg-primary px-6 font-semibold text-white hover:bg-primary-strong"
      >
        Try again
      </button>
    </div>
  );
}
