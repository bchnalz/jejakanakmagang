import "server-only";
import { OAuth2Client } from "google-auth-library";
import { sheets, sheets_v4 } from "@googleapis/sheets";
import { drive, drive_v3 } from "@googleapis/drive";
import { env } from "./env";

let client: OAuth2Client | null = null;
let sheetsApi: sheets_v4.Sheets | null = null;
let driveApi: drive_v3.Drive | null = null;

/** OAuth client acting as the app owner (refresh token from `npm run setup:token`). */
function ownerAuth(): OAuth2Client {
  if (!client) {
    client = new OAuth2Client(env.clientId, env.clientSecret);
    client.setCredentials({ refresh_token: env.refreshToken });
  }
  return client;
}

export function getSheets(): sheets_v4.Sheets {
  if (!sheetsApi) sheetsApi = sheets({ version: "v4", auth: ownerAuth() });
  return sheetsApi;
}

export function getDrive(): drive_v3.Drive {
  if (!driveApi) driveApi = drive({ version: "v3", auth: ownerAuth() });
  return driveApi;
}
