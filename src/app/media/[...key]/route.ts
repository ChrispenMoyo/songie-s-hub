import { NextResponse } from "next/server";
import { getObject } from "@/lib/server/storage";
import { isValidMediaKey } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

/**
 * Serves uploaded media by key. With local storage the bytes are streamed
 * from the persistent media directory; with S3 the request is redirected
 * to a short-lived signed URL. Keys are strictly validated, so this can
 * never be tricked into reading arbitrary files.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key: segments } = await ctx.params;
  const key = segments.join("/");

  if (!isValidMediaKey(key)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const env = await import("@/lib/env").then((mod) => mod.getEnv());
  if (env.mediaStorage === "s3") {
    const cfg = env.s3;
    if (!cfg) return new NextResponse("Storage not configured", { status: 500 });
    // Vercel's image CDN follows the presigned redirect; the local Next
    // image optimizer refuses redirects on internal URLs and would 500,
    // so everywhere else the bytes are streamed through getObject below.
    if (process.env.VERCEL) {
      const { s3SignedUrl } = await import("@/lib/server/storage");
      const signed = await s3SignedUrl(cfg, key, "GET", 300);
      return NextResponse.redirect(signed, 302);
    }
  }

  const data = await getObject(key);
  if (!data) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
