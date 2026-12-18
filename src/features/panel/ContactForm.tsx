"use client";

import { useTranslations } from "next-intl";
import { type Locale } from "@/i18n/config";
import { persianDigits } from "@/lib/digits";
import { ActionForm, Field, Input, SubmitButton } from "@/components/admin/form";
import { saveContact } from "@/features/panel/actions";

export function ContactForm({ locale, phone }: { locale: Locale; phone: string }) {
  const t = useTranslations("Panel.profile");
  return (
    <ActionForm action={saveContact} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <input type="hidden" name="locale" value={locale} />
      <Field label={t("phone")} name="phone" hint={t("contactHint")} className="flex-1">
        <Input
          name="phone"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={locale === "fa" ? persianDigits(phone) : phone}
          className="h-11 text-start tabular-nums"
        />
      </Field>
      <SubmitButton className="h-11 sm:mt-7.5">{t("save")}</SubmitButton>
    </ActionForm>
  );
}
