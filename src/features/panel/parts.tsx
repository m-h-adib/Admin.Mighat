import { type CSSProperties, type ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronLeft, CircleCheck, CircleX, type LucideIcon } from "lucide-react";
import { type CategoryId } from "@/types/domain";
import { cn } from "@/lib/cn";
import { getPageLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import {
  localized,
  type MyWork,
  type StepState,
  type WorkStatus,
  type WorkStep,
} from "@/lib/panel/api";
import { Badge, type BadgeTone } from "@/components/admin/primitives";
import { SubmissionIcon } from "@/features/admin/submissions/icons";

export async function getSectionLabel() {
  const [t, locale] = await Promise.all([getTranslations("Panel.categories"), getPageLocale()]);
  return (work: Pick<MyWork, "kind" | "category" | "topic">) =>
    work.kind === "art"
      ? t(work.category as CategoryId)
      : work.topic
        ? localized(work.topic, locale)
        : work.category;
}

export async function getDateFormat() {
  const format = await getFormatter();
  return (iso: string, style: "medium" | "long" = "medium") =>
    format.dateTime(new Date(iso), { dateStyle: style });
}

const statusTones: Record<WorkStatus, BadgeTone> = {
  pending: "pending",
  judging: "judging",
  awaiting: "judged",
  judged: "teal",
  selected: "selected",
  rejected: "rejected",
};

export async function StatusBadge({
  work,
  className,
}: {
  work: Pick<MyWork, "status" | "result">;
  className?: string;
}) {
  const t = await getTranslations("Panel");
  const rank = work.status === "selected" ? work.result?.rank : undefined;
  return (
    <Badge tone={statusTones[work.status]} dot className={className}>
      {rank ? t(`ranks.${rank}`) : t(`status.${work.status}`)}
    </Badge>
  );
}

const segmentTones: Record<StepState, string> = {
  done: "bg-teal",
  current: "bg-gold motion-safe:animate-shine",
  failed: "bg-danger",
  upcoming: "bg-line",
};

export function StepBar({ steps, className }: { steps: WorkStep[]; className?: string }) {
  return (
    <span aria-hidden className={cn("flex gap-1", className)}>
      {steps.map((step) => (
        <span key={step.key} className={cn("h-1 flex-1 rounded-full", segmentTones[step.state])} />
      ))}
    </span>
  );
}

const kindTiles = {
  art: "bg-firuze/10 text-firuze-deep",
  science: "bg-gold/15 text-gold-ink",
};

export function WorkIcon({
  work,
  size = "md",
}: {
  work: Pick<MyWork, "kind" | "category" | "status">;
  size?: "md" | "lg";
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "md" ? "size-12 rounded-btn" : "size-14 rounded-box",
        work.status === "selected" ? "bg-gold text-green-950" : kindTiles[work.kind],
      )}
    >
      <SubmissionIcon
        kind={work.kind}
        category={work.category}
        className={size === "md" ? "size-5.5" : "size-6.5"}
        aria-hidden
      />
    </span>
  );
}

export async function WorkCard({ work, index = 0 }: { work: MyWork; index?: number }) {
  const [t, section, date] = await Promise.all([
    getTranslations("Panel.works"),
    getSectionLabel(),
    getDateFormat(),
  ]);
  return (
    <Link
      href={`/works/${work.id}`}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className={cn(
        "group flex items-center gap-3.5 rounded-box border border-line bg-white p-3.5 shadow-card motion-safe:animate-page-in",
        "transition-[border-color,box-shadow,scale] duration-200 ease-miqat hover:border-line-strong hover:shadow-lift active:scale-[0.985]",
      )}
    >
      <WorkIcon work={work} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-bold text-ink">{work.title}</span>
        <span className="truncate text-2xs text-ink-muted">
          {section(work)} · {t("submittedOn", { date: date(work.submittedAt) })}
        </span>
        <span className="mt-2 flex items-center gap-2.5">
          <StatusBadge work={work} />
          <StepBar steps={work.steps} className="max-w-28 flex-1" />
        </span>
      </span>
      <ChevronLeft
        className="size-4.5 shrink-0 text-sage transition-transform duration-200 ease-miqat group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

export function SectionTitle({
  title,
  action,
  className,
  id,
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-3", className)}>
      <h2 id={id} className="text-lg font-bold text-ink">
        {title}
      </h2>
      {action}
    </div>
  );
}

export function TextLink({ href, children }: { href: `/${string}`; children: ReactNode }) {
  return (
    <Link
      href={href as "/"}
      className="group inline-flex min-h-9 items-center gap-1 rounded-md px-1 text-caption font-medium text-teal transition-colors hover:text-green-900"
    >
      {children}
      <ChevronLeft
        className="size-4 transition-transform duration-200 ease-miqat group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

export async function Timeline({ work }: { work: MyWork }) {
  const [t, date, format] = await Promise.all([
    getTranslations("Panel"),
    getDateFormat(),
    getFormatter(),
  ]);
  const hint = (step: WorkStep): string | undefined => {
    if (step.state === "failed") return t("stepHints.failed");
    if (step.state !== "current") return undefined;
    if (step.key === "review") return t("stepHints.review");
    if (step.key === "judging") return t("stepHints.judging");
    if (step.key === "result")
      return t("stepHints.result", {
        date: work.edition.closingDate ? date(work.edition.closingDate, "long") : "",
      });
    return undefined;
  };

  return (
    <ol className="flex flex-col">
      {work.steps.map((step, index) => {
        const last = index === work.steps.length - 1;
        const Icon: LucideIcon | undefined =
          step.state === "done" ? CircleCheck : step.state === "failed" ? CircleX : undefined;
        const note = hint(step);
        return (
          <li key={step.key} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && (
              <span
                aria-hidden
                className={cn(
                  "absolute start-3.75 top-8 bottom-1 w-0.5 rounded-full",
                  step.state === "done" ? "bg-teal/50" : "bg-line",
                )}
              />
            )}
            <span
              className={cn(
                "relative flex size-8 shrink-0 items-center justify-center rounded-full text-caption font-bold",
                step.state === "done" && "bg-teal text-white",
                step.state === "failed" && "bg-danger text-white",
                step.state === "current" && "bg-gold text-green-950 ring-4 ring-gold/20",
                step.state === "upcoming" && "border border-line-strong bg-white text-sage",
              )}
            >
              {step.state === "current" && (
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-gold/40 motion-safe:animate-ping"
                />
              )}
              {Icon ? (
                <Icon className="relative size-4.5" aria-hidden />
              ) : (
                <span className="relative">{format.number(index + 1)}</span>
              )}
            </span>
            <div className="min-w-0 pt-1">
              <p
                className={cn(
                  "text-sm font-bold",
                  step.state === "upcoming" ? "text-ink-muted" : "text-ink",
                  step.state === "failed" && "text-danger-ink",
                )}
              >
                {t(`steps.${step.key}`)}
              </p>
              {step.date && <p className="text-2xs text-ink-muted">{date(step.date, "long")}</p>}
              {note && <p className="mt-0.5 text-caption text-ink-muted">{note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export async function ScoreRing({
  score,
  label,
  tone = "teal",
  size = "md",
}: {
  score: number;
  label: string;
  tone?: "teal" | "gold";
  size?: "md" | "lg";
}) {
  const format = await getFormatter();
  const radius = 42;
  const length = 2 * Math.PI * radius;
  const offset = length * (1 - Math.min(100, Math.max(0, score)) / 100);
  return (
    <div
      className={cn("relative shrink-0", size === "md" ? "size-24" : "size-32")}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="8"
          className={tone === "gold" ? "stroke-gold/20" : "stroke-firuze/15"}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={offset}
          style={{ "--ring-from": length } as CSSProperties}
          className={cn(
            "motion-safe:animate-ring",
            tone === "gold" ? "stroke-gold" : "stroke-teal",
          )}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span
          className={cn(
            "leading-none font-extrabold text-ink tabular-nums",
            size === "md" ? "text-3xl" : "text-4xl",
          )}
        >
          {format.number(score)}
        </span>
      </span>
    </div>
  );
}
