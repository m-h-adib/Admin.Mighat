"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { adminButton } from "@/components/admin/button";
import { Card, CardHeader } from "@/components/admin/primitives";
import { DatePicker } from "@/components/admin/date-picker";
import { Field, Input, Textarea } from "@/components/admin/form";
import { Switch } from "@/components/admin/controls";
import { Confirm, Dialog, DialogContent, DialogTrigger } from "@/components/admin/overlay";
import { Table, Td, Th, Tr } from "@/components/admin/table";
import { useApiQuery } from "@/lib/api/queries";
import { type Result } from "@/lib/api/contracts";
import { formatNumber } from "@/lib/admin/format";
import {
  countLabel,
  dateLabel,
  Empty,
  integer,
  Problem,
  Resource,
  Save,
  text,
  useSave,
  WithLanguage,
} from "./shared";

type Period = Result<"GetPriods">[number];
type Section = Result<"GetSections">[number];
type Subsection = Result<"GetSubSections">[number];

export function Festival() {
  return (
    <>
      <PageHeader
        title="دوره‌ها و بخش‌ها"
        description="زمان‌بندی دوره‌ها، وضعیت پذیرش و شرایط ارسال هر بخش را مدیریت کنید."
      />
      <WithLanguage>{(languageId) => <FestivalContent languageId={languageId} />}</WithLanguage>
    </>
  );
}

function FestivalContent({ languageId }: { languageId: number }) {
  const periods = useApiQuery("GetPriods", { LanguageId: languageId });
  const sections = useApiQuery("GetSections", { LanguageId: languageId });
  return (
    <div className="flex flex-col gap-5">
      <Card className="overflow-hidden">
        <CardHeader title="دوره‌های جشنواره" action={<PeriodEditor languageId={languageId} />} />
        <div className="mt-4">
          <Resource query={periods}>
            {(items) =>
              !items.length ? (
                <Empty>برای این زبان دوره‌ای ثبت نشده است.</Empty>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      {[
                        "دوره",
                        "مهلت آثار هنری",
                        "مهلت مقالات",
                        "اختتامیه",
                        "آثار",
                        "مقالات",
                        "وضعیت",
                        "ویرایش",
                      ].map((x) => (
                        <Th key={x}>{x}</Th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <Tr key={row.id}>
                        <Td className="font-bold">{row.title}</Td>
                        <Td>{dateLabel(row.artDeadline)}</Td>
                        <Td>{dateLabel(row.articleDeadline)}</Td>
                        <Td>{dateLabel(row.closingDate)}</Td>
                        <Td>{countLabel(row.artNo)}</Td>
                        <Td>{countLabel(row.articleNo)}</Td>
                        <Td>{row.isActive ? "فعال" : "غیرفعال"}</Td>
                        <Td>
                          <PeriodEditor item={row} languageId={languageId} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              )
            }
          </Resource>
        </div>
      </Card>
      <Resource query={sections}>
        {(items) =>
          items.length ? (
            <div className="flex flex-col gap-5">
              {items.map((section) => (
                <SectionPanel key={section.id} section={section} />
              ))}
            </div>
          ) : (
            <Empty>بخشی برای این زبان تعریف نشده است.</Empty>
          )
        }
      </Resource>
    </div>
  );
}

const deadlines = [
  ["artDeadline", "مهلت آثار هنری"],
  ["articleDeadline", "مهلت مقالات"],
  ["closingDate", "اختتامیه"],
] as const;

function PeriodEditor({ item, languageId }: { item?: Period; languageId: number }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const add = useSave("AddPriod", close);
  const edit = useSave("EditPriod", close);
  const action = item ? edit : add;
  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        if (!action.pending) {
          action.reset();
          setOpen(state);
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className={adminButton({ variant: item ? "outline" : "primary", size: "sm" })}
        >
          {item ? (
            <>
              <Pencil aria-hidden />
              ویرایش
            </>
          ) : (
            <>
              <Plus aria-hidden />
              دوره تازه
            </>
          )}
        </button>
      </DialogTrigger>
      <DialogContent title={item ? "ویرایش دوره" : "دوره تازه"}>
        {open && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const body = {
                languageId,
                title: text(form, "title"),
                isActive: form.has("isActive"),
                artDeadline: text(form, "artDeadline") || null,
                articleDeadline: text(form, "articleDeadline") || null,
                closingDate: text(form, "closingDate") || null,
              };
              if (item) edit.save({ ...body, id: item.id });
              else add.save(body);
            }}
          >
            <Field label="عنوان دوره" required error={action.error?.fields.title}>
              <Input name="title" defaultValue={item?.title} required />
            </Field>
            {deadlines.map(([key, label]) => (
              <Field key={key} label={label} error={action.error?.fields[key]}>
                <DatePicker
                  name={key}
                  aria-label={label}
                  withTime
                  clearable
                  defaultValue={item?.[key] ?? undefined}
                />
              </Field>
            ))}
            <Switch
              name="isActive"
              defaultChecked={item?.isActive ?? false}
              label="دوره فعال باشد"
            />
            <Problem error={action.error} />
            <Save pending={action.pending} />
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SectionPanel({ section }: { section: Section }) {
  const action = useSave("ChangeStatusSection");
  const subs = useApiQuery("GetSubSections", {
    LanguageId: section.languageId,
    SectionId: section.id,
    SectionType: section.typeId,
  });
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={section.title}
        description={section.isActive ? "پذیرش باز است" : "پذیرش بسته است"}
      />
      <form
        className="flex flex-col gap-4 p-5"
        key={JSON.stringify(section)}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          action.save({
            id: section.id,
            isActive: form.has("isActive"),
            closeText: text(form, "closeText") || null,
          });
        }}
      >
        <Switch name="isActive" defaultChecked={section.isActive} label="پذیرش فعال باشد" />
        <Field label="پیام پایان پذیرش" error={action.error?.fields.closeText}>
          <Textarea name="closeText" rows={2} defaultValue={section.closeText ?? ""} />
        </Field>
        <Problem error={action.error} />
        <Save pending={action.pending}>ذخیره وضعیت بخش</Save>
      </form>
      <Resource query={subs}>
        {(items) =>
          items.length ? (
            <Table>
              <thead>
                <tr>
                  {[
                    "زیربخش",
                    "فرمت‌ها",
                    "حجم مجاز",
                    "تعداد ارسال",
                    "زمان مجاز",
                    "وضعیت",
                    "تنظیمات",
                  ].map((title) => (
                    <Th key={title}>{title}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <SubRow key={item.id} item={item} />
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty>زیربخشی برای این بخش تعریف نشده است.</Empty>
          )
        }
      </Resource>
    </Card>
  );
}

const limits = [
  ["maxSizeAllow", "حداکثر حجم"],
  ["maxAttemptAllow", "تعداد مجاز ارسال"],
  ["maxTimeAllow", "حداکثر زمان"],
] as const;
function SubRow({ item }: { item: Subsection }) {
  const [open, setOpen] = useState(false);
  const toggle = useSave("ChangeStatusSubSection");
  const edit = useSave("EditSubSection", () => setOpen(false));
  return (
    <Tr>
      <Td className="font-bold">{item.title}</Td>
      <Td>{item.extentions || "—"}</Td>
      {limits.map(([key]) => (
        <Td key={key}>{item[key] === null ? "—" : formatNumber(item[key])}</Td>
      ))}
      <Td>
        <Confirm
          trigger={
            <button
              disabled={toggle.pending}
              className={adminButton({ variant: item.isActive ? "subtle" : "outline", size: "sm" })}
            >
              {item.isActive ? "فعال" : "غیرفعال"}
            </button>
          }
          title={`«${item.title}» ${item.isActive ? "غیرفعال" : "فعال"} شود؟`}
          tone="primary"
          onConfirm={() => toggle.save({ SubSectionId: item.id })}
        />
        <Problem error={toggle.error} />
      </Td>
      <Td>
        <Dialog
          open={open}
          onOpenChange={(value) => {
            if (!edit.pending) {
              edit.reset();
              setOpen(value);
            }
          }}
        >
          <DialogTrigger asChild>
            <button className={adminButton({ size: "sm" })} disabled={toggle.pending}>
              ویرایش
            </button>
          </DialogTrigger>
          <DialogContent title="ویرایش زیربخش">
            {open && (
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  edit.save({
                    id: item.id,
                    title: text(form, "title"),
                    extentions: text(form, "extentions") || null,
                    maxSizeAllow: integer(form, "maxSizeAllow"),
                    maxAttemptAllow: integer(form, "maxAttemptAllow"),
                    maxTimeAllow: text(form, "maxTimeAllow") ? integer(form, "maxTimeAllow") : null,
                    help: text(form, "help") || undefined,
                    isActive: form.has("isActive"),
                  });
                }}
              >
                <Field label="عنوان" required>
                  <Input name="title" required defaultValue={item.title} />
                </Field>
                <Field label="پسوندهای مجاز">
                  <Input name="extentions" dir="ltr" defaultValue={item.extentions ?? ""} />
                </Field>
                <div className="grid gap-3 sm:grid-cols-3">
                  {limits.map(([key, label]) => (
                    <Field
                      key={key}
                      label={label}
                      required={key !== "maxTimeAllow"}
                      error={edit.error?.fields[key]}
                    >
                      <Input
                        name={key}
                        type="number"
                        step={1}
                        min={0}
                        required={key !== "maxTimeAllow"}
                        defaultValue={item[key] ?? ""}
                      />
                    </Field>
                  ))}
                </div>
                <Field label="راهنما">
                  <Textarea name="help" />
                </Field>
                <Switch name="isActive" label="فعال باشد" defaultChecked={item.isActive} />
                <Problem error={edit.error} />
                <Save pending={edit.pending} />
              </form>
            )}
          </DialogContent>
        </Dialog>
      </Td>
    </Tr>
  );
}
