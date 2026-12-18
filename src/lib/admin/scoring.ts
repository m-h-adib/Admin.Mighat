import {
  type FormField,
  type ID,
  type JudgingForm,
  type ScoreField,
  type SubmissionKind,
} from "@/lib/admin/types";

export const scoreFields = (fields: readonly FormField[]) =>
  fields.filter((field): field is ScoreField => field.type === "score");

export function weightShares(fields: readonly FormField[]): Record<ID, number> {
  const scored = scoreFields(fields);
  const total = scored.reduce((sum, field) => sum + field.weight, 0);
  return Object.fromEntries(
    scored.map((field) => [field.id, total ? Math.round((field.weight / total) * 100) : 0]),
  );
}

export function weightedScore(fields: readonly FormField[], scores: Record<ID, number>): number {
  const scored = scoreFields(fields);
  const totalWeight = scored.reduce((sum, field) => sum + field.weight, 0);
  if (!totalWeight) return 0;
  const sum = scored.reduce((acc, field) => {
    const value = Math.min(field.max, Math.max(0, scores[field.id] ?? 0));
    return acc + (value / field.max) * field.weight;
  }, 0);
  return Math.round((sum / totalWeight) * 100);
}

export function formFor(
  forms: readonly JudgingForm[],
  kind: SubmissionKind,
  section: string,
): JudgingForm | undefined {
  return (
    forms.find((form) => form.kind === kind && form.sections.includes(section)) ??
    forms.find((form) => form.kind === kind && form.isDefault)
  );
}
