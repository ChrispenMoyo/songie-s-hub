import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Restrictive directives only. No `default-src`/`script-src` is set here, so
 * this never blocks Next's own scripts — it only prevents the site from being
 * framed and restricts where forms/base/frames may point.
 */
const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Native modules must stay outside the bundler: sharp loads its own libvips.
  serverExternalPackages: ["sharp"],
  // Admin image uploads travel through server actions; the app rejects
  // anything above MAX_UPLOAD_BYTES well before this transport ceiling.
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    // Uploaded media is normalised to WebP by the upload pipeline; the
    // optimiser only ever needs to re-encode/scale those plus SVG placeholders.
    formats: ["image/webp"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
          ...(isProduction
            ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
