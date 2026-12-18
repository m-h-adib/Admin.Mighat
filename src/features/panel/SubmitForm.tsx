"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Check,
  CircleAlert,
  FileUp,
  Lock,
  Palette,
  Pencil,
  RefreshCw,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { type Locale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { type SubmissionKind } from "@/lib/admin/types";
import {
  acceptedFormats,
  fileError as validateFile,
  getSubmissionRules,
  megabytes,
  summaryLimit,
  titleLimit,
  validateSubmission,
  type SubmissionInput,
  type SubmissionRules,
} from "@/lib/panel/submission";
import {
  ActionForm,
  Field,
  Input,
  SubmitButton,
  Textarea,
  useFormState,
} from "@/components/admin/form";
import { adminButton } from "@/components/admin/button";
import { Checkbox } from "@/components/admin/controls";
import { Confirm } from "@/components/admin/overlay";
import { SubmissionIcon } from "@/features/admin/submissions/icons";
import { submitWork } from "@/features/panel/actions";

interface SubmitFormProps {
  locale: Locale;
  heading: { title: string; description: string };
  initial: { kind?: SubmissionKind; category?: string };
  intake: Record<SubmissionKind, { open: boolean; closedMessage: string; deadline?: string }>;
  categories: (SubmissionRules & { id: string; label: string; maxDurationMin?: number })[];
  topics: { id: string; label: string }[];
  science: SubmissionRules;
}

const steps = ["kind", "section", "details", "file", "review"] as const;
type StepKey = (typeof steps)[number];
const last = steps.length - 1;

const stepOfField: Record<string, StepKey> = {
  kind: "kind",
  category: "section",
  title: "details",
  summary: "details",
  file: "file",
  agree: "review",
};

export function SubmitForm(props: SubmitFormProps) {
  const formId = useId();
  return (
    <ActionForm id={formId} action={submitWork} successToast={false}>
      <input type="hidden" name="locale" value={props.locale} />
      <Wizard {...props} formId={formId} />
    </ActionForm>
  );
}

const noSubscription = () => () => {};

function Wizard({
  formId,
  locale,
  heading,
  initial,
  intake,
  categories,
  topics,
  science,
}: SubmitFormProps & { formId: string }) {
  const t = useTranslations("Panel");
  const errorMessage = useTranslations("Panel.submit.errors");
  const format = useFormatter();
  const { state } = useFormState();
  const id = useId();
  const top = useRef<HTMLDivElement>(null);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const mounted = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  const [kind, setKind] = useState<SubmissionKind>(
    initial.kind ?? (intake.art.open || !intake.science.open ? "art" : "science"),
  );
  const [category, setCategory] = useState(initial.category ?? "");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [file, setFile] = useState<SubmissionInput["file"] | null>(null);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const sectionOf = (value: string) =>
    getSubmissionRules(kind, value, { categories, topics, science });
  const rules = sectionOf(category);
  const sectionLabel = (kind === "art" ? categories : topics).find(
    (item) => item.id === category,
  )?.label;
  const open = intake[kind].open;
  const list = (formats: string[]) => formats.join(locale === "fa" ? "، " : ", ");

  const [step, setStep] = useState(() =>
    !initial.kind || !open
      ? 0
      : initial.category && rules && rules.used < rules.maxPerParticipant
        ? 2
        : 1,
  );
  const [reached, setReached] = useState(step);
  const [forward, setForward] = useState(true);
  const shown = useRef(step);

  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    const found = state && !state.ok ? (state.fieldErrors ?? {}) : {};
    setErrors(found);
    const target = Math.min(
      ...Object.keys(found).map((field) => steps.indexOf(stepOfField[field] ?? "review")),
    );
    if (Number.isFinite(target) && target !== step) {
      setForward(false);
      setStep(target);
    }
  }

  function clearError(field: string) {
    setErrors((list) => {
      if (!(field in list)) return list;
      const next = { ...list };
      delete next[field];
      return next;
    });
  }

  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    headings.current[step]?.focus({ preventScroll: true });
    const box = top.current?.getBoundingClientRect();
    if (box && box.top < 80) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: window.scrollY + box.top - 88, behavior: smooth ? "smooth" : "auto" });
    }
  }, [step]);

  const router = useRouter();
  const [leaving, setLeaving] = useState<string | null>(null);
  const released = useRef(false);
  const dirty = Boolean(
    title.trim() || summary.trim() || file || (category && category !== initial.category),
  );

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!released.current) event.preventDefault();
    }
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaving(link.href);
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  function leave() {
    if (!leaving) return;
    released.current = true;
    const url = new URL(leaving);
    if (url.origin === window.location.origin) router.push(url.pathname + url.search + url.hash);
    else window.location.assign(leaving);
  }

  function problems(index: number) {
    if (steps[index] === "kind") return open ? {} : { kind: errorMessage("closed") };
    const found = validateSubmission(
      { kind, category, title, summary, file, agree },
      rules,
      locale,
      errorMessage,
    );
    return Object.fromEntries(
      Object.entries(found).filter(([field]) => stepOfField[field] === steps[index]),
    );
  }

  function goTo(target: number) {
    for (let index = step; index < target; index += 1) {
      const found = problems(index);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        if (index !== step) {
          setForward(false);
          setStep(index);
        }
        return;
      }
    }
    setErrors({});
    setForward(target > step);
    setStep(target);
    setReached((value) => Math.max(value, target));
  }

  function advanceSoon(from: number) {
    window.setTimeout(() => {
      setForward(true);
      setStep((value) => (value === from ? from + 1 : value));
      setReached((value) => Math.max(value, from + 1));
    }, 260);
  }

  function chooseKind(next: SubmissionKind) {
    setKind(next);
    setCategory("");
    setFile(null);
    setAgree(false);
    setErrors({});
    setReached(0);
    if (intake[next].open) advanceSoon(0);
  }

  function chooseCategory(next: string) {
    setCategory(next);
    setAgree(false);
    setReached(1);
    setErrors({});
    if (kind === "art") setFile(null);
    const chosen = sectionOf(next);
    if (chosen && chosen.used < chosen.maxPerParticipant) advanceSoon(1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key === "Enter" &&
      step < last &&
      event.target instanceof HTMLInputElement &&
      event.target.type !== "checkbox"
    ) {
      event.preventDefault();
      goTo(step + 1);
    }
  }

  const stepLabel = (key: StepKey) =>
    key === "section" && kind === "science" ? t("submit.steps.topic") : t(`submit.steps.${key}`);
  const hint = (key: StepKey) =>
    key === "section" && kind === "science" ? t("submit.hints.topic") : t(`submit.hints.${key}`);

  const panel = (index: number, children: ReactNode, error?: string) => {
    const key = steps[index]!;
    return (
      <section
        key={key}
        hidden={index !== step}
        aria-labelledby={`${id}-${key}`}
        className={cn(
          "rounded-card-lg border border-line bg-white p-4 shadow-card motion-safe:animate-step-in sm:p-6",
          forward
            ? "[--step-from:1.75rem] rtl:[--step-from:-1.75rem]"
            : "[--step-from:-1.75rem] rtl:[--step-from:1.75rem]",
        )}
      >
        <header className="mb-5">
          <p className="text-2xs font-medium text-teal">
            {t("submit.stepOf", { current: index + 1, total: steps.length })}
          </p>
          <h2
            id={`${id}-${key}`}
            ref={(node) => {
              headings.current[index] = node;
            }}
            tabIndex={-1}
            className="mt-0.5 text-xl font-extrabold text-ink outline-none"
          >
            {stepLabel(key)}
          </h2>
          <p className="mt-0.5 text-caption text-ink-muted">{hint(key)}</p>
        </header>
        {children}
        {error && (
          <p
            id={`${id}-${key}-error`}
            role="alert"
            className="mt-3 flex items-center gap-1.5 text-caption font-medium text-danger motion-safe:animate-pop-in"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </section>
    );
  };

  const fileError =
    errors.file ?? (file ? validateFile(file, rules, locale, errorMessage) : undefined);

  return (
    <div ref={top} onKeyDown={onKeyDown} className="flex flex-col gap-4 lg:pb-12">
      <header className="mb-1 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-ink">{heading.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{heading.description}</p>
        </div>
        <Link
          href="/"
          aria-label={t("submit.close")}
          title={t("submit.close")}
          className={adminButton({
            variant: "outline",
            size: "icon",
            className: "mt-0.5 size-10 rounded-full",
          })}
        >
          <X aria-hidden />
        </Link>
      </header>

      <nav
        aria-label={t("submit.steps.label")}
        className="rounded-card-lg border border-line bg-white px-2 pt-3.5 pb-3 shadow-card sm:px-4"
      >
        <ol className="flex">
          {steps.map((key, index) => {
            const done = index < step;
            const current = index === step;
            const reachable = !current && index <= reached;
            return (
              <li key={key} className="relative flex flex-1 flex-col items-center gap-1.5">
                {index > 0 && (
                  <span
                    aria-hidden
                    className="absolute -start-1/2 top-4 h-0.5 w-full -translate-y-1/2 overflow-hidden rounded-full bg-line"
                  >
                    <span
                      className={cn(
                        "block h-full bg-teal transition-[width] duration-500 ease-miqat",
                        index <= step ? "w-full" : "w-0",
                      )}
                    />
                  </span>
                )}
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => goTo(index)}
                  aria-current={current ? "step" : undefined}
                  aria-label={`${stepLabel(key)} — ${t("submit.stepOf", {
                    current: index + 1,
                    total: steps.length,
                  })}`}
                  className={cn(
                    "relative z-10 flex size-8 items-center justify-center rounded-full text-caption font-bold transition-[background-color,color,box-shadow,scale] duration-300 ease-miqat",
                    done && "bg-teal text-white",
                    current && "scale-110 bg-green-900 text-gold-light ring-4 ring-gold/25",
                    !done && !current && "border border-line-strong bg-white text-sage",
                    reachable
                      ? "cursor-pointer hover:ring-4 hover:ring-firuze/20"
                      : "cursor-default",
                  )}
                >
                  {done ? (
                    <Check className="size-4" strokeWidth={3} aria-hidden />
                  ) : (
                    format.number(index + 1)
                  )}
                </button>
                <span
                  aria-hidden
                  className={cn(
                    "text-[0.6875rem] leading-tight transition-colors duration-300",
                    current ? "font-bold text-ink" : done ? "text-ink-muted" : "text-sage",
                  )}
                >
                  {stepLabel(key)}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {panel(
        0,
        <>
          <div
            role="radiogroup"
            aria-label={stepLabel("kind")}
            className="grid gap-3 sm:grid-cols-2"
          >
            {(["art", "science"] as const).map((option) => {
              const Icon = option === "art" ? Palette : BookOpenText;
              const selected = kind === option;
              return (
                <label
                  key={option}
                  className={cn(
                    tile(selected),
                    "flex items-center gap-3.5 p-4 sm:flex-col sm:items-start",
                  )}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={option}
                    checked={selected}
                    onChange={() => chooseKind(option)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "flex size-12 shrink-0 items-center justify-center rounded-btn transition-colors duration-200",
                      selected ? "bg-teal text-white" : "bg-green-900/6 text-ink-muted",
                    )}
                  >
                    <Icon className="size-5.5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-body font-bold text-ink">{t(`kinds.${option}.one`)}</span>
                    <span className="text-2xs text-ink-muted">
                      {intake[option].open
                        ? intake[option].deadline &&
                          t("submit.deadline", { date: intake[option].deadline })
                        : t("submit.closedTitle", { kind: t(`kinds.${option}.many`) })}
                    </span>
                  </span>
                  {!intake[option].open && (
                    <Lock className="absolute end-3 top-3 size-4 text-sage" aria-hidden />
                  )}
                </label>
              );
            })}
          </div>
          {!open && (
            <div className="mt-4 flex items-start gap-3 rounded-box border border-gold/40 bg-gold/10 p-4">
              <Lock className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden />
              <div>
                <p className="text-sm font-bold text-ink">
                  {t("submit.closedTitle", { kind: t(`kinds.${kind}.many`) })}
                </p>
                <p className="mt-0.5 text-caption text-ink-muted">{intake[kind].closedMessage}</p>
              </div>
            </div>
          )}
        </>,
      )}

      {panel(
        1,
        kind === "art" ? (
          <div
            role="radiogroup"
            aria-label={stepLabel("section")}
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
          >
            {categories.map((item) => {
              const full = item.used >= item.maxPerParticipant;
              const selected = category === item.id;
              return (
                <label
                  key={item.id}
                  className={cn(tile(selected, full), "flex flex-col gap-1.5 p-3")}
                >
                  <input
                    type="radio"
                    name="category"
                    value={item.id}
                    checked={selected}
                    disabled={full}
                    onChange={() => chooseCategory(item.id)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between gap-2">
                    <SubmissionIcon
                      kind="art"
                      category={item.id}
                      className={cn("size-5", selected ? "text-teal" : "text-ink-muted")}
                      aria-hidden
                    />
                    <span
                      className={cn(
                        "rounded-full px-1.75 py-0.25 text-[0.6875rem] font-bold tabular-nums",
                        full ? "bg-danger/10 text-danger-ink" : "bg-green-900/6 text-ink-muted",
                      )}
                    >
                      {full
                        ? t("submit.quotaFull")
                        : t("submit.quota", { used: item.used, max: item.maxPerParticipant })}
                    </span>
                  </span>
                  <span className="text-sm font-bold text-ink">{item.label}</span>
                  <span className="text-[0.6875rem] leading-snug text-ink-muted">
                    {t("submit.rules", { formats: list(item.formats), size: item.maxSizeMb })}
                    {item.maxDurationMin &&
                      ` · ${t("submit.duration", { minutes: item.maxDurationMin })}`}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <div role="radiogroup" aria-label={stepLabel("section")} className="flex flex-col gap-2">
            {science.used >= science.maxPerParticipant && (
              <p className="flex items-center gap-2 text-caption text-danger-ink">
                <CircleAlert className="size-4" aria-hidden />
                {t("submit.errors.full")}
              </p>
            )}
            {topics.map((topic) => {
              const selected = category === topic.id;
              return (
                <label
                  key={topic.id}
                  className={cn(tile(selected), "flex items-center gap-3 rounded-btn px-3.5 py-3")}
                >
                  <input
                    type="radio"
                    name="category"
                    value={topic.id}
                    checked={selected}
                    onChange={() => chooseCategory(topic.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                      selected ? "border-teal" : "border-line-strong",
                    )}
                  >
                    <span
                      className={cn(
                        "size-2 rounded-full bg-teal transition-[scale] duration-200 ease-miqat",
                        selected ? "scale-100" : "scale-0",
                      )}
                    />
                  </span>
                  <span className="text-sm text-ink">{topic.label}</span>
                </label>
              );
            })}
          </div>
        ),
        errors.category,
      )}

      {panel(
        2,
        <div className="flex flex-col gap-4">
          <Field
            label={kind === "art" ? t("submit.titleArt") : t("submit.titleScience")}
            name="title"
            error={errors.title ?? ""}
            required
          >
            <Input
              name="title"
              maxLength={titleLimit}
              autoComplete="off"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearError("title");
              }}
              className="h-11"
            />
          </Field>
          <Field
            label={kind === "art" ? t("submit.aboutArt") : t("submit.abstract")}
            name="summary"
            error={errors.summary ?? ""}
            hint={kind === "art" ? t("submit.aboutArtHint") : t("submit.abstractHint")}
            required={kind === "science"}
            aside={
              <span className="text-2xs text-sage tabular-nums">
                {format.number(summary.length)} / {format.number(summaryLimit)}
              </span>
            }
          >
            <Textarea
              name="summary"
              rows={kind === "art" ? 4 : 7}
              maxLength={summaryLimit}
              value={summary}
              onChange={(event) => {
                setSummary(event.target.value);
                clearError("summary");
              }}
            />
          </Field>
        </div>,
      )}

      {panel(
        3,
        <>
          <input type="hidden" name="fileName" value={file?.name ?? ""} />
          <input type="hidden" name="fileSize" value={file?.size ?? ""} />
          <label
            className={cn(
              "group flex cursor-pointer flex-col items-center gap-3 rounded-box border-2 border-dashed px-4 py-8 text-center transition-[border-color,background-color] duration-200 ease-miqat",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold",
              fileError
                ? "border-danger/40 bg-danger/4"
                : file
                  ? "border-teal/50 bg-firuze/5"
                  : "border-line-strong bg-canvas/50 hover:border-teal/50 hover:bg-firuze/4",
            )}
          >
            <input
              type="file"
              key={kind === "art" ? category : kind}
              accept={
                rules &&
                acceptedFormats(rules.formats)
                  .map((item) => `.${item}`)
                  .join(",")
              }
              aria-invalid={Boolean(fileError) || undefined}
              aria-describedby={fileError ? `${id}-file-error` : undefined}
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                setFile(chosen ? { name: chosen.name, size: chosen.size } : null);
                setAgree(false);
                clearError("file");
              }}
              className="sr-only"
            />
            <span
              className={cn(
                "flex size-16 items-center justify-center rounded-full transition-[background-color,color,scale] duration-300 ease-miqat group-active:scale-95",
                file
                  ? "bg-teal text-white"
                  : "bg-white text-ink-muted shadow-card group-hover:text-teal",
              )}
            >
              {file ? (
                <RefreshCw className="size-6" aria-hidden />
              ) : (
                <FileUp className="size-7" aria-hidden />
              )}
            </span>
            <span className="flex max-w-full min-w-0 flex-col">
              <span className="truncate text-body font-bold text-ink">
                {file ? <bdi>{file.name}</bdi> : t("submit.choose")}
              </span>
              <span className="text-caption text-ink-muted">
                {file
                  ? `${t("submit.sizeMb", { size: megabytes(file.size) })} · ${t("submit.change")}`
                  : rules &&
                    t("submit.fileHint", { formats: list(rules.formats), size: rules.maxSizeMb })}
              </span>
            </span>
          </label>
        </>,
        fileError,
      )}

      {panel(
        4,
        <>
          <dl className="divide-y divide-line overflow-hidden rounded-box border border-line">
            {[
              { step: 0, label: stepLabel("kind"), value: t(`kinds.${kind}.one`) },
              { step: 1, label: stepLabel("section"), value: sectionLabel },
              {
                step: 2,
                label: kind === "art" ? t("submit.titleArt") : t("submit.titleScience"),
                value: title.trim(),
              },
              {
                step: 2,
                label: kind === "art" ? t("submit.aboutArt") : t("submit.abstract"),
                value: summary.trim(),
                long: true,
              },
              {
                step: 3,
                label: t("submit.file"),
                value: file && (
                  <>
                    <bdi>{file.name}</bdi> · {t("submit.sizeMb", { size: megabytes(file.size) })}
                  </>
                ),
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2 py-2.5 ps-4 pe-2">
                <div className="min-w-0 flex-1">
                  <dt className="text-2xs text-ink-muted">{row.label}</dt>
                  <dd
                    className={cn(
                      "mt-0.5 text-sm font-medium text-ink",
                      row.long ? "line-clamp-2 font-normal" : "truncate",
                    )}
                  >
                    {row.value || "—"}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => goTo(row.step)}
                  aria-label={`${t("submit.edit")}: ${row.label}`}
                  className={adminButton({
                    variant: "ghost",
                    size: "icon",
                    className: "shrink-0 text-teal sm:w-auto sm:px-3 sm:text-caption",
                  })}
                >
                  <Pencil aria-hidden />
                  <span className="max-sm:hidden">{t("submit.edit")}</span>
                </button>
              </div>
            ))}
          </dl>
          <div
            id={`${id}-agree`}
            className={cn(
              "mt-4 scroll-mb-40 rounded-box border p-4 transition-colors duration-200",
              errors.agree ? "border-danger/30 bg-danger/4" : "border-line bg-canvas/60",
            )}
          >
            <Checkbox
              name="agree"
              checked={agree}
              onCheckedChange={(value) => {
                setAgree(value === true);
                clearError("agree");
              }}
              label={t("submit.agree")}
            />
          </div>
        </>,
        errors.agree,
      )}

      {mounted &&
        createPortal(
          <div
            data-action-bar
            className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-white/88 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgb(0_36_26/0.3)] backdrop-blur-xl backdrop-saturate-150"
          >
            <div className="mx-auto flex h-18 max-w-3xl items-center gap-2.5 px-4 sm:px-6">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className={adminButton({
                    variant: "subtle",
                    size: "lg",
                    className: "h-12 px-4",
                  })}
                >
                  <ArrowRight className="ltr:rotate-180" aria-hidden />
                  {t("submit.back")}
                </button>
              )}
              {step < last ? (
                <button
                  type="button"
                  onClick={() => goTo(step + 1)}
                  disabled={step === 0 && !open}
                  className={adminButton({
                    variant: "primary",
                    size: "lg",
                    className:
                      "group h-12 flex-1 rounded-btn font-bold sm:ms-auto sm:min-w-44 sm:flex-none",
                  })}
                >
                  {t("submit.next")}
                  <ArrowLeft
                    className="transition-transform duration-200 ease-miqat group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </button>
              ) : (
                <SubmitButton
                  form={formId}
                  size="lg"
                  pendingLabel={t("submit.sending")}
                  onClick={(event) => {
                    const found = problems(last);
                    if (Object.keys(found).length > 0) {
                      event.preventDefault();
                      setErrors(found);
                      document
                        .getElementById(`${id}-agree`)
                        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                    }
                  }}
                  className="h-12 flex-1 rounded-btn font-bold sm:ms-auto sm:min-w-44 sm:flex-none"
                  variant="gold"
                >
                  <Check aria-hidden />
                  {t("submit.send")}
                </SubmitButton>
              )}
            </div>
          </div>,
          document.body,
        )}

      <Confirm
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open) setLeaving(null);
        }}
        title={t("submit.leave.title")}
        description={t("submit.leave.text")}
        confirmLabel={t("submit.leave.confirm")}
        cancelLabel={t("submit.leave.stay")}
        onConfirm={leave}
      />
    </div>
  );
}

function tile(selected: boolean, disabled = false) {
  return cn(
    "relative rounded-box border transition-[border-color,background-color,box-shadow,scale] duration-200 ease-miqat",
    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold",
    disabled
      ? "cursor-not-allowed border-line bg-canvas opacity-60"
      : "cursor-pointer active:scale-[0.98]",
    selected
      ? "border-teal bg-firuze/6 shadow-[0_0_0_1px_var(--color-teal)]"
      : !disabled && "border-line-strong bg-white hover:border-green-900/30",
  );
}
