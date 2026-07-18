/**
 * What this file does:
 * Exposes worker listing and worker creation endpoints for the dashboard.
 * What calls it:
 * src/hooks/useWorkers.ts.
 * What it calls:
 * src/lib/guards/require-session.ts, src/lib/guards/require-permission.ts, src/lib/validation/workerSchemas.ts, and src/services/workerService.ts.
 * One thing a junior engineer would likely get wrong:
 * Combining auth, validation, and business writes inline until the route becomes the only place the workflow can live.
 */
import { permissions } from "@/src/lib/permissions/permissions";
import { requirePermission } from "@/src/lib/guards/require-permission";
import { requireSession } from "@/src/lib/guards/require-session";
import { handleRouteError, jsonCreated, jsonOk, parseJson } from "@/src/lib/http/route";
import { createWorkerSchema, listWorkersQuerySchema } from "@/src/lib/validation/workerSchemas";
import { workerService } from "@/src/services/workerService";

export async function GET(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.workersRead);

    const query = listWorkersQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries()),
    );

    const workers = await workerService.listWorkers(session, query);
    return jsonOk({ workers });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = requireSession(request);
    requirePermission(session, permissions.workersWrite);

    const input = createWorkerSchema.parse(await parseJson(request));
    const worker = await workerService.createWorker(session, input);
    return jsonCreated({ worker });
  } catch (error) {
    return handleRouteError(error);
  }
}

// ⚠️ SENIOR NOTE: The rejection order matters. We authenticate and authorize before parsing deep business input
// so unauthorized callers do not get a schema oracle for free.
