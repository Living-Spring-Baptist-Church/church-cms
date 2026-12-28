import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { logWarning } from "@config/logger";
import { ROUTES } from "@core/data/routes.data";
import { processRevalidationRequest } from "@core/services/revalidation/revalidation.service";

const HTTP_OK = 200;

function revalidateRoute(path: string) {
  if (path === ROUTES.home) {
    revalidatePath(ROUTES.home, "layout");
    return;
  }
  revalidatePath(path);
}

/** On-demand revalidation called by the staff dashboard after publishing or unpublishing content. */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const result = processRevalidationRequest({
    authorizationHeader: request.headers.get("authorization"),
    body,
    expectedSecret: process.env.REVALIDATION_SECRET,
    revalidatePath: revalidateRoute,
  });
  if (result.status !== HTTP_OK) {
    logWarning("Revalidation request rejected", String(result.status));
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ revalidated: result.revalidated }, { status: result.status });
}
