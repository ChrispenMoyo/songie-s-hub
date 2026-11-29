/**
 * Next.js instrumentation hook. Delegates to the Node-only bootstrap only
 * on the Node.js runtime — the dynamic relative import keeps `node:fs`
 * out of the Edge bundle.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { registerNodeBootstrap } = await import("./instrumentation-node");
  await registerNodeBootstrap();
}
