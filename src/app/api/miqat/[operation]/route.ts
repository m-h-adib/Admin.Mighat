import { type NextRequest } from "next/server";
import { operations, isOperation } from "@/lib/api/contracts";
import { ApiError, asApiError, invalidInput, messageFor } from "@/lib/api/errors";
import { apiSession, apiUrl, clearApiSession, demoMode } from "@/lib/api/session";
import { callService } from "@/lib/api/transport";

const headers = { "Cache-Control": "private, no-store" };
function fail(error: ApiError) {
  const { status, message, fields, retryAfter } = error;
  return Response.json({ message, fields, retryAfter }, { status, headers });
}

async function handler(request: NextRequest, { params }: RouteContext<"/api/miqat/[operation]">) {
  const { operation } = await params;
  if (demoMode || !isOperation(operation)) return fail(new ApiError(404, messageFor(404)));
  const endpoint = operations[operation];
  if (request.method !== endpoint.method) return fail(new ApiError(405, messageFor(405)));
  if (
    request.headers.get("x-miqat-request") !== "1" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(new ApiError(403, messageFor(403)));
  const session = await apiSession();
  if (!session && operation !== "GetProvinces") return fail(new ApiError(401, messageFor(401)));
  let input: unknown;
  try {
    if (request.method === "GET") input = Object.fromEntries(request.nextUrl.searchParams);
    else if (endpoint.encoding === "file") input = Object.fromEntries(await request.formData());
    else input = await request.json();
  } catch {
    return fail(new ApiError(400, invalidInput));
  }
  try {
    const result = await callService(
      apiUrl(),
      endpoint,
      input,
      operation === "GetProvinces" ? undefined : session?.token,
      request.signal,
    );
    return Response.json({ data: result }, { headers });
  } catch (cause) {
    const error = asApiError(cause);
    if (error.status === 401) {
      if (operation === "GetProvinces")
        return fail(new ApiError(502, "دریافت فهرست استان‌ها از سرویس عمومی ممکن نشد."));
      if (session) await clearApiSession();
    }
    return fail(error);
  }
}

export { handler as GET, handler as POST, handler as PUT };
