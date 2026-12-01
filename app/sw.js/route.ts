import { readFileSync } from "node:fs";
import { join } from "node:path";

// The service worker, stamped with this deploy's build id. Rendered once at
// build time; a new deploy gives a new worker, which triggers the update notice.
export const dynamic = "force-static";

const BUILD = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || String(Date.now())).slice(0, 12);

export function GET() {
  const src = readFileSync(join(process.cwd(), "lib/sw-template.js"), "utf8").replace("__JAM_BUILD__", BUILD);
  return new Response(src, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
