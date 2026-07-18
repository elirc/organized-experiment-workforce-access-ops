const navItems = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/workers", label: "Workers" },
  { href: "/dashboard/access-requests", label: "Access Requests" },
  { href: "/dashboard/reviews", label: "Reviews" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-7xl px-6 py-8">
      <header className="mb-8 flex flex-col gap-6 rounded-[2rem] border border-ink/10 bg-white/85 p-6 shadow-panel lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-ember">Tenant Demo: Acme Global</p>
          <h1 className="mt-3 font-display text-4xl text-ink">Workforce Access Ops</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-ink/70">
            Global workforce operations and entitlement governance share one tenant-aware backend.
          </p>
        </div>
        <nav className="flex flex-wrap gap-3 text-sm">
          {navItems.map((item) => (
            <a
              key={item.href}
              className="rounded-full border border-ink/10 bg-sand px-4 py-2 font-semibold text-ink"
              href={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
