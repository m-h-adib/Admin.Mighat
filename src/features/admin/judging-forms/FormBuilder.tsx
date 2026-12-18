"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  Gauge,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
  Plus,
  TextCursorInput,
  ToggleRight,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Field, Input, Textarea } from "@/components/admin/form";
import { Segmented, Select, Switch } from "@/components/admin/controls";
import { Confirm, Tooltip } from "@/components/admin/overlay";
import { Badge, Card, CardHeader } from "@/components/admin/primitives";
import { adminButton } from "@/components/admin/button";
import { useToast } from "@/components/admin/toast";
import { latinDigits } from "@/lib/digits";
import { formatDigits } from "@/lib/admin/format";
import { kindLabels } from "@/lib/admin/labels";
import { scoreFields, weightedScore, weightShares } from "@/lib/admin/scoring";
import {
  scoreScales,
  type FormField,
  type FormFieldType,
  type ID,
  type JudgingForm,
  type SubmissionKind,
} from "@/lib/admin/types";
import { useAdminRouter } from "@/features/admin/navigation";
import type { BuilderContext } from "@/features/admin/judging-forms/context";
import {
  deleteJudgingFormAction,
  duplicateJudgingFormAction,
  saveJudgingFormAction,
} from "@/features/admin/judging-forms/actions";
import { JudgingFields, type SheetValues } from "@/features/admin/judging-forms/JudgingFields";

const fieldTypeMeta: Record<
  FormFieldType,
  { label: string; hint: string; icon: LucideIcon; placeholder: string }
> = {
  score: {
    label: "معیار امتیازی",
    hint: "نمره با وزن؛ در امتیاز نهایی حساب می‌شود",
    icon: Gauge,
    placeholder: "مثلاً: خلاقیت و نوآوری",
  },
  yesno: {
    label: "بله / خیر",
    hint: "برای شرط‌ها و بررسی‌های سریع",
    icon: ToggleRight,
    placeholder: "مثلاً: اثر اصیل است و کپی نیست",
  },
  choice: {
    label: "چندگزینه‌ای",
    hint: "انتخاب یکی از چند گزینه",
    icon: ListChecks,
    placeholder: "مثلاً: پیشنهاد داور",
  },
  text: {
    label: "پاسخ متنی",
    hint: "توضیح، نقاط قوت یا پیشنهاد",
    icon: TextCursorInput,
    placeholder: "مثلاً: نقاط قوت اثر",
  },
};

const sectionUnit: Record<SubmissionKind, { one: string; many: string }> = {
  art: { one: "بخش", many: "بخش‌ها" },
  science: { one: "محور", many: "محورها" },
};

function newField(type: FormFieldType, id: ID): FormField {
  const base = { id, title: "" };
  if (type === "score") return { ...base, type, weight: 10, max: 10 };
  if (type === "choice") return { ...base, type, required: false, options: [] };
  return { ...base, type, required: type === "yesno" };
}

interface Draft {
  name: string;
  kind: SubmissionKind;
  isDefault: boolean;
  sections: string[];
  fields: FormField[];
}

const toDraft = (form: JudgingForm): Draft => ({
  name: form.name,
  kind: form.kind,
  isDefault: form.isDefault,
  sections: form.sections,
  fields: form.fields,
});

interface FormBuilderProps extends BuilderContext {
  form?: JudgingForm;
  initialKind: SubmissionKind;
  canEdit: boolean;
}

export function FormBuilder({
  form,
  initialKind,
  sections,
  owners,
  defaults,
  usage,
  canEdit,
}: FormBuilderProps) {
  const router = useAdminRouter();
  const notify = useToast();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft>(() =>
    form
      ? toDraft(form)
      : {
          name: "",
          kind: initialKind,
          isDefault: false,
          sections: [],
          fields: [newField("score", "score-1")],
        },
  );
  const [saved, setSaved] = useState(() => JSON.stringify(draft));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focusId, setFocusId] = useState<ID>();
  const nextId = useRef(1);
  const [preview, setPreview] = useState<SheetValues>({ scores: {}, answers: {} });

  const dirty = JSON.stringify(draft) !== saved;
  const shares = weightShares(draft.fields);
  const unit = sectionUnit[draft.kind];
  const lockedDefault = Boolean(form?.isDefault);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }));
  const updateField = (id: ID, next: Partial<FormField>) =>
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field) =>
        field.id === id ? ({ ...field, ...next } as FormField) : field,
      ),
    }));
  const moveField = (index: number, by: -1 | 1) =>
    setDraft((current) => {
      const fields = [...current.fields];
      const [field] = fields.splice(index, 1);
      fields.splice(index + by, 0, field!);
      return { ...current, fields };
    });
  const removeField = (id: ID) =>
    setDraft((current) => ({
      ...current,
      fields: current.fields.filter((field) => field.id !== id),
    }));
  const addField = (type: FormFieldType) => {
    let id: ID;
    do {
      id = `${type}-${nextId.current++}`;
    } while (draft.fields.some((item) => item.id === id));
    const field = newField(type, id);
    setFocusId(field.id);
    setDraft((current) => ({ ...current, fields: [...current.fields, field] }));
  };

  function save() {
    const snapshot = draft;
    startTransition(async () => {
      const result = await saveJudgingFormAction(form?.id, snapshot);
      if (!result.ok) {
        notify({ tone: "error", title: result.message });
        const next: Record<string, string> = {};
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          const match = /^fields\.(\d+)\.(\w+)/.exec(key);
          const field = match && snapshot.fields[Number(match[1])];
          next[field ? `${field.id}.${match[2]}` : key] = message;
        }
        setErrors(next);
        return;
      }
      notify({ tone: "success", title: result.message ?? "ذخیره شد." });
      setErrors({});
      setSaved(JSON.stringify(snapshot));
      if (!form && result.id) router.replace(`/admin/forms/${result.id}`);
    });
  }

  const sheet: SheetValues = {
    scores: Object.fromEntries(
      scoreFields(draft.fields).map((field) => [
        field.id,
        Math.min(preview.scores[field.id] ?? Math.round(field.max / 2), field.max),
      ]),
    ),
    answers: preview.answers,
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-4">
        {canEdit && (
          <div className="sticky top-15 z-10 flex flex-wrap items-center gap-2 rounded-box border border-line bg-white/92 px-4 py-2.5 shadow-card backdrop-blur-md">
            <span
              className={cn(
                "flex items-center gap-1.5 text-caption",
                dirty ? "text-gold-ink" : "text-ink-muted",
              )}
            >
              <span
                className={cn("size-1.5 rounded-full", dirty ? "bg-gold" : "bg-success")}
                aria-hidden
              />
              {dirty ? "تغییرات ذخیره‌نشده" : form ? "همه تغییرات ذخیره شده" : "فرم تازه"}
            </span>
            <div className="ms-auto flex flex-wrap items-center gap-1.5">
              {form && <FormMenuActions form={form} usage={usage} />}
              <button
                type="button"
                onClick={save}
                disabled={pending || (Boolean(form) && !dirty)}
                aria-busy={pending}
                className={adminButton({ variant: "primary", size: "sm" })}
              >
                {pending ? (
                  <LoaderCircle className="animate-spin" aria-hidden />
                ) : (
                  <Check aria-hidden />
                )}
                {form ? "ذخیره فرم" : "ساخت فرم"}
              </button>
            </div>
          </div>
        )}

        <Card>
          <CardHeader title="مشخصات فرم" />
          <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-5 px-5 pt-4 pb-5">
            <Field label="نام فرم" name="name" required error={errors.name}>
              <Input
                value={draft.name}
                maxLength={120}
                placeholder="مثلاً: فرم داوری عکس"
                onChange={(event) => patch({ name: event.target.value })}
              />
            </Field>

            {!form && (
              <div className="flex flex-col gap-1.5">
                <span className="text-caption font-medium text-ink">برای کدام بخش جشنواره؟</span>
                <Segmented
                  label="بخش جشنواره"
                  value={draft.kind}
                  onValueChange={(kind) => patch({ kind, sections: [] })}
                  options={[
                    { value: "art", label: kindLabels.art.many },
                    { value: "science", label: kindLabels.science.many },
                  ]}
                />
              </div>
            )}

            <div role="radiogroup" aria-label="کاربرد فرم" className="grid gap-2 sm:grid-cols-2">
              <UsageOption
                checked={draft.isDefault}
                onSelect={() => patch({ isDefault: true, sections: [] })}
                title={`پیش‌فرض ${kindLabels[draft.kind].section}`}
                description={
                  defaults[draft.kind] && !lockedDefault
                    ? `جای «${defaults[draft.kind]}» را می‌گیرد و برای همه ${unit.many}یی به کار می‌رود که فرم جداگانه ندارند.`
                    : `برای همه ${unit.many}یی که فرم جداگانه ندارند.`
                }
              />
              <UsageOption
                checked={!draft.isDefault}
                disabled={lockedDefault}
                onSelect={() => patch({ isDefault: false })}
                title={`فقط ${unit.many}ی انتخابی`}
                description={
                  lockedDefault
                    ? "یک فرم همیشه پیش‌فرض است؛ برای تغییر، فرم دیگری را پیش‌فرض کنید."
                    : draft.kind === "art"
                      ? "مثلاً فرمی جدا برای فیلم و پادکست."
                      : "مثلاً فرمی جدا برای یک محور خاص."
                }
              />
            </div>

            {!draft.isDefault && (
              <div className="flex flex-col gap-2">
                <span className="text-caption font-medium text-ink">
                  {unit.many}یی که با این فرم داوری می‌شوند
                </span>
                <div className="flex flex-wrap gap-2">
                  {sections[draft.kind].map((section) => {
                    const on = draft.sections.includes(section.id);
                    const owner = owners[draft.kind][section.id];
                    return (
                      <button
                        key={section.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          patch({
                            sections: on
                              ? draft.sections.filter((id) => id !== section.id)
                              : [...draft.sections, section.id],
                          })
                        }
                        className={cn(
                          "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-btn-sm border px-3 py-1.5 text-start text-caption transition-colors",
                          on
                            ? "border-teal bg-firuze/8 font-medium text-ink"
                            : "border-line text-ink-muted hover:border-line-strong",
                        )}
                      >
                        {on && <Check className="size-3.5 shrink-0 text-teal" aria-hidden />}
                        <span className="truncate">{section.label}</span>
                        {owner && !on && (
                          <span className="shrink-0 text-2xs text-sage">· {owner}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-2xs text-ink-muted">
                  {draft.sections.length === 0
                    ? `هنوز ${unit.one}ی انتخاب نشده؛ این فرم فعلاً جایی استفاده نمی‌شود.`
                    : `اگر ${unit.one}ی پیش‌تر فرم دیگری داشته باشد، با ذخیره به این فرم منتقل می‌شود.`}
                </p>
              </div>
            )}
          </fieldset>
        </Card>

        <Card>
          <CardHeader
            title="پرسش‌ها و معیارها"
            description="امتیاز نهایی از ۱۰۰ است و فقط از معیارهای امتیازی، به نسبت وزن‌شان، به دست می‌آید."
          />
          {errors.fields && (
            <p className="mx-5 mt-3 rounded-btn-sm bg-danger/8 px-3 py-2 text-caption text-danger-ink">
              {errors.fields}
            </p>
          )}
          <fieldset disabled={!canEdit} className="min-w-0">
            <ol className="flex flex-col gap-3 px-5 pt-4">
              {draft.fields.map((field, index) => (
                <FieldEditor
                  key={field.id}
                  field={field}
                  index={index}
                  count={draft.fields.length}
                  share={shares[field.id]}
                  errors={errors}
                  autoFocus={field.id === focusId}
                  onChange={(next) => updateField(field.id, next)}
                  onMove={(by) => moveField(index, by)}
                  onRemove={() => removeField(field.id)}
                />
              ))}
            </ol>
            {canEdit && (
              <div className="px-5 pt-4 pb-5">
                <p className="mb-2 flex items-center gap-1.5 text-caption font-medium text-ink">
                  <Plus className="size-3.5" aria-hidden />
                  افزودن پرسش
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(fieldTypeMeta) as FormFieldType[]).map((type) => {
                    const meta = fieldTypeMeta[type];
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => addField(type)}
                        className="flex flex-col items-start gap-1 rounded-btn-sm border border-dashed border-line-strong p-3 text-start transition-colors hover:border-teal hover:bg-firuze/5"
                      >
                        <span className="flex items-center gap-1.5 text-caption font-bold text-ink">
                          <meta.icon className="size-4 text-firuze-deep" aria-hidden />
                          {meta.label}
                        </span>
                        <span className="text-2xs leading-relaxed text-ink-muted">{meta.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </fieldset>
          {!canEdit && <div className="pb-5" />}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-21 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto">
        <Card>
          <CardHeader
            icon={Eye}
            title="پیش‌نمایش برای داور"
            description="داور فرم را همین‌طور می‌بیند؛ می‌توانید آن را امتحان کنید."
          />
          <div className="px-5 pt-4 pb-5">
            {draft.fields.length === 0 ? (
              <p className="text-caption text-sage">هنوز پرسشی اضافه نشده است.</p>
            ) : (
              <JudgingFields
                fields={draft.fields}
                values={sheet}
                onChange={setPreview}
                scope="preview"
              />
            )}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-btn-sm bg-canvas px-4 py-3">
              <span className="text-caption text-ink-muted">امتیاز نهایی</span>
              <span className="text-caption text-ink-muted">
                <b className="text-xl text-ink tabular-nums">
                  {formatDigits(weightedScore(draft.fields, sheet.scores))}
                </b>{" "}
                از ۱۰۰
              </span>
            </div>
          </div>
        </Card>
      </aside>
    </div>
  );
}

function UsageOption({
  checked,
  disabled,
  onSelect,
  title,
  description,
}: {
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "flex flex-col items-start gap-1 rounded-btn-sm border p-3 text-start transition-colors disabled:cursor-not-allowed",
        checked
          ? "border-teal bg-firuze/6 ring-1 ring-teal"
          : "border-line hover:border-line-strong disabled:opacity-60",
      )}
    >
      <span className="text-sm font-bold text-ink">{title}</span>
      <span className="text-2xs leading-relaxed text-ink-muted">{description}</span>
    </button>
  );
}

function FieldEditor({
  field,
  index,
  count,
  share,
  errors,
  autoFocus,
  onChange,
  onMove,
  onRemove,
}: {
  field: FormField;
  index: number;
  count: number;
  share?: number;
  errors: Record<string, string>;
  autoFocus: boolean;
  onChange: (next: Partial<FormField>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const meta = fieldTypeMeta[field.type];
  const error = (key: string) => errors[`${field.id}.${key}`];
  const invalid = Object.keys(errors).some((key) => key.startsWith(`${field.id}.`));
  const label = field.title.trim() || meta.label;

  return (
    <li
      className={cn(
        "overflow-hidden rounded-btn-sm border bg-white",
        invalid ? "border-danger/50" : "border-line",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-canvas/60 py-1.5 ps-3 pe-1.5">
        <span className="flex size-6 items-center justify-center rounded-md bg-firuze/10 text-firuze-deep">
          <meta.icon className="size-3.5" aria-hidden />
        </span>
        <span className="text-2xs font-bold text-ink">
          {formatDigits(index + 1)}. {meta.label}
        </span>
        {field.type === "score" && share !== undefined && (
          <Badge tone="teal">سهم {formatDigits(share)}٪</Badge>
        )}
        <div className="ms-auto flex items-center">
          <Tooltip content="بالاتر">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(-1)}
              aria-label={`انتقال «${label}» به بالا`}
              className={adminButton({ variant: "ghost", size: "icon-sm" })}
            >
              <ArrowUp aria-hidden />
            </button>
          </Tooltip>
          <Tooltip content="پایین‌تر">
            <button
              type="button"
              disabled={index === count - 1}
              onClick={() => onMove(1)}
              aria-label={`انتقال «${label}» به پایین`}
              className={adminButton({ variant: "ghost", size: "icon-sm" })}
            >
              <ArrowDown aria-hidden />
            </button>
          </Tooltip>
          <Tooltip content="حذف">
            <button
              type="button"
              onClick={onRemove}
              aria-label={`حذف «${label}»`}
              className={adminButton({ variant: "danger-ghost", size: "icon-sm" })}
            >
              <Trash2 aria-hidden />
            </button>
          </Tooltip>
        </div>
      </div>

      <div className="grid gap-4 p-3 sm:p-4">
        <Field label="عنوان" required error={error("title")}>
          <Input
            autoFocus={autoFocus}
            value={field.title}
            maxLength={200}
            placeholder={meta.placeholder}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </Field>

        {field.type === "score" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="وزن"
              error={error("weight")}
              hint="عدد نسبی؛ سهم هر معیار خودکار حساب می‌شود."
            >
              <Input
                inputMode="numeric"
                dir="ltr"
                value={field.weight || ""}
                onChange={(event) =>
                  onChange({
                    weight: Number(latinDigits(event.target.value).replace(/\D/g, "").slice(0, 3)),
                  })
                }
              />
            </Field>
            <Field label="نمره از" error={error("max")} hint="داور با یک لغزنده نمره می‌دهد.">
              <Select
                value={String(field.max)}
                onValueChange={(value) => onChange({ max: Number(value) })}
                options={scoreScales.map((scale) => ({
                  value: String(scale),
                  label: `۰ تا ${formatDigits(scale)}`,
                }))}
              />
            </Field>
          </div>
        )}

        {field.type === "choice" && (
          <Field label="گزینه‌ها" required error={error("options")} hint="هر گزینه در یک خط.">
            <Textarea
              rows={4}
              value={field.options.join("\n")}
              placeholder={"عالی\nخوب\nمتوسط\nضعیف"}
              onChange={(event) => onChange({ options: event.target.value.split("\n") })}
            />
          </Field>
        )}

        <Field
          label="راهنما برای داور"
          error={error("hint")}
          hint="اختیاری؛ زیر عنوان دیده می‌شود."
        >
          <Input
            value={field.hint ?? ""}
            maxLength={300}
            onChange={(event) => onChange({ hint: event.target.value })}
          />
        </Field>

        {field.type !== "score" && (
          <Switch
            checked={field.required}
            onCheckedChange={(required) => onChange({ required })}
            label="پاسخ اجباری"
            description={
              field.required
                ? "داور بدون پاسخ به این پرسش نمی‌تواند امتیاز را ثبت کند."
                : "داور می‌تواند این پرسش را خالی بگذارد."
            }
            className="rounded-btn-sm bg-canvas px-3 py-2.5"
          />
        )}
      </div>
    </li>
  );
}

function FormMenuActions({ form, usage }: { form: JudgingForm; usage: number }) {
  const router = useAdminRouter();
  const notify = useToast();
  const [pending, startTransition] = useTransition();
  const blocked = form.isDefault
    ? "فرم پیش‌فرض حذف نمی‌شود؛ اول فرم دیگری را پیش‌فرض کنید."
    : usage > 0
      ? "با این فرم داوری ثبت شده و حذف نمی‌شود."
      : undefined;

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await duplicateJudgingFormAction(form.id);
            notify({ tone: result.ok ? "success" : "error", title: result.message ?? "" });
            if (result.ok && result.id) router.push(`/admin/forms/${result.id}`);
          })
        }
        className={adminButton({ variant: "ghost", size: "sm" })}
      >
        <Copy aria-hidden />
        رونوشت
      </button>
      {blocked ? (
        <Tooltip content={blocked}>
          <span className={cn(adminButton({ variant: "danger-ghost", size: "sm" }), "opacity-50")}>
            <Trash2 aria-hidden />
            حذف
          </span>
        </Tooltip>
      ) : (
        <Confirm
          title="حذف این فرم؟"
          description={`«${form.name}» حذف می‌شود${form.sections.length ? ` و ${sectionUnit[form.kind].many}ش از این پس با فرم پیش‌فرض داوری می‌شوند` : ""}.`}
          confirmLabel="حذف"
          onConfirm={async () => {
            const result = await deleteJudgingFormAction(form.id);
            notify({ tone: result.ok ? "success" : "error", title: result.message ?? "" });
            if (result.ok) router.replace("/admin/forms");
          }}
          trigger={
            <button type="button" className={adminButton({ variant: "danger-ghost", size: "sm" })}>
              <Trash2 aria-hidden />
              حذف
            </button>
          }
        />
      )}
    </>
  );
}
