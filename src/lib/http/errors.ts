/**
 * What this file does:
 * Defines the typed HTTP error used for validation, auth, and business-rule rejections.
 * What calls it:
 * Guards, services, validation helpers, and app/api route handlers through handleRouteError().
 * What it calls:
 * The built-in Error class.
 * One thing a junior engineer would likely get wrong:
 * Throwing raw strings or generic errors, which collapses 401, 403, 404, and 422 into indistinguishable 500s.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}
