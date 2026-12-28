"use client";

import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/admin/primitives";
import { Field, Input, FormSection } from "@/components/admin/form";
import { DatePicker } from "@/components/admin/date-picker";
import { Switch } from "@/components/admin/controls";
import { useApiQuery } from "@/lib/api/queries";
import { type Result } from "@/lib/api/contracts";
import { Problem, Resource, Save, WithLanguage, useSave, Empty } from "./shared";

type Settings = NonNullable<Result<"GetSetting">>;
const fields = {
  site: { siteName: "نام سایت", slogan: "شعار سایت" },
  contact: { tel: "تلفن", email: "ایمیل", addrress: "نشانی", responseHours: "ساعت پاسخ‌گویی" },
  socialNetwork: {
    eitaaUrl: "لینک ایتا",
    eitaaIdentifier: "شناسه ایتا",
    baleUrl: "لینک بله",
    baleIdentifier: "شناسه بله",
    rubikaUrl: "لینک روبیکا",
    rubikaIdentifier: "شناسه روبیکا",
    telegramUrl: "لینک تلگرام",
    telegramIdentifier: "شناسه تلگرام",
    instagramUrl: "لینک اینستاگرام",
    instagramIdentifier: "شناسه اینستاگرام",
    aparatUrl: "لینک آپارات",
    aparatIdentifier: "شناسه آپارات",
  },
  home: {
    hizamStrip: "نوار حزام",
    festivalStatistics: "آمار جشنواره",
    lastNews: "آخرین اخبار",
    participationSteps: "مراحل شرکت",
    inviteToSend: "دعوت به ارسال اثر",
    selectedWorks: "آثار منتخب",
    selectedUsers: "شرکت‌کنندگان منتخب",
    commonQuestions: "پرسش‌های متداول",
    endStrip: "نوار پایانی",
    autoStatisticsSection: "محاسبه خودکار آمار",
    numberOfNews: "تعداد خبرها",
    numberOfSelectedWorks: "تعداد آثار منتخب",
    workNo: "تعداد آثار",
    sectionNo: "تعداد بخش‌ها",
    priodNo: "تعداد دوره‌ها",
  },
  notif: {
    isShowNotificationBar: "نمایش نوار اطلاع‌رسانی",
    notificationBarText: "متن نوار",
    notificationBarUrl: "لینک نوار",
    notificationBarUrlTitle: "عنوان لینک",
    notificationBarStartDate: "شروع نمایش",
    notificationBarEndDate: "پایان نمایش",
  },
} satisfies { [S in keyof Settings]: Record<keyof Settings[S], string> };
const titles = {
  site: "هویت سایت",
  contact: "اطلاعات تماس",
  socialNetwork: "شبکه‌های اجتماعی",
  home: "صفحه اول",
  notif: "نوار اطلاع‌رسانی",
};
const numberKeys = new Set([
  "numberOfNews",
  "numberOfSelectedWorks",
  "workNo",
  "sectionNo",
  "priodNo",
]);
export function Site() {
  return (
    <>
      <PageHeader
        title="تنظیمات سایت"
        description="اطلاعات هر زبان به‌صورت جداگانه ذخیره می‌شود."
      />
      <WithLanguage>{(id) => <SiteContent languageId={id} />}</WithLanguage>
    </>
  );
}

function SiteContent({ languageId }: { languageId: number }) {
  const query = useApiQuery("GetSetting", { LanguageId: languageId });
  return (
    <Resource query={query}>
      {(settings) =>
        settings ? (
          <SettingsForm key={languageId} initial={settings} languageId={languageId} />
        ) : (
          <Empty>برای این زبان تنظیماتی یافت نشد.</Empty>
        )
      }
    </Resource>
  );
}

function SettingsForm({ initial, languageId }: { initial: Settings; languageId: number }) {
  const [draft, setDraft] = useState(initial);
  const { save, pending, error } = useSave("SaveSetting");
  return (
    <Card className="p-5 sm:p-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save({ ...draft, languageId });
        }}
      >
        <fieldset disabled={pending} className="min-w-0">
          {(Object.keys(fields) as (keyof Settings)[]).map((section) => (
            <FormSection key={section} title={titles[section]}>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {Object.entries(fields[section]).map(([key, label]) => {
                  const name = section + "." + key;
                  const value = (
                    draft[section] as Record<string, string | boolean | number | null>
                  )[key];
                  const set = (next: typeof value) =>
                    setDraft((previous) => ({
                      ...previous,
                      [section]: { ...previous[section], [key]: next },
                    }));
                  const numeric = numberKeys.has(key);
                  if ((section === "home" && !numeric) || key === "isShowNotificationBar")
                    return (
                      <Switch
                        key={name}
                        name={name}
                        label={label}
                        checked={value === true}
                        onCheckedChange={set}
                      />
                    );
                  const type = numeric
                    ? "number"
                    : key === "email"
                      ? "email"
                      : key.endsWith("Url")
                        ? "url"
                        : "text";
                  return (
                    <Field key={name} label={label} error={error?.fields[name]}>
                      {key.endsWith("Date") ? (
                        <DatePicker
                          name={name}
                          aria-label={label}
                          withTime
                          clearable
                          value={String(value ?? "")}
                          onChange={(next) => set(next ?? null)}
                        />
                      ) : (
                        <Input
                          name={name}
                          type={type}
                          dir={type === "text" ? "auto" : "ltr"}
                          value={String(value ?? "")}
                          min={numeric ? 0 : undefined}
                          onChange={(event) =>
                            set(
                              event.target.value === ""
                                ? null
                                : numeric
                                  ? Number(event.target.value)
                                  : event.target.value,
                            )
                          }
                        />
                      )}
                    </Field>
                  );
                })}
              </div>
            </FormSection>
          ))}
        </fieldset>
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <Problem error={error} />
          <Save pending={pending}>ذخیره تنظیمات</Save>
        </div>
      </form>
    </Card>
  );
}
