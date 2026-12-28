import { apiSession, apiUrl } from "@/lib/api/session";
import { asApiError, messageFor } from "@/lib/api/errors";

export async function GET(request: Request) {
  if (!(await apiSession())) return new Response(messageFor(401), { status: 401 });
  try {
    const response = await fetch(apiUrl() + "/UserTemplate.xlsx", {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]),
    });
    if (!response.ok) return new Response(messageFor(response.status), { status: response.status });
    return new Response(response.body, {
      headers: {
        "Content-Disposition": 'attachment; filename="UserTemplate.xlsx"',
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (cause) {
    const error = asApiError(cause);
    return new Response(error.message, { status: error.status });
  }
}
