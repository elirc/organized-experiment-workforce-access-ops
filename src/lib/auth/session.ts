/**
 * What this file does:
 * Converts incoming request headers into a typed application session and rejects unknown actors.
 * What calls it:
 * src/lib/guards/require-session.ts and any server-side code that needs actor context.
 * What it calls:
 * src/lib/auth/demo-users.ts to resolve the demo identity.
 * One thing a junior engineer would likely get wrong:
 * Treating a user id header as trusted without verifying that the tenant context also matches.
 */
import { headers } from "next/headers";

import { DEMO_SESSIONS, DEFAULT_DEMO_HEADERS } from "@/src/lib/auth/demo-users";
import { HttpError } from "@/src/lib/http/errors";

export interface SessionContext {
  userId: string;
  organizationId: string | null;
  organizationSlug: string | null;
  email: string;
  name: string;
  role: (typeof DEMO_SESSIONS)[number]["role"];
}

function resolveDemoSession(userId: string | null, organizationSlug: string | null): SessionContext {
  const fallbackUserId = userId ?? DEFAULT_DEMO_HEADERS.userId;
  const fallbackOrgSlug = organizationSlug ?? DEFAULT_DEMO_HEADERS.organizationSlug;

  const session = DEMO_SESSIONS.find(
    (record) =>
      record.userId === fallbackUserId &&
      (record.organizationSlug ?? fallbackOrgSlug) === fallbackOrgSlug,
  );

  if (!session) {
    throw new HttpError(401, "Unauthenticated request.");
  }

  return session;
}

export async function getSessionFromHeaders(): Promise<SessionContext> {
  const requestHeaders = await headers();
  return resolveDemoSession(
    requestHeaders.get("x-demo-user-id"),
    requestHeaders.get("x-demo-tenant-slug"),
  );
}

export function getSessionFromRequest(request: Request): SessionContext {
  return resolveDemoSession(
    request.headers.get("x-demo-user-id"),
    request.headers.get("x-demo-tenant-slug"),
  );
}

// ⚠️ SENIOR NOTE: This file is intentionally demo-only. In production the same API surface
// would sit on top of a real IdP assertion or signed session cookie, not caller-controlled headers.
