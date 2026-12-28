import "server-only";
import { cache } from "react";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { sealData, unsealData } from "iron-session";
import { z } from "zod";
import { login } from "./contracts";
import { ApiError } from "./errors";
import { callService } from "./transport";

export const demoMode = process.env.MIQAT_DATA_MODE === "demo";
const cookieName = "miqat-session";
const ttl = 12 * 60 * 60;
const payload = login.output.extend({ key: z.string(), origin: z.string() });
const hasAdmin = (roles: string[]) => roles.includes("Administrator");

export function apiUrl() {
  const url = z.url({ protocol: /^https?$/ }).safeParse(process.env.MIQAT_API_URL);
  if (!url.success) throw new ApiError(500, "نشانی سرویس در سرور تنظیم نشده است.");
  return url.data.replace(/\/+$/, "");
}

function options() {
  const password = process.env.MIQAT_SESSION_SECRET;
  if (!password || password.length < 32)
    throw new ApiError(500, "کلید نشست در سرور تنظیم نشده است.");
  return { password, ttl };
}

export const apiSession = cache(async () => {
  if (demoMode) return null;
  const value = (await cookies()).get(cookieName)?.value;
  if (!value) return null;
  try {
    const result = payload.safeParse(await unsealData(value, options()));
    return result.success && result.data.origin === apiUrl() && hasAdmin(result.data.roles)
      ? result.data
      : null;
  } catch {
    return null;
  }
});

export async function loginAdmin(nationalcode: string) {
  const seal = options();
  const origin = apiUrl();
  const session = await callService(origin, login, { nationalcode });
  if (!hasAdmin(session.roles)) throw new ApiError(403, "این حساب دسترسی مدیریت سامانه را ندارد.");
  const value = await sealData({ ...session, origin, key: randomUUID() }, seal);
  if (value.length > 3900)
    throw new ApiError(500, "ذخیرهٔ نشست ممکن نشد. با پشتیبانی تماس بگیرید.");
  const jar = await cookies();
  jar.set(cookieName, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttl,
  });
  jar.delete("miqat-role");
}

export async function clearApiSession() {
  (await cookies()).delete(cookieName);
}
