import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.organization.upsert({
    where: { slug: "acme-global" },
    update: {},
    create: {
      id: "org-acme",
      name: "Acme Global",
      slug: "acme-global",
      homeCountry: "US",
    },
  });

  await prisma.organization.upsert({
    where: { slug: "zenith-payroll" },
    update: {},
    create: {
      id: "org-zenith",
      name: "Zenith Payroll",
      slug: "zenith-payroll",
      homeCountry: "GB",
    },
  });

  await prisma.appUser.createMany({
    data: [
      {
        id: "user-platform-admin",
        email: "platform.admin@ops.example",
        name: "Morgan Platform",
        role: "PLATFORM_ADMIN",
      },
      {
        id: "user-org-owner-acme",
        organizationId: "org-acme",
        email: "owner@acme.example",
        name: "Olivia Owner",
        role: "ORG_OWNER",
      },
      {
        id: "user-hr-acme",
        organizationId: "org-acme",
        email: "hr@acme.example",
        name: "Harper HR",
        role: "HR_MANAGER",
      },
      {
        id: "user-it-acme",
        organizationId: "org-acme",
        email: "it@acme.example",
        name: "Isaac IT",
        role: "IT_ADMIN",
      },
      {
        id: "user-security-acme",
        organizationId: "org-acme",
        email: "security@acme.example",
        name: "Sana Security",
        role: "SECURITY_REVIEWER",
      },
      {
        id: "user-auditor-zenith",
        organizationId: "org-zenith",
        email: "audit@zenith.example",
        name: "Ari Auditor",
        role: "AUDITOR",
      },
    ],
    skipDuplicates: true,
  });

  await prisma.accessBundle.createMany({
    data: [
      {
        id: "bundle-payroll-admin",
        organizationId: "org-acme",
        name: "Payroll Admin",
        systemName: "payroll_admin",
        description: "Admin access for payroll operations and compensation changes.",
        sensitivity: "HIGH",
        permissionKeys: ["payroll:read", "payroll:write", "compensation:approve"],
      },
      {
        id: "bundle-hris-operator",
        organizationId: "org-acme",
        name: "HRIS Operator",
        systemName: "hris_operator",
        description: "Operational access for onboarding and worker profile maintenance.",
        sensitivity: "MODERATE",
        permissionKeys: ["workers:read", "workers:write", "documents:read"],
      },
    ],
    skipDuplicates: true,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
