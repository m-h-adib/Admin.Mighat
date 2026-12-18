"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { defaultLocale, isLocale } from "@/i18n/config";
import { localizeHref } from "@/i18n/href";
import { latinDigits } from "@/lib/digits";
import { type ActionResult } from "@/lib/admin/types";
import { createSubmission, getPanelFestival, updateContact } from "@/lib/panel/api";
import { getParticipant } from "@/lib/panel/session";
import { getSubmissionRules, validateSubmission } from "@/lib/panel/submission";

function localeOf(formData: FormData) {
  const value = String(formData.get("locale"));
  return isLocale(value) ? value : defaultLocale;
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

export async function submitWork(
  _state: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const locale = localeOf(formData);
  const participant = await getParticipant();
  if (!participant) redirect(localizeHref("/login", locale));
  const t = await getTranslations({ locale, namespace: "Panel.submit.errors" });
  const festival = await getPanelFestival(participant.id);

  const kind = text(formData, "kind");
  if (kind !== "science" && kind !== "art") return { ok: false, message: t("kind") };
  if (!festival.intake[kind].open) return { ok: false, message: t("closed") };
  const category = text(formData, "category");
  const title = text(formData, "title");
  const summary = text(formData, "summary");
  const file = {
    name: text(formData, "fileName"),
    size: Number(latinDigits(text(formData, "fileSize"))),
  };

  const rules = getSubmissionRules(kind, category, festival);
  const errors = validateSubmission(
    { kind, category, title, summary, file, agree: formData.get("agree") === "on" },
    rules,
    locale,
    t,
  );

  if (Object.keys(errors).length > 0) return { ok: false, message: t("form"), fieldErrors: errors };

  const id = await createSubmission(participant.id, { kind, category, title, summary, file });
  redirect(localizeHref(`/works/${id}?sent=1`, locale));
}

export async function saveContact(
  _state: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const locale = localeOf(formData);
  const participant = await getParticipant();
  if (!participant) redirect(localizeHref("/login", locale));
  const t = await getTranslations({ locale, namespace: "Panel.profile" });
  const phone = latinDigits(text(formData, "phone")).replace(/[\s-]/g, "");
  if (!/^09\d{9}$/.test(phone))
    return { ok: false, message: t("phoneInvalid"), fieldErrors: { phone: t("phoneInvalid") } };
  await updateContact(participant.id, { phone });
  revalidatePath("/[locale]", "layout");
  return { ok: true, message: t("saved") };
}
