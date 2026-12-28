import { z } from "zod";
import { artOperations } from "./art";
import { festival } from "./festival";
import { site } from "./settings";
import { users } from "./users";

export const login = {
  method: "POST",
  path: "/api/Authentication/Login",
  encoding: "query",
  input: z.strictObject({ nationalcode: z.string().regex(/^\d{10}$/) }),
  output: z.object({
    name: z.string(),
    token: z.string().trim().min(1),
    roles: z.array(z.string()),
  }),
} as const;

export const operations = { ...artOperations, ...festival, ...users, ...site };
export type Operation = keyof typeof operations;
export type ReadOperation = {
  [K in Operation]: (typeof operations)[K]["method"] extends "GET" ? K : never;
}[Operation];
export type WriteOperation = Exclude<Operation, ReadOperation>;
export type Input<K extends Operation> = z.output<(typeof operations)[K]["input"]>;
export type Result<K extends Operation> = z.output<(typeof operations)[K]["output"]>;
export type Endpoint = (typeof operations)[Operation] | typeof login;

export function isOperation(value: string): value is Operation {
  return Object.hasOwn(operations, value);
}
