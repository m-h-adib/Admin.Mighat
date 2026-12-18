import { type Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  CircleX,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  PartyPopper,
  RotateCcw,
} from "lucide-react";
import { getPageLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { readParam } from "@/lib/admin/params";
import { getMyWork, getPanelFestival, localized } from "@/lib/panel/api";
import { getParticipant, requireParticipant } from "@/lib/panel/session";
import { megabytes } from "@/lib/panel/submission";
import { adminButton } from "@/components/admin/button";
import { Card, CardHeader } from "@/components/admin/primitives";
import { Star8Gem } from "@/components/ornaments/Star8";
import { ResultCard } from "@/features/panel/ResultCard";
import {
  StatusBadge,
  Timeline,
  WorkIcon,
  getDateFormat,
  getSectionLabel,
} from "@/features/panel/parts";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/works/[id]">): Promise<Metadata> {
  const participant = await getParticipant();
  const work = participant && (await getMyWork(participant.id, (await params).id));
  return { title: work?.title };
}

const fileIcons = {
  image: FileImage,
  video: FileVideo,
  audio: FileAudio,
  text: FileText,
  document: FileText,
};

export default async function WorkPage({
  params,
  searchParams,
}: PageProps<"/[locale]/works/[id]">) {
  const participant = await requireParticipant();
  const work = await getMyWork(participant.id, (await params).id);
  if (!work) notFound();
  const sent = readParam(await searchParams, "sent") === "1";
  const [locale, t, date, section, festival] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getDateFormat(),
    getSectionLabel(),
    getPanelFestival(participant.id),
  ]);
  const FileIcon = fileIcons[work.file.type];
  const canResubmit =
    work.status === "rejected" && work.edition.current && festival.intake[work.kind].open;

  const facts = [
    { label: t("work.code"), value: work.code, ltr: true },
    { label: work.kind === "art" ? t("work.section") : t("work.topic"), value: section(work) },
    { label: t("work.edition"), value: localized(work.edition.title, locale) },
    { label: t("work.date"), value: date(work.submittedAt, "long") },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/works"
        className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-caption text-ink-muted transition-colors hover:text-teal"
      >
        <ArrowRight className="size-3.5 ltr:rotate-180" aria-hidden />
        {t("work.back")}
      </Link>

      {sent && (
        <div className="relative mb-5 flex items-start gap-3.5 overflow-hidden rounded-box border border-teal/25 bg-firuze/8 p-4 motion-safe:animate-pop-in">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal text-white">
            <PartyPopper className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-body font-bold text-ink">{t("work.sentTitle")}</p>
            <p className="mt-0.5 text-caption text-ink-muted">
              {t("work.sentText", { code: work.code })}
            </p>
          </div>
          <Star8Gem className="absolute -end-4 -bottom-4 size-20 opacity-15" />
        </div>
      )}

      <header className="flex items-start gap-4">
        <WorkIcon work={work} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold wrap-anywhere text-ink sm:text-3xl">
            {work.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge work={work} />
            <span className="text-caption text-ink-muted">
              {t(`kinds.${work.kind}.one`)} · {section(work)}
            </span>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {work.status === "rejected" && (
            <section className="rounded-box border border-danger/25 bg-danger/5 p-4">
              <div className="flex items-start gap-3">
                <CircleX className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-danger-ink">{t("work.rejectedTitle")}</h2>
                  {work.rejectReason && (
                    <p className="mt-0.5 text-caption text-ink">
                      {t("work.rejectedReason", { reason: work.rejectReason })}
                    </p>
                  )}
                </div>
              </div>
              {canResubmit && (
                <Link
                  href={`/submit?kind=${work.kind}&category=${work.category}`}
                  className={adminButton({ variant: "primary", size: "sm", className: "mt-3.5" })}
                >
                  <RotateCcw aria-hidden />
                  {t("work.resubmit")}
                </Link>
              )}
            </section>
          )}

          {work.result && <ResultCard work={work} result={work.result} />}

          <Card>
            <CardHeader title={t("work.journey")} />
            <div className="px-5 pt-4 pb-5">
              <Timeline work={work} />
            </div>
          </Card>

          {work.summary && (
            <Card>
              <CardHeader title={work.kind === "science" ? t("work.abstract") : t("work.about")} />
              <p className="px-5 pt-2 pb-5 text-body leading-loose wrap-anywhere text-ink">
                {work.summary}
              </p>
            </Card>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <Card>
            <dl className="divide-y divide-line">
              {facts.map((fact) => (
                <div key={fact.label} className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-caption text-ink-muted">{fact.label}</dt>
                  <dd
                    dir={fact.ltr ? "ltr" : undefined}
                    className="min-w-0 truncate text-sm font-medium text-ink"
                  >
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="p-4">
            <p className="mb-3 text-caption font-bold text-ink">{t("work.file")}</p>
            <div className="flex items-center gap-3 rounded-btn-sm bg-canvas p-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-white text-teal shadow-card">
                <FileIcon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  <bdi>{work.file.name}</bdi>
                </p>
                <p className="text-2xs text-ink-muted">
                  {t("submit.sizeMb", { size: megabytes(work.file.size) })}
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
