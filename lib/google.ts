import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { OAuth2Client } from "google-auth-library";
import { sheets, sheets_v4 } from "@googleapis/sheets";
import { drive, drive_v3 } from "@googleapis/drive";
import { env } from "./env";

let client: OAuth2Client | null = null;
let sheetsApi: sheets_v4.Sheets | null = null;
let driveApi: drive_v3.Drive | null = null;
let tokenReady: Promise<void> | null = null;

/** OAuth client acting as the app owner (refresh token from `npm run setup:token`). */
function ownerAuth(): OAuth2Client {
  if (!client) {
    client = new OAuth2Client(env.clientId, env.clientSecret);
    client.setCredentials({ refresh_token: env.refreshToken });
  }
  return client;
}

/**
 * The owner's access token (valid ~1 hour), shared between server instances via
 * the Next.js data cache so a cold start does not need an extra round trip to
 * Google's token endpoint. If the cached token has already expired, the OAuth
 * client notices (expiry_date) and refreshes it on its own.
 */
const cachedAccessToken = () =>
  unstable_cache(
    async () => {
      const c = new OAuth2Client(env.clientId, env.clientSecret);
      c.setCredentials({ refresh_token: env.refreshToken });
      await c.getAccessToken();
      return { access_token: c.credentials.access_token ?? "", expiry_date: c.credentials.expiry_date ?? 0 };
    },
    // Keyed by a hash of the refresh token, so re-running setup starts clean.
    ["google-owner-access-token", createHash("sha256").update(env.refreshToken).digest("hex").slice(0, 16)],
    { revalidate: 45 * 60 },
  )();

/** Call before using the APIs; loads a cached access token into the client once per instance. */
export function authReady(): Promise<void> {
  if (!tokenReady) {
    tokenReady = cachedAccessToken()
      .then((t) => {
        if (t.access_token) ownerAuth().setCredentials({ refresh_token: env.refreshToken, ...t });
      })
      .catch(() => {
        // Not fatal: the client fetches its own token on the first request.
      });
  }
  return tokenReady;
}

export function getSheets(): sheets_v4.Sheets {
  if (!sheetsApi) sheetsApi = sheets({ version: "v4", auth: ownerAuth() });
  return sheetsApi;
}

export function getDrive(): drive_v3.Drive {
  if (!driveApi) driveApi = drive({ version: "v3", auth: ownerAuth() });
  return driveApi;
}
