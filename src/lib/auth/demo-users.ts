/**
 * What this file does:
 * Defines demo identities and the default browser session headers for the learning app.
 * What calls it:
 * src/lib/auth/session.ts reads the lookup table and src/lib/http/api-client.ts sends the default headers.
 * What it calls:
 * Nothing; this is static auth seed data for the demo environment.
 * One thing a junior engineer would likely get wrong:
 * Mixing demo-session shortcuts directly into route handlers instead of isolating them behind a single auth module.
 */
import type { UserRole } from "@prisma/client";

export interface DemoSessionRecord {
  userId: string;
  organizationId: string | null;
  organizationSlug: string | null;
  email: string;
  name: string;
  role: UserRole;
}

export const DEFAULT_DEMO_HEADERS = {
  userId: "user-org-owner-acme",
  organizationSlug: "acme-global",
};

export const DEMO_SESSIONS: DemoSessionRecord[] = [
  {
    userId: "user-platform-admin",
    organizationId: null,
    organizationSlug: null,
    email: "platform.admin@ops.example",
    name: "Morgan Platform",
    role: "PLATFORM_ADMIN",
  },
  {
    userId: "user-org-owner-acme",
    organizationId: "org-acme",
    organizationSlug: "acme-global",
    email: "owner@acme.example",
    name: "Olivia Owner",
    role: "ORG_OWNER",
  },
  {
    userId: "user-hr-acme",
    organizationId: "org-acme",
    organizationSlug: "acme-global",
    email: "hr@acme.example",
    name: "Harper HR",
    role: "HR_MANAGER",
  },
  {
    userId: "user-it-acme",
    organizationId: "org-acme",
    organizationSlug: "acme-global",
    email: "it@acme.example",
    name: "Isaac IT",
    role: "IT_ADMIN",
  },
  {
    userId: "user-security-acme",
    organizationId: "org-acme",
    organizationSlug: "acme-global",
    email: "security@acme.example",
    name: "Sana Security",
    role: "SECURITY_REVIEWER",
  },
  {
    userId: "user-auditor-zenith",
    organizationId: "org-zenith",
    organizationSlug: "zenith-payroll",
    email: "audit@zenith.example",
    name: "Ari Auditor",
    role: "AUDITOR",
  },
];
