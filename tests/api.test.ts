import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { isOperation, login, operations } from "../src/lib/api/contracts";
import { ApiError, asApiError, invalidResponse, messageFor } from "../src/lib/api/errors";
import { callService, queryString } from "../src/lib/api/transport";
import { displayTime } from "../src/lib/jalali";

const base = "https://service.invalid";
const paging = { PageNumber: 1, PageSize: 20 };
const ok = (data: unknown) =>
  Response.json({ isSuccess: true, statusCode: 200, message: "ok", data });

function mockService(t: TestContext, reply: (req: Request) => Response) {
  return t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) =>
    reply(new Request(url, init)),
  );
}

test("the proxy only accepts supported actions and keeps sign-in separate", () => {
  for (const name of [
    "Login",
    "Register",
    "ConfirmRegister",
    "GetOneUser",
    "EditUser",
    "GetReviewForm",
    "AcceptArt",
    "AwaitingReviewArt",
    "ChooseArt",
    "RejectArt",
    "ReviewArt",
    "toString",
    "__proto__",
    "../GetUsers",
  ])
    assert.equal(isOperation(name), false, name);
  assert.equal(isOperation("GetUsers"), true);
  assert.equal(isOperation("GetArts"), true);
});

test("login and search keep their documented parameter names and omit empty filters", async (t) => {
  const calls: Request[] = [];
  mockService(t, (req) => {
    calls.push(req);
    return calls.length === 1
      ? ok({ name: "صالح", roles: ["Administrator"], token: "test-token" })
      : ok([{ id: 1, title: "قم" }]);
  });
  const result = await callService(base, login, { nationalcode: "1234567891" });
  assert.deepEqual(result.roles, ["Administrator"]);
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].url, base + "/api/Authentication/Login?nationalcode=1234567891");
  assert.equal(calls[0].headers.has("authorization"), false);
  assert.equal(calls[0].body, null);
  await callService(base, operations.GetProvinces, { term: " قم " });
  assert.equal(new URL(calls[1].url).searchParams.get("term"), "قم");
  assert.equal(queryString({ Term: "", ProvinceId: undefined, PriodId: 1 }), "?PriodId=1");
});

test("invalid parameters fail before any request is sent", async (t) => {
  const fetchMock = mockService(t, () => ok(null));
  for (const invalid of [
    paging,
    { ...paging, PriodId: 0 },
    { ...paging, PriodId: 1, PageNumber: -1 },
    { ...paging, PriodId: 1, Unknown: true },
  ]) {
    await assert.rejects(callService(base, operations.GetUsers, invalid), {
      name: "ApiError",
      status: 422,
    });
  }
  for (const filter of [
    { Status: 7 },
    { FromTime: "1" },
    { FromTime: "2026-03-20T00:00:00+03:30", ToTime: "2026-03-19T23:59:00+03:30" },
  ])
    await assert.rejects(callService(base, operations.GetArts, { ...paging, ...filter }), {
      status: 422,
    });
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("only confirmed pagination metadata is returned for arts", async (t) => {
  const meta = { page: 1, size: 20, totalItems: 0 };
  mockService(t, () => ok({ items: [], paging: meta }));
  const output = await callService(base, operations.GetArts, paging);
  assert.deepEqual(output, { paging: meta });
});

test("status updates use the documented query parameter and send the token as a header", async (t) => {
  const calls: Request[] = [];
  mockService(t, (req) => {
    calls.push(req);
    return ok(null);
  });
  await callService(base, operations.ChangeStatusSubSection, { SubSectionId: 4 }, "test-token");
  assert.equal(calls[0].method, "PUT");
  assert.equal(calls[0].url, base + "/api/Section/ChangeStatusSubSection?SubSectionId=4");
  assert.equal(calls[0].headers.get("authorization"), "Bearer test-token");
  assert.equal(calls[0].cache, "no-store");
  assert.equal(calls[0].redirect, "error");
  assert.equal(calls[0].body, null);
});

test("JSON writes preserve false values and nullable fields", async (t) => {
  const calls: Request[] = [];
  mockService(t, (req) => {
    calls.push(req);
    return ok(null);
  });
  const input = { id: 4, isActive: false, closeText: null };
  await callService(base, operations.ChangeStatusSection, input);
  assert.equal(calls[0].headers.get("content-type"), "application/json");
  assert.deepEqual(await calls[0].json(), input);
});

test("Excel imports use multipart form data and reject an empty or unrelated file", async (t) => {
  const calls: Request[] = [];
  mockService(t, (req) => {
    calls.push(req);
    return ok(null);
  });
  for (const file of [new File([], "saleh.xlsx"), new File(["x"], "saleh.txt")])
    await assert.rejects(callService(base, operations.ImportUsers, { PriodId: 1, File: file }), {
      status: 422,
    });
  await callService(base, operations.ImportUsers, {
    PriodId: "1",
    File: new File(["local"], "saleh.xlsx"),
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "POST");
  const form = await calls[0].formData();
  assert.equal(form.get("PriodId"), "1");
  assert.equal((form.get("File") as File).name, "saleh.xlsx");
});

test("a success HTTP status cannot hide an API failure or a malformed response", async (t) => {
  const responses = [
    Response.json({ isSuccess: false, statusCode: 400, message: "انتخاب دوره الزامی است." }),
    ok(null),
    new Response("<html/>"),
    Response.json(true),
    new Response(""),
  ];
  mockService(t, () => responses.shift()!);
  await assert.rejects(callService(base, operations.GetLanguages, {}), {
    status: 400,
    message: "انتخاب دوره الزامی است.",
  });
  for (let i = 0; i < 2; i++)
    await assert.rejects(callService(base, operations.GetLanguages, {}), {
      status: 502,
      message: invalidResponse,
    });
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      callService(base, operations.ChangeStatusSubSection, { SubSectionId: 2 }),
      { status: 502, message: invalidResponse },
    );
});

test("errors preserve safe Persian messages and translate English validation feedback", async (t) => {
  mockService(t, () =>
    Response.json(
      { title: "Validation failed", errors: { "$.title": ["The title field is required."] } },
      { status: 400 },
    ),
  );
  await assert.rejects(callService(base, operations.GetLanguages, {}), (error: unknown) => {
    assert(error instanceof ApiError);
    assert.equal(error.fields.title, "تکمیل این مقدار الزامی است.");
    assert.equal(error.message, messageFor(400));
    return true;
  });
  assert.equal(messageFor(400, "انتخاب دوره الزامی است."), "انتخاب دوره الزامی است.");
  assert.equal(messageFor(500, "خطای Exception"), messageFor(500));
  assert.equal(messageFor(400, "<b>خطا</b>"), messageFor(400));
  assert.equal(messageFor(403, "Forbidden"), "به این بخش دسترسی ندارید.");
});

test("login errors are distinct from session expiry, rate limits and connection timeouts", async (t) => {
  const responses = [
    new Response(null, { status: 404 }),
    new Response(null, { status: 401 }),
    new Response(null, { status: 429, headers: { "retry-after": "30" } }),
  ];
  mockService(t, () => responses.shift()!);
  await assert.rejects(callService(base, login, { nationalcode: "1234567891" }), {
    status: 404,
    message: /کد ملی/,
  });
  await assert.rejects(callService(base, operations.GetLanguages, {}), {
    status: 401,
    message: messageFor(401),
  });
  await assert.rejects(callService(base, operations.GetLanguages, {}), {
    status: 429,
    retryAfter: 30,
  });
  assert.equal(asApiError(new DOMException("timeout", "TimeoutError")).status, 504);
  assert.equal(asApiError(new TypeError("fetch failed")).status, 503);
});

test("time without an offset keeps the same clock reading in the Tehran date picker", () => {
  assert.equal(displayTime("2026-11-29T09:17:45.281"), "2026-11-29T09:17:45.281+03:30");
  assert.equal(displayTime("2026-11-29T09:17:45Z"), "2026-11-29T09:17:45Z");
});
