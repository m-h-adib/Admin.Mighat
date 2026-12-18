import type { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import type { SubmissionFile, SubmissionKind } from "@/lib/admin/types";

type Translate = ReturnType<typeof useTranslations<"Panel.submit.errors">>;

const MB = 1024 * 1024;
export const titleLimit = 120;
export const summaryLimit = 1500;

export function megabytes(bytes: number) {
  return Math.max(0.1, Math.round((bytes / MB) * 10) / 10);
}

export interface SubmissionInput {
  kind: SubmissionKind;
  category: string;
  title: string;
  summary: string;
  file: Pick<SubmissionFile, "name" | "size">;
}

export interface SubmissionRules {
  formats: string[];
  maxSizeMb: number;
  maxPerParticipant: number;
  used: number;
}

interface Sections {
  categories: (SubmissionRules & { id: string })[];
  topics: { id: string }[];
  science: SubmissionRules;
}

export function getSubmissionRules(kind: SubmissionKind, category: string, sections: Sections) {
  if (kind === "art") return sections.categories.find((item) => item.id === category);
  if (sections.topics.some((topic) => topic.id === category)) return sections.science;
}

export function acceptedFormats(formats: string[]) {
  const extensions = new Set(formats);
  if (extensions.has("jpg")) extensions.add("jpeg");
  return [...extensions];
}

export function fileError(
  file: SubmissionInput["file"] | null,
  rules: SubmissionRules | undefined,
  locale: Locale,
  t: Translate,
) {
  const name = file?.name.trim();
  if (!file || !name) return t("fileMissing");
  if (!Number.isSafeInteger(file.size) || file.size <= 0) return t("fileInvalid");
  if (!rules) return;
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || !acceptedFormats(rules.formats).includes(name.slice(dot + 1).toLowerCase()))
    return t("fileFormat", { formats: rules.formats.join(locale === "fa" ? "، " : ", ") });
  if (file.size > rules.maxSizeMb * MB) return t("fileSize", { size: rules.maxSizeMb });
}

interface SubmissionDraft extends Omit<SubmissionInput, "file"> {
  file: SubmissionInput["file"] | null;
  agree: boolean;
}

export function validateSubmission(
  draft: SubmissionDraft,
  rules: SubmissionRules | undefined,
  locale: Locale,
  t: Translate,
) {
  const errors: Record<string, string> = {};
  if (!rules) errors.category = t("section");
  else if (rules.used >= rules.maxPerParticipant) errors.category = t("full");
  const title = draft.title.trim();
  const summary = draft.summary.trim();
  if (title.length < 3) errors.title = t("titleShort");
  else if (title.length > titleLimit) errors.title = t("titleLong");
  if (summary.length > summaryLimit) errors.summary = t("summaryLong");
  else if (draft.kind === "science" && summary.length < 100) errors.summary = t("summaryShort");
  const problem = fileError(draft.file, rules, locale, t);
  if (problem) errors.file = problem;
  if (!draft.agree) errors.agree = t("agree");
  return errors;
}
