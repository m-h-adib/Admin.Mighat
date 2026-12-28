"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  operations,
  type Operation,
  type ReadOperation,
  type WriteOperation,
  type Input,
  type Result,
} from "./contracts";
import { ApiError, asApiError, invalidResponse, messageFor } from "./errors";
import { multipart, queryString } from "./transport";

const invalidates = {
  AddPriod: ["GetPriods", "GetPriodFilter", "GetArts", "GetUsers"],
  EditPriod: ["GetPriods", "GetPriodFilter", "GetArts", "GetUsers"],
  ChangeStatusSection: ["GetSections", "GetSubSections", "GetSectionFilter"],
  ChangeStatusSubSection: ["GetSubSections", "GetSectionFilter"],
  EditSubSection: ["GetSubSections", "GetSectionFilter", "GetArts"],
  SaveSetting: ["GetSetting"],
  ImportUsers: ["GetUsers", "GetPriods"],
} satisfies Record<WriteOperation, ReadOperation[]>;

const key = (name: ReadOperation) => ["miqat", name] as const;

async function request<K extends Operation>(
  name: K,
  input: Input<K>,
  signal?: AbortSignal,
): Promise<Result<K>> {
  const { method, encoding } = operations[name];
  const headers: Record<string, string> = { "x-miqat-request": "1" };
  let body: BodyInit | undefined;
  if (method !== "GET") {
    if (encoding === "file") body = multipart(input);
    else {
      body = JSON.stringify(input);
      headers["content-type"] = "application/json";
    }
  }
  const url = "/api/miqat/" + name + (method === "GET" ? queryString(input) : "");
  try {
    const response = await fetch(url, { headers, method, body, signal, cache: "no-store" });
    const json = await response.json().catch(() => null);
    if (!response.ok)
      throw new ApiError(
        response.status,
        json?.message ?? messageFor(response.status),
        json?.fields,
        json?.retryAfter,
      );
    if (!json || typeof json !== "object" || !("data" in json))
      throw new ApiError(502, invalidResponse);
    return json.data;
  } catch (error) {
    const problem = asApiError(error);
    if (method !== "GET" && (problem.status >= 500 || problem.status === 408))
      throw new ApiError(
        problem.status,
        "وضعیت ثبت تغییرات مشخص نیست. پیش از ارسال دوباره، اطلاعات را بازخوانی کنید.",
      );
    throw problem;
  }
}

export function useApiQuery<K extends ReadOperation>(name: K, input: Input<K>, enabled = true) {
  return useQuery<Result<K>, ApiError>({
    queryKey: [...key(name), input],
    enabled,
    queryFn: ({ signal }) => request(name, input, signal),
  });
}

export function useApiMutation<K extends WriteOperation>(name: K) {
  const client = useQueryClient();
  return useMutation<Result<K>, ApiError, Input<K>>({
    mutationKey: ["miqat", name],
    mutationFn: (input) => request(name, input),
    onSuccess: () =>
      Promise.all(
        invalidates[name].map((query) => client.invalidateQueries({ queryKey: key(query) })),
      ),
  });
}
