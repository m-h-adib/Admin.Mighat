import { z } from "zod";
import { type Endpoint, login } from "./contracts";
import { ApiError, asApiError, invalidInput, invalidResponse, messageFor } from "./errors";

const envelope = z.object({
  isSuccess: z.boolean(),
  statusCode: z.number().optional(),
  data: z.unknown().optional(),
  message: z.string().nullish(),
});
const errorShape = z.object({
  message: z.string().nullish(),
  title: z.string().nullish(),
  errors: z.record(z.string(), z.unknown()).optional(),
});
const defaultHeaders = { Accept: "application/json" };

export function queryString(data: object) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(data))
    if (v !== undefined && v !== null && v !== "") query.set(k, String(v));
  return query.size ? "?" + query.toString() : "";
}

export function multipart(data: object) {
  const body = new FormData();
  for (const [k, v] of Object.entries(data)) body.append(k, v instanceof Blob ? v : String(v));
  return body;
}

function requestError(status: number, body: unknown, after: string | null, isLogin: boolean) {
  const error = errorShape.safeParse(body).data;
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(error?.errors ?? {})) {
    const key = k.replace(/^\$\./, "");
    if (!/^[a-zA-Z][\w.[\]]*$/.test(key) || key === "constructor" || key === "prototype") continue;
    fields[key] = messageFor(422, Array.isArray(v) ? v[0] : v);
  }
  const message =
    isLogin && [401, 404].includes(status)
      ? "حسابی با این کد ملی پیدا نشد یا امکان ورود ندارد."
      : messageFor(status, error?.message ?? error?.title);
  const retry = after && /^\d+$/.test(after) ? Number(after) : undefined;
  return new ApiError(status, message, fields, retry);
}

export async function callService<T extends Endpoint>(
  baseUrl: string,
  endpoint: T,
  raw: unknown,
  token?: string,
  signal?: AbortSignal,
): Promise<z.output<T["output"]>> {
  const parsed = endpoint.input.safeParse(raw);
  if (!parsed.success) {
    const fields = Object.fromEntries(
      parsed.error.issues.map((issue) => [issue.path.join("."), "این مقدار معتبر نیست."]),
    );
    throw new ApiError(422, invalidInput, fields);
  }
  const { method, encoding, path } = endpoint;
  const data = parsed.data;
  const headers = new Headers(defaultHeaders);
  if (token) headers.set("Authorization", "Bearer " + token);
  const url = baseUrl + path + (encoding === "query" ? queryString(data) : "");
  let body: BodyInit | undefined;
  if (encoding === "json") {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(data);
  }
  if (encoding === "file") body = multipart(data);
  const timeout = AbortSignal.timeout(encoding === "file" ? 90000 : 20000);
  let response: Response, text: string;
  try {
    response = await fetch(url, {
      headers,
      method,
      body,
      redirect: "error",
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    text = await response.text();
  } catch (error) {
    throw asApiError(error);
  }
  let json: unknown;
  if (text.trim()) {
    try {
      json = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError(502, invalidResponse);
    }
  }
  const result = envelope.safeParse(json).data;
  if (!response.ok || result?.isSuccess === false || (result?.statusCode ?? 0) >= 400) {
    const status = !response.ok
      ? response.status
      : result?.statusCode && result.statusCode >= 400 && result.statusCode < 600
        ? result.statusCode
        : 400;
    throw requestError(status, json, response.headers.get("retry-after"), endpoint === login);
  }
  if (method !== "GET" && endpoint !== login) {
    if (!result) throw new ApiError(502, invalidResponse);
    return null as z.output<T["output"]>;
  }
  const output = endpoint.output.safeParse(result?.data);
  if (!result || !output.success) throw new ApiError(502, invalidResponse);
  return output.data as z.output<T["output"]>;
}
