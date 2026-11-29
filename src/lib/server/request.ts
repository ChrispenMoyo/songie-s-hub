import { rateLimit } from "../rate-limit";

/**
 * Best-effort client address. Only meaningful when the app runs behind a
 * reverse proxy that sets `X-Forwarded-For`; without one every visitor
 * shares the "unknown" bucket, so callers must give that bucket a
 * generous limit (see `ipRateLimit`).
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return "unknown";
}

/** Stricter for identifiable addresses, loose for the shared "unknown" bucket. */
export function ipRateLimit(ip: string, prefix: string, limit: number, windowMs: number) {
  return rateLimit(`${prefix}:ip:${ip}`, ip === "unknown" ? limit * 10 : limit, windowMs);
}
