import { z } from "zod";
import { date, empty, get, listQuery, option, page, queryId } from "./common";

const filters = z
  .strictObject({
    ...listQuery,
    PriodId: queryId.optional(),
    SectionId: queryId.optional(),
    Status: queryId.max(6).optional(),
    FromTime: date.optional(),
    ToTime: date.optional(),
    Sort: z.string().trim().min(1).optional(),
    SortDirection: z.enum(["asc", "desc"]).optional(),
  })
  .refine(
    (value) =>
      !value.FromTime || !value.ToTime || Date.parse(value.FromTime) <= Date.parse(value.ToTime),
    { path: ["ToTime"] },
  );
export const artOperations = {
  GetArts: get(
    "/api/Art/GetArts",
    filters,
    page(z.unknown()).transform(({ paging }) => ({ paging })),
  ),
  GetSectionFilter: get("/api/Art/GetSectionFilter", empty, z.array(option)),
  GetStatusFilter: get("/api/Art/GetStatusFilter", empty, z.array(option)),
};
