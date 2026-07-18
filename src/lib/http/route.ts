/**
 * What this file does:
 * Gives API routes a small, repeatable response and error-handling surface.
 * What calls it:
 * Route files under app/api/**/route.ts.
 * What it calls:
 * src/lib/http/errors.ts and zod error formatting when validation fails.
 * One thing a junior engineer would likely get wrong:
 * Repeating ad hoc try/catch blocks in every route until response shapes silently diverge.
 */
import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { HttpError } from "@/src/lib/http/errors";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, { status: 200, ...init });
}

export function jsonCreated<T>(data: T) {
  return NextResponse.json(data, { status: 201 });
}

export function jsonNoContent() {
  return new NextResponse(null, { status: 204 });
}

export async function parseJson<T>(request: Request): Promise<T> {
  return (await request.json()) as T;
}

export function handleRouteError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Invalid request payload.",
        issues: error.flatten(),
      },
      { status: 422 },
    );
  }

  if (error instanceof HttpError) {
    return NextResponse.json(
      {
        error: error.message,
        details: error.details,
      },
      { status: error.status },
    );
  }

  return NextResponse.json(
    {
      error: "Unexpected server error.",
    },
    { status: 500 },
  );
}

// ⚠️ SENIOR NOTE: Consistent error serialization is part of your public API contract;
// once clients depend on a shape, changing it casually becomes a breaking change.
