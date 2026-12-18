"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Textarea, useFormState } from "@/components/admin/form";
import { formatDigits } from "@/lib/admin/format";
import { yesNoLabels } from "@/lib/admin/labels";
import { weightShares } from "@/lib/admin/scoring";
import { type FormField, type ID, type JudgeAssignment } from "@/lib/admin/types";

export interface SheetValues {
  scores: Record<ID, number>;
  answers: Record<ID, string>;
}

export function initialSheet(fields: readonly FormField[], current?: JudgeAssignment): SheetValues {
  const scores: Record<ID, number> = {};
  const answers: Record<ID, string> = {};
  for (const field of fields) {
    if (field.type === "score") {
      const previous = current?.scores?.[field.id];
      scores[field.id] =
        previous !== undefined && previous <= field.max ? previous : Math.round(field.max / 2);
    } else {
      const previous = current?.answers?.[field.id];
      if (previous !== undefined) answers[field.id] = previous;
    }
  }
  return { scores, answers };
}

interface JudgingFieldsProps {
  fields: readonly FormField[];
  values: SheetValues;
  onChange: (values: SheetValues) => void;
  scope?: string;
}

export function JudgingFields({ fields, values, onChange, scope = "sheet" }: JudgingFieldsProps) {
  const shares = weightShares(fields);
  const setScore = (id: ID, value: number) =>
    onChange({ ...values, scores: { ...values.scores, [id]: value } });
  const setAnswer = (id: ID, value: string) =>
    onChange({ ...values, answers: { ...values.answers, [id]: value } });

  return (
    <ul className="flex flex-col gap-5">
      {fields.map((field, index) => {
        const title = field.title.trim() || `پرسش ${formatDigits(index + 1)}`;
        if (field.type === "score") {
          const value = values.scores[field.id] ?? 0;
          return (
            <li key={field.id}>
              <label className="flex flex-col gap-2">
                <span className="flex items-baseline justify-between gap-3 text-caption">
                  <span className="font-medium text-ink">{title}</span>
                  <span className="shrink-0 text-ink-muted">
                    سهم {formatDigits(shares[field.id] ?? 0)}٪ ·{" "}
                    <b className="text-sm text-ink tabular-nums">{formatDigits(value)}</b> از{" "}
                    {formatDigits(field.max)}
                  </span>
                </span>
                {field.hint && <span className="text-2xs text-ink-muted">{field.hint}</span>}
                <input
                  type="range"
                  name={`scores.${field.id}`}
                  min={0}
                  max={field.max}
                  step={1}
                  value={Math.min(value, field.max)}
                  onChange={(event) => setScore(field.id, Number(event.target.value))}
                  className="h-2 w-full cursor-pointer accent-teal"
                  style={{ direction: "rtl" }}
                />
              </label>
            </li>
          );
        }
        if (field.type === "text") {
          return (
            <li key={field.id}>
              <Question
                title={title}
                hint={field.hint}
                required={field.required}
                name={`answers.${field.id}`}
                htmlFor={`${scope}-${field.id}`}
              >
                <Textarea
                  id={`${scope}-${field.id}`}
                  name={`answers.${field.id}`}
                  rows={3}
                  value={values.answers[field.id] ?? ""}
                  onChange={(event) => setAnswer(field.id, event.target.value)}
                />
              </Question>
            </li>
          );
        }
        const options =
          field.type === "yesno"
            ? ["yes", "no"]
            : field.options.map((option) => option.trim()).filter(Boolean);
        return (
          <li key={field.id}>
            <Question
              title={title}
              hint={field.hint}
              required={field.required}
              name={`answers.${field.id}`}
              group
            >
              <div className="flex flex-wrap gap-2">
                {options.length === 0 && (
                  <span className="text-2xs text-sage">هنوز گزینه‌ای نوشته نشده است.</span>
                )}
                {options.map((option) => (
                  <label
                    key={option}
                    className={cn(
                      "inline-flex min-h-9 cursor-pointer items-center rounded-btn-sm border border-line px-3.5 py-1.5 text-caption font-medium text-ink-muted transition-colors",
                      "hover:border-line-strong has-checked:border-teal has-checked:bg-firuze/8 has-checked:text-ink",
                      "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold",
                    )}
                  >
                    <input
                      type="radio"
                      className="sr-only"
                      name={`answers.${field.id}`}
                      value={option}
                      checked={values.answers[field.id] === option}
                      onChange={() => setAnswer(field.id, option)}
                    />
                    {field.type === "yesno" ? yesNoLabels[option] : option}
                  </label>
                ))}
              </div>
            </Question>
          </li>
        );
      })}
    </ul>
  );
}

function Question({
  title,
  hint,
  required,
  name,
  htmlFor,
  group,
  children,
}: {
  title: string;
  hint?: string;
  required: boolean;
  name: string;
  htmlFor?: string;
  group?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { state } = useFormState();
  const error = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  const label = (
    <>
      {title}
      {required && (
        <span className="ms-0.5 text-danger" aria-hidden>
          *
        </span>
      )}
    </>
  );
  return (
    <div
      role={group ? "radiogroup" : undefined}
      aria-labelledby={group ? `${id}-label` : undefined}
      aria-required={group && required ? true : undefined}
      aria-invalid={group && error ? true : undefined}
      className="flex flex-col gap-2"
    >
      {group ? (
        <span id={`${id}-label`} className="text-caption font-medium text-ink">
          {label}
        </span>
      ) : (
        <label htmlFor={htmlFor} className="text-caption font-medium text-ink">
          {label}
        </label>
      )}
      {hint && <span className="-mt-1 text-2xs text-ink-muted">{hint}</span>}
      {children}
      {error && <p className="text-2xs font-medium text-danger">{error}</p>}
    </div>
  );
}
