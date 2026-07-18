/**
 * What this file does:
 * Renders the worker operations dashboard and posts worker-creation requests.
 * What calls it:
 * app/dashboard/workers/page.tsx.
 * What it calls:
 * src/hooks/useWorkers.ts.
 * One thing a junior engineer would likely get wrong:
 * Moving worker-creation business rules into the form component instead of treating the API as the source of truth.
 */
"use client";

import { useState } from "react";

import { useCreateWorker, useWorkers } from "@/src/hooks/useWorkers";

const emptyForm = {
  legalName: "",
  email: "",
  countryCode: "US",
  employmentType: "EMPLOYEE" as const,
  hireDate: new Date().toISOString(),
  annualSalaryUsd: 100000,
  currency: "USD",
};

export function WorkersPageClient() {
  const { data, isLoading, error } = useWorkers();
  const createWorker = useCreateWorker();
  const [form, setForm] = useState(emptyForm);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await createWorker.mutateAsync(form);
    setForm(emptyForm);
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.1fr,1.4fr]">
        <form onSubmit={onSubmit} className="rounded-3xl border border-ink/10 bg-white p-6 shadow-panel">
          <h2 className="font-display text-2xl">Create Worker</h2>
          <p className="mt-2 text-sm text-ink/70">
            The API creates the worker, active contract, and starter compliance tasks in one transaction.
          </p>

          <div className="mt-6 grid gap-4">
            <input
              className="rounded-2xl border border-ink/10 px-4 py-3"
              placeholder="Legal name"
              value={form.legalName}
              onChange={(event) => setForm((current) => ({ ...current, legalName: event.target.value }))}
            />
            <input
              className="rounded-2xl border border-ink/10 px-4 py-3"
              placeholder="Email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <input
                className="rounded-2xl border border-ink/10 px-4 py-3"
                placeholder="Country code"
                value={form.countryCode}
                onChange={(event) =>
                  setForm((current) => ({ ...current, countryCode: event.target.value.toUpperCase() }))
                }
              />
              <select
                className="rounded-2xl border border-ink/10 px-4 py-3"
                value={form.employmentType}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    employmentType: event.target.value as "EMPLOYEE" | "CONTRACTOR",
                  }))
                }
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="CONTRACTOR">Contractor</option>
              </select>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <input
                className="rounded-2xl border border-ink/10 px-4 py-3"
                type="number"
                value={form.annualSalaryUsd}
                onChange={(event) =>
                  setForm((current) => ({ ...current, annualSalaryUsd: Number(event.target.value) }))
                }
              />
              <input
                className="rounded-2xl border border-ink/10 px-4 py-3"
                value={form.currency}
                onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value }))}
              />
            </div>
          </div>

          <button
            className="mt-6 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={createWorker.isPending}
            type="submit"
          >
            {createWorker.isPending ? "Creating..." : "Create Worker"}
          </button>

          {createWorker.error ? (
            <p className="mt-3 text-sm text-red-700">{createWorker.error.message}</p>
          ) : null}
        </form>

        <section className="rounded-3xl border border-ink/10 bg-white p-6 shadow-panel">
          <h2 className="font-display text-2xl">Current Workforce</h2>
          <p className="mt-2 text-sm text-ink/70">
            Each worker card shows the active contract snapshot plus compliance task counts.
          </p>

          <div className="mt-6 grid gap-4">
            {isLoading ? <p>Loading workers...</p> : null}
            {error ? <p className="text-red-700">{error.message}</p> : null}
            {data?.workers.map((worker) => (
              <article key={worker.id} className="rounded-2xl border border-ink/10 bg-cloud/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{worker.legalName}</h3>
                    <p className="text-sm text-ink/70">
                      {worker.email} • {worker.countryCode}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p>{worker.workerStatus}</p>
                    <p className="text-ink/60">{worker.onboardingStatus}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-ink/75">
                  Active contract:{" "}
                  {worker.contracts[0]
                    ? `${worker.contracts[0].currency} ${worker.contracts[0].annualSalaryUsd.toLocaleString()}`
                    : "No active contract"}
                </p>
                <p className="mt-1 text-sm text-ink/75">
                  Compliance tasks: {worker.complianceTasks.length}
                </p>
              </article>
            ))}
          </div>
        </section>
      </section>
    </div>
  );
}

// ⚠️ SENIOR NOTE: UI state resets only after a successful mutation; clearing the form optimistically before the API returns can lose a user’s input on validation failures.
