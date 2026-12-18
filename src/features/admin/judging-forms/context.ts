import { getFestival } from "@/lib/admin/api/festival";
import { judgingFormUsage, listJudgingForms } from "@/lib/admin/api/judging-forms";
import { sectionLabels } from "@/lib/admin/labels";
import { type ID, type SubmissionKind } from "@/lib/admin/types";

interface SectionOption {
  id: string;
  label: string;
}

export interface BuilderContext {
  sections: Record<SubmissionKind, SectionOption[]>;
  owners: Record<SubmissionKind, Record<string, string>>;
  defaults: Partial<Record<SubmissionKind, string>>;
  usage: number;
}

const kinds: SubmissionKind[] = ["art", "science"];

export async function builderContext(currentId?: ID): Promise<BuilderContext> {
  const [festival, forms, usage] = await Promise.all([
    getFestival(),
    listJudgingForms(),
    judgingFormUsage(),
  ]);
  const sections = Object.fromEntries(
    kinds.map((kind) => [
      kind,
      Object.entries(sectionLabels(kind, festival.topics)).map(([id, label]): SectionOption => ({
        id,
        label,
      })),
    ]),
  ) as Record<SubmissionKind, SectionOption[]>;
  const owners: Record<SubmissionKind, Record<string, string>> = { art: {}, science: {} };
  const defaults: Partial<Record<SubmissionKind, string>> = {};
  for (const form of forms) {
    if (form.id === currentId) continue;
    for (const section of form.sections) owners[form.kind][section] = form.name;
    if (form.isDefault) defaults[form.kind] = form.name;
  }
  return { sections, owners, defaults, usage: currentId ? (usage[currentId] ?? 0) : 0 };
}
