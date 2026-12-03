/** An error with an HTTP status; `handle` in lib/auth.ts turns it into a JSON reply. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
