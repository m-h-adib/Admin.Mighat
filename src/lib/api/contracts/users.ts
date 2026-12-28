import { z } from "zod";
import {
  date,
  empty,
  get,
  id,
  listQuery,
  option,
  optionalText,
  page,
  queryId,
  write,
} from "./common";

const user = z.object({
  id,
  name: optionalText,
  nationalCode: optionalText,
  mobile: optionalText,
  karvan: optionalText,
  province: optionalText,
  articleNo: z.number().nullish(),
  artNo: z.number().nullish(),
  registerDate: date.nullable(),
});
export const users = {
  GetProvinces: get(
    "/api/Authentication/GetProvinces",
    z.strictObject({ term: z.string().trim().optional() }),
    z.array(option),
  ),
  GetPriodFilter: get(
    "/api/User/GetPriodFilter",
    empty,
    z.array(option.extend({ isDefault: z.boolean() })),
  ),
  GetUsers: get("/api/User/GetUsers", z.strictObject(listQuery), page(user)),
  ImportUsers: write(
    "POST",
    "/api/User/ImportUsers",
    z.strictObject({
      PriodId: queryId,
      File: z
        .file()
        .min(1)
        .refine((file) => /\.xlsx?$/i.test(file.name)),
    }),
    "file",
  ),
};
