import { type Metadata } from "next";
import { ClipboardList, FilePlus2, Pencil } from "lucide-react";
import { cn } from "@/lib/cn";
import { can } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/session";
import { getFestival } from "@/lib/admin/api/festival";
import { judgingFormUsage, listJudgingForms } from "@/lib/admin/api/judging-forms";
import { kindLabels, sectionLabels } from "@/lib/admin/labels";
import { formatNumber } from "@/lib/admin/format";
import { scoreFields } from "@/lib/admin/scoring";
import { type JudgingForm, type SubmissionKind } from "@/lib/admin/types";
import { adminButton } from "@/components/admin/button";
import { PageHeader } from "@/components/admin/page-header";
import { Badge, Card, CardHeader, EmptyState } from "@/components/admin/primitives";
import { AdminLink } from "@/features/admin/navigation";

export const metadata: Metadata = { title: "فرم‌های داوری" };

const kinds: SubmissionKind[] = ["art", "science"];

export default async function JudgingFormsPage() {
  const viewer = await requirePermission("forms.view");
  const [forms, usage, festival] = await Promise.all([
    listJudgingForms(),
    judgingFormUsage(),
    getFestival(),
  ]);
  const canEdit = can(viewer, "forms.edit");

  return (
    <>
      <PageHeader
        title="فرم‌های داوری"
        description="فرمی که داوران برای امتیازدهی پر می‌کنند. هر بخش یک فرم پیش‌فرض دارد و برای بخش‌هایی مثل فیلم می‌توانید فرم جداگانه بسازید."
      />
      <div className="flex flex-col gap-4">
        {kinds.map((kind) => {
          const labels = sectionLabels(kind, festival.topics);
          const own = forms.filter((form) => form.kind === kind);
          const overridden = new Set(own.flatMap((form) => form.sections));
          const coveredByDefault = Object.keys(labels).filter((id) => !overridden.has(id)).length;
          return (
            <Card key={kind} className="overflow-hidden">
              <CardHeader
                title={kindLabels[kind].many}
                description={kind === "art" ? "بخش‌های هنری" : "محورهای علمی"}
                action={
                  canEdit && (
                    <AdminLink
                      href={`/admin/forms/new?kind=${kind}`}
                      className={adminButton({ variant: "outline", size: "sm" })}
                    >
                      <FilePlus2 aria-hidden />
                      فرم تازه
                    </AdminLink>
                  )
                }
              />
              {own.length === 0 ? (
                <EmptyState icon={ClipboardList} title="هنوز فرمی ساخته نشده است." />
              ) : (
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {own.map((form) => (
                    <FormRow
                      key={form.id}
                      form={form}
                      used={usage[form.id] ?? 0}
                      canEdit={canEdit}
                      usage={
                        form.isDefault
                          ? `برای ${formatNumber(coveredByDefault)} ${kind === "art" ? "بخش" : "محور"}ی که فرم جداگانه ندارند`
                          : form.sections.map((id) => labels[id] ?? id).join("، ")
                      }
                    />
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

function FormRow({
  form,
  used,
  usage,
  canEdit,
}: {
  form: JudgingForm;
  used: number;
  usage: string;
  canEdit: boolean;
}) {
  const criteria = scoreFields(form.fields).length;
  const questions = form.fields.length - criteria;
  const unused = !form.isDefault && form.sections.length === 0;
  return (
    <li className={cn("flex flex-wrap items-center gap-4 px-5 py-4", unused && "opacity-70")}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-btn-sm bg-green-900 text-gold-light">
        <ClipboardList className="size-5" aria-hidden />
      </span>
      <div className="min-w-40 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <AdminLink
            href={`/admin/forms/${form.id}`}
            className="text-sm font-bold text-ink hover:text-teal"
          >
            {form.name}
          </AdminLink>
          {form.isDefault && <Badge tone="gold">پیش‌فرض</Badge>}
          {unused && <Badge>بدون کاربرد</Badge>}
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-2xs text-ink-muted">
          {!unused && <span>{usage}</span>}
          <span>
            {formatNumber(criteria)} معیار امتیازی
            {questions > 0 && ` · ${formatNumber(questions)} پرسش دیگر`}
          </span>
          {used > 0 && <span>{formatNumber(used)} داوری ثبت‌شده</span>}
        </p>
      </div>
      <AdminLink
        href={`/admin/forms/${form.id}`}
        className={adminButton({ variant: "outline", size: "sm" })}
      >
        <Pencil aria-hidden />
        {canEdit ? "ویرایش" : "مشاهده"}
      </AdminLink>
    </li>
  );
}
