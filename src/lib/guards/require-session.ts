/**
 * What this file does:
 * Enforces that an API route has an authenticated actor before business logic executes.
 * What calls it:
 * Route handlers in app/api/**/route.ts.
 * What it calls:
 * src/lib/auth/session.ts for session resolution.
 * One thing a junior engineer would likely get wrong:
 * Reading auth context inside repositories, which hides trust boundaries and makes authorization order unclear.
 */
import type { SessionContext } from "@/src/lib/auth/session";
import { getSessionFromRequest } from "@/src/lib/auth/session";

export function requireSession(request: Request): SessionContext {
  return getSessionFromRequest(request);
}
