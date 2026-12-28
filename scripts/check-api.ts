import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { login, operations } from "../src/lib/api/contracts";

type Schema = { $ref?: string; properties?: Record<string, Schema> };
type Operation = {
  parameters?: { name: string; in: string }[];
  requestBody?: { content: Record<string, { schema: Schema }> };
};
type Spec = {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};

const files = process.argv.slice(2);
assert(files.length, "Pass local Swagger JSON files for Admin and Public.");
const routes = new Map<string, { operation: Operation; spec: Spec }>();
for (const file of files) {
  const spec: Spec = JSON.parse(readFileSync(file, "utf8"));
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!/^(get|post|put|delete|patch|head|options|trace)$/.test(method)) continue;
      const key = method.toUpperCase() + " " + path;
      assert(!routes.has(key), "Duplicate route " + key);
      routes.set(key, { operation, spec });
    }
  }
}

function compareFields(actual: Schema, expected: Schema, spec: Spec, name: string) {
  if (expected.$ref) {
    const key = expected.$ref.split("/").at(-1)!;
    expected = spec.components.schemas[key];
    assert(expected, "Unknown schema " + key);
  }
  assert.deepEqual(
    Object.keys(actual.properties ?? {}).sort(),
    Object.keys(expected.properties ?? {}).sort(),
    name,
  );
  for (const [key, field] of Object.entries(expected.properties ?? {})) {
    compareFields(actual.properties![key], field, spec, name + "." + key);
  }
}

const active = [login, ...Object.values(operations)];
for (const endpoint of active) {
  const key = endpoint.method + " " + endpoint.path;
  const route = routes.get(key);
  assert(route, "Missing route " + key);
  const { operation, spec } = route;
  const fields = z.toJSONSchema(endpoint.input, { io: "input", unrepresentable: "any" }) as Schema;
  const query =
    operation.parameters?.filter((param) => param.in === "query").map((param) => param.name) ?? [];
  assert.deepEqual(
    endpoint.encoding === "query" ? Object.keys(fields.properties ?? {}).sort() : [],
    query.sort(),
    key,
  );
  if (endpoint.encoding !== "query") {
    const mime = endpoint.encoding === "json" ? "application/json" : "multipart/form-data";
    const body = operation.requestBody?.content[mime];
    assert(body, "Missing " + mime + " for " + key);
    compareFields(fields, body.schema, spec, key);
  } else assert(!operation.requestBody, "Unexpected body for " + key);
  routes.delete(key);
}

console.log("Verified request paths, methods and field names for %d operations.", active.length);
console.log("Operations outside the active client (%d)", routes.size);
for (const key of [...routes.keys()].sort()) console.log(key);
