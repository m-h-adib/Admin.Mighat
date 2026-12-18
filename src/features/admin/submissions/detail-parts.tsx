"use client";

import { useState } from "react";
import { CircleCheckBig, Pencil } from "lucide-react";
import { cn } from "@/lib/cn";
import { ActionForm, Field, SubmitButton, Textarea } from "@/components/admin/form";
import { adminButton } from "@/components/admin/button";
import { useActionRunner } from "@/components/admin/use-action";
import { formatDigits } from "@/lib/admin/format";
import { weightedScore } from "@/lib/admin/scoring";
import {
  type ID,
  type JudgeAssignment,
  type JudgingForm,
  type ReviewStatus,
  type SubmissionKind,
} from "@/lib/admin/types";
import { quickStatus, scoreAction } from "@/features/admin/submissions/actions";
import { ReviewDialog } from "@/features/admin/submissions/dialogs";
import {
  initialSheet,
  JudgingFields,
  type SheetValues,
} from "@/features/admin/judging-forms/JudgingFields";

export function StatusActions({
  kind,
  id,
  status,
}: {
  kind: SubmissionKind;
  id: ID;
  status: ReviewStatus;
}) {
  const { run, pending } = useActionRunner();
  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => quickStatus(kind, [id], "judging"))}
          className={adminButton({ variant: "primary", size: "sm" })}
        >
          <CircleCheckBig aria-hidden />
          پذیرش برای داوری
        </button>
      )}
      <ReviewDialog
        kind={kind}
        ids={[id]}
        initial={status === "pending" ? "rejected" : status === "judged" ? "selected" : status}
        trigger={
          <button
            type="button"
            className={adminButton({
              variant: status === "pending" ? "outline" : "primary",
              size: "sm",
            })}
          >
            <Pencil aria-hidden />
            {status === "pending" ? "رد یا وضعیت دیگر" : "تغییر وضعیت"}
          </button>
        }
      />
    </div>
  );
}

export function ScoreForm({
  kind,
  id,
  form,
  current,
}: {
  kind: SubmissionKind;
  id: ID;
  form: JudgingForm;
  current?: JudgeAssignment;
}) {
  const [values, setValues] = useState<SheetValues>(() => initialSheet(form.fields, current));
  const total = weightedScore(form.fields, values.scores);

  return (
    <ActionForm action={scoreAction.bind(null, kind, id)} className="flex flex-col gap-5">
      <JudgingFields fields={form.fields} values={values} onChange={setValues} />
      <Field
        label="نظر داور (اختیاری)"
        name="comment"
        hint="فقط مدیران و دبیرخانه این نظر را می‌بینند."
      >
        <Textarea name="comment" rows={3} defaultValue={current?.comment ?? ""} />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-btn-sm bg-canvas px-4 py-3">
        <p className="text-caption text-ink-muted">
          امتیاز نهایی شما:{" "}
          <b className={cn("text-xl tabular-nums", total >= 70 ? "text-success" : "text-ink")}>
            {formatDigits(total)}
          </b>{" "}
          از ۱۰۰
        </p>
        <SubmitButton>
          {current?.total !== undefined ? "به‌روزرسانی امتیاز" : "ثبت امتیاز"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
