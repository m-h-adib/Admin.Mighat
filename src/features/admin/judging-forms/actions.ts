"use server";

import { authorize } from "@/lib/admin/session";
import { denied, missing, revalidateAdmin } from "@/lib/admin/forms";
import { judgingFormSchema } from "@/lib/admin/schemas";
import {
  deleteJudgingForm,
  duplicateJudgingForm,
  getJudgingForm,
  judgingFormUsage,
  saveJudgingForm,
} from "@/lib/admin/api/judging-forms";
import { type ActionResult, type ID } from "@/lib/admin/types";

export async function saveJudgingFormAction(
  id: ID | undefined,
  draft: unknown,
): Promise<ActionResult> {
  if (!(await authorize("forms.edit"))) return denied;
  const parsed = judgingFormSchema.safeParse(draft);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, message: "چند مورد نیاز به اصلاح دارد.", fieldErrors };
  }
  const current = id ? await getJudgingForm(id) : undefined;
  if (id && !current) return missing;
  if (current?.isDefault && !parsed.data.isDefault) {
    return {
      ok: false,
      message: "هر بخش همیشه یک فرم پیش‌فرض دارد؛ برای تغییر، فرم دیگری را پیش‌فرض کنید.",
    };
  }

  const saved = await saveJudgingForm(id, parsed.data);
  if (!saved) return missing;
  revalidateAdmin();
  const notes = [
    saved.replacedDefault && `«${saved.replacedDefault}» دیگر پیش‌فرض نیست.`,
    saved.movedFrom.length > 0 && `بخش‌های انتخابی از «${saved.movedFrom.join("، ")}» برداشته شد.`,
  ].filter(Boolean);
  return {
    ok: true,
    id: saved.id,
    message: [id ? "فرم ذخیره شد." : "فرم ساخته شد.", ...notes].join(" "),
  };
}

export async function duplicateJudgingFormAction(id: ID): Promise<ActionResult> {
  if (!(await authorize("forms.edit"))) return denied;
  const copy = await duplicateJudgingForm(id);
  if (!copy) return missing;
  revalidateAdmin();
  return { ok: true, id: copy, message: "رونوشت ساخته شد؛ بخش‌هایش را انتخاب کنید." };
}

export async function deleteJudgingFormAction(id: ID): Promise<ActionResult> {
  if (!(await authorize("forms.edit"))) return denied;
  const form = await getJudgingForm(id);
  if (!form) return missing;
  if (form.isDefault) {
    return { ok: false, message: "فرم پیش‌فرض حذف نمی‌شود؛ اول فرم دیگری را پیش‌فرض کنید." };
  }
  if ((await judgingFormUsage())[id]) {
    return {
      ok: false,
      message: "با این فرم داوری ثبت شده و حذف آن کارنامه‌ها را ناقص می‌کند؛ بخش‌هایش را بردارید.",
    };
  }
  await deleteJudgingForm(id);
  revalidateAdmin();
  return { ok: true, message: "فرم حذف شد." };
}
