import { type Metadata } from "next";
import { requirePermission } from "@/lib/admin/session";
import { readOption } from "@/lib/admin/params";
import { PageHeader } from "@/components/admin/page-header";
import { FormBuilder } from "@/features/admin/judging-forms/FormBuilder";
import { builderContext } from "@/features/admin/judging-forms/context";

export const metadata: Metadata = { title: "فرم داوری تازه" };

export default async function NewJudgingFormPage({
  searchParams,
}: PageProps<"/[locale]/admin/forms/new">) {
  await requirePermission("forms.edit");
  const [params, context] = await Promise.all([searchParams, builderContext()]);
  const kind = readOption(params, "kind", ["art", "science"] as const) ?? "art";
  return (
    <>
      <PageHeader
        back={{ href: "/admin/forms", label: "فرم‌های داوری" }}
        title="فرم داوری تازه"
        description="پرسش‌ها و معیارها را بچینید و در پیش‌نمایش ببینید داور چه می‌بیند."
      />
      <FormBuilder initialKind={kind} canEdit {...context} />
    </>
  );
}
