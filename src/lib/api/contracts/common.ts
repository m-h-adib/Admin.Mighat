import { z } from "zod";

export const id = z.number().int().positive();
export const queryId = z.coerce.number().int().positive();
export const empty = z.strictObject({});
export const option = z.object({ id, title: z.string() });
export const language = z.strictObject({ LanguageId: queryId });
export const date = z.iso
  .datetime({ local: true, offset: true })
  .refine((value) => Number.isFinite(Date.parse(value)));
export const optionalText = z.string().nullable();
export const listQuery = {
  PriodId: queryId,
  ProvinceId: queryId.optional(),
  Term: z.string().trim().optional(),
  PageNumber: queryId.max(2147483647),
  PageSize: queryId.max(2147483647),
};
export const page = <S extends z.ZodType>(item: S) =>
  z.object({
    items: z.array(item),
    paging: z.object({
      page: z.number().int().nonnegative(),
      size: id,
      totalItems: z.number().int().nonnegative(),
    }),
  });

export function get<I extends z.ZodType, O extends z.ZodType>(path: string, input: I, output: O) {
  return { method: "GET", path, encoding: "query", input, output } as const;
}

export function write<I extends z.ZodType>(
  method: "POST" | "PUT",
  path: string,
  input: I,
  encoding: "query" | "json" | "file" = "json",
) {
  return { method, path, encoding, input, output: z.null() } as const;
}
