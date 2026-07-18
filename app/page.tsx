export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
      <div className="max-w-3xl rounded-[2rem] border border-ink/10 bg-white/90 p-10 shadow-panel backdrop-blur">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-ember">
          Workforce Access Operations
        </p>
        <h1 className="mt-4 font-display text-5xl leading-tight text-ink">
          A multi-tenant EOR and identity-governance platform built to teach backend product engineering.
        </h1>
        <p className="mt-6 text-lg leading-8 text-ink/75">
          The project combines worker onboarding, contracts, compliance tasks, access bundles, approval-based
          grant requests, temporary entitlements, and certification reviews into one realistic enterprise codebase.
        </p>
        <div className="mt-8 flex flex-wrap gap-4 text-sm">
          <a className="rounded-full bg-ink px-5 py-3 font-semibold text-white" href="/dashboard">
            Open Dashboard
          </a>
          <a
            className="rounded-full border border-ink/15 px-5 py-3 font-semibold text-ink"
            href="/dashboard/workers"
          >
            Explore Workflows
          </a>
        </div>
      </div>
    </main>
  );
}
