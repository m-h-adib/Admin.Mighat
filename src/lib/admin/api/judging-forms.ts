import { db, newId, nowIso } from "@/lib/admin/store";
import { formFor } from "@/lib/admin/scoring";
import { type JudgingFormInput } from "@/lib/admin/schemas";
import { type ID, type JudgingForm, type Submission } from "@/lib/admin/types";

export async function listJudgingForms(): Promise<JudgingForm[]> {
  return [...db.judgingForms].sort(
    (a, b) =>
      a.kind.localeCompare(b.kind) ||
      Number(b.isDefault) - Number(a.isDefault) ||
      a.name.localeCompare(b.name, "fa"),
  );
}

export async function getJudgingForm(id: ID): Promise<JudgingForm | undefined> {
  return db.judgingForms.find((form) => form.id === id);
}

export async function judgingFormFor(
  submission: Pick<Submission, "kind" | "category">,
): Promise<JudgingForm | undefined> {
  return formFor(db.judgingForms, submission.kind, submission.category);
}

export async function judgingFormUsage(): Promise<Record<ID, number>> {
  const usage: Record<ID, number> = {};
  for (const submission of db.submissions) {
    for (const assignment of submission.assignments) {
      if (assignment.formId && assignment.total !== undefined) {
        usage[assignment.formId] = (usage[assignment.formId] ?? 0) + 1;
      }
    }
  }
  return usage;
}

export interface SaveResult {
  id: ID;
  movedFrom: string[];
  replacedDefault?: string;
}

export async function saveJudgingForm(
  id: ID | undefined,
  input: JudgingFormInput,
): Promise<SaveResult | undefined> {
  const existing = id ? db.judgingForms.find((form) => form.id === id) : undefined;
  if (id && !existing) return undefined;
  const kind = existing?.kind ?? input.kind;
  const formId = existing?.id ?? newId();
  const others = db.judgingForms.filter((form) => form.kind === kind && form.id !== formId);

  let replacedDefault: string | undefined;
  if (input.isDefault) {
    for (const form of others) {
      if (form.isDefault) {
        form.isDefault = false;
        replacedDefault = form.name;
      }
    }
  }

  const taken = new Set(input.sections);
  const movedFrom: string[] = [];
  for (const form of others) {
    const kept = form.sections.filter((section) => !taken.has(section));
    if (kept.length !== form.sections.length) {
      form.sections = kept;
      form.updatedAt = nowIso();
      movedFrom.push(form.name);
    }
  }

  const next: JudgingForm = {
    id: formId,
    name: input.name,
    kind,
    isDefault: input.isDefault,
    sections: input.isDefault ? [] : input.sections,
    fields: input.fields,
    updatedAt: nowIso(),
  };
  if (existing) Object.assign(existing, next);
  else db.judgingForms.push(next);
  return { id: formId, movedFrom, replacedDefault };
}

export async function duplicateJudgingForm(id: ID): Promise<ID | undefined> {
  const source = db.judgingForms.find((form) => form.id === id);
  if (!source) return undefined;
  const copy: JudgingForm = {
    ...source,
    id: newId(),
    name: `رونوشت ${source.name}`,
    isDefault: false,
    sections: [],
    fields: source.fields.map((field) =>
      field.type === "choice" ? { ...field, options: [...field.options] } : { ...field },
    ),
    updatedAt: nowIso(),
  };
  db.judgingForms.push(copy);
  return copy.id;
}

export async function deleteJudgingForm(id: ID) {
  db.judgingForms = db.judgingForms.filter((form) => form.id !== id);
}
