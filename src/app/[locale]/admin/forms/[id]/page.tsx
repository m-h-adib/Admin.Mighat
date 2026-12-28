import { type Metadata } from "next";
import { demoMode } from "@/lib/api/session";
import { notFound } from "next/navigation";
import { can } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/session";
import { getJudgingForm } from "@/lib/admin/api/judging-forms";
import { formatDateTime } from "@/lib/admin/format";
import { kindLabels } from "@/lib/admin/labels";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/admin/primitives";
import { FormBuilder } from "@/features/admin/judging-forms/FormBuilder";
import { builderContext } from "@/features/admin/judging-forms/context";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/forms/[id]">): Promise<Metadata> {
  if (!demoMode) return { title: "فرم داوری" };
  const form = await getJudgingForm((await params).id);
  return { title: form?.name ?? "فرم داوری" };
}

export default async function EditJudgingFormPage({
  params,
}: PageProps<"/[locale]/admin/forms/[id]">) {
  const viewer = await requirePermission("forms.view");
  const { id } = await params;
  const form = await getJudgingForm(id);
  if (!form) notFound();
  const context = await builderContext(id);
  return (
    <>
      <PageHeader
        back={{ href: "/admin/forms", label: "فرم‌های داوری" }}
        title={form.name}
        meta={
          <>
            <Badge tone="teal">{kindLabels[form.kind].many}</Badge>
            {form.isDefault && <Badge tone="gold">پیش‌فرض</Badge>}
            <span className="text-caption text-ink-muted">
              آخرین ویرایش: {formatDateTime(form.updatedAt)}
            </span>
          </>
        }
      />
      <FormBuilder
        key={form.id}
        form={form}
        initialKind={form.kind}
        canEdit={can(viewer, "forms.edit")}
        {...context}
      />
    </>
  );
}
