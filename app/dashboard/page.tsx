const decisions = [
  "Multi-tenancy is first-class because both EOR and identity governance products serve many customer organizations.",
  "REST routes are thin; services own state transitions, transaction boundaries, and audit logging.",
  "Repositories are tenant-scoped so the code review surface for isolation stays explicit.",
  "Demo auth is header-based on purpose so session flow is visible in code without external setup.",
];

export default function DashboardHomePage() {
  return (
    <main className="space-y-8">
      <section className="grid gap-5 lg:grid-cols-4">
        {[
          ["Workers", "Profiles, contracts, and compliance tasks"],
          ["Grant Requests", "Approval-based access workflows"],
          ["Temporary Grants", "Time-bound entitlements and expiry job"],
          ["Certification", "Review cycles that can revoke live access"],
        ].map(([title, body]) => (
          <article key={title} className="rounded-3xl border border-ink/10 bg-white p-5 shadow-panel">
            <h2 className="font-display text-2xl">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-ink/70">{body}</p>
          </article>
        ))}
      </section>

      <section className="rounded-[2rem] border border-ink/10 bg-white p-8 shadow-panel">
        <h2 className="font-display text-3xl">Project Summary</h2>
        <p className="mt-4 max-w-4xl text-base leading-8 text-ink/80">
          This is a production-style learning project that merges an Employer of Record platform with an identity,
          access, and entitlement management portal. Organizations onboard workers, maintain contracts and
          compliance tasks, request access bundles, approve and provision temporary or permanent grants, and then
          certify that live access in formal review cycles. The architecture is deliberately backend-forward: route
          handlers stay thin, services own business rules, repositories own tenant-scoped queries, and docs trace
          real flows through actual files.
        </p>
      </section>

      <section className="rounded-[2rem] border border-ink/10 bg-white p-8 shadow-panel">
        <h2 className="font-display text-3xl">Major Architectural Decisions</h2>
        <ol className="mt-4 space-y-3 text-sm leading-7 text-ink/75">
          {decisions.map((decision, index) => (
            <li key={decision}>
              {index + 1}. {decision}
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-[2rem] border border-ink/10 bg-white p-8 shadow-panel">
        <h2 className="font-display text-3xl">Stack Choice</h2>
        <p className="mt-4 text-base leading-8 text-ink/80">
          The stack stays close to the requested defaults: Next.js with React and TypeScript, PostgreSQL with
          Prisma, Tailwind for UI structure, Zod for validation boundaries, React Query for API-driven client
          state, and REST routes because the request/response surface is important to study in a CRUD-heavy SaaS
          app. Prisma is the better fit here than Drizzle because the domain uses many related models and benefits
          from Prisma’s nested relation ergonomics in a teaching repo.
        </p>
      </section>

      <section className="rounded-[2rem] border border-ink/10 bg-white p-8 shadow-panel">
        <h2 className="font-display text-3xl">First Major Decision</h2>
        <p className="mt-4 text-base leading-8 text-ink/80">
          The first major decision was whether to build this as a single-organization app or a true multi-tenant
          SaaS. Realistic options were: a single-tenant app with future tenant retrofitting, soft tenant support
          only in the UI, platform-only tenancy with weak org scoping, or first-class tenant boundaries in the
          data model and repository layer. I chose first-class multi-tenancy because it best matches both problem
          domains, forces authorization boundaries to be explicit, and creates the right learning surface for
          tenant-scoped queries, cross-tenant leak prevention, and platform-vs-org permissions.
        </p>
        <p className="mt-4 text-sm leading-7 text-ink/70">
          A junior engineer might mostly notice that tenant ids are repetitive, a mid-level engineer should notice
          that the repetition is intentional and reviewable, and a senior engineer will worry about where one
          missing tenant filter could leak sensitive worker or entitlement data.
        </p>
      </section>
    </main>
  );
}
