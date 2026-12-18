import { type Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarClock, Medal, Trophy } from "lucide-react";
import { type CategoryId } from "@/types/domain";
import { cn } from "@/lib/cn";
import { getPageLocale } from "@/i18n/locale";
import { renderTime } from "@/lib/admin/format";
import {
  getPanelFestival,
  listAnnouncedEditions,
  listMyWorks,
  listWinners,
  localized,
} from "@/lib/panel/api";
import { requireParticipant } from "@/lib/panel/session";
import { Badge, Card, EmptyState } from "@/components/admin/primitives";
import { PageHeader } from "@/components/admin/page-header";
import { GirihPattern } from "@/components/ornaments/GirihPattern";
import { Star8Gem } from "@/components/ornaments/Star8";
import { LiveCountdown } from "@/features/admin/timers/LiveCountdown";
import { ResultCard } from "@/features/panel/ResultCard";
import { SectionTitle, getDateFormat, getSectionLabel } from "@/features/panel/parts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Panel");
  return { title: t("results.title") };
}

const medals = {
  1: "bg-gold text-green-950",
  2: "bg-mist-light text-green-900",
  3: "bg-gold-ink/80 text-white",
};

export default async function ResultsPage() {
  const participant = await requireParticipant();
  const [locale, t, format, date, section, works, festival, editions] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getFormatter(),
    getDateFormat(),
    getSectionLabel(),
    listMyWorks(participant.id),
    getPanelFestival(participant.id),
    listAnnouncedEditions(),
  ]);
  const now = renderTime();
  const latest = editions[0];
  const winners = latest ? await listWinners(latest.id) : [];
  const mine = new Set(works.map((work) => work.id));
  const topics = new Map(festival.topics.map((topic) => [topic.id, topic.title]));
  const winnerSection = (winner: (typeof winners)[number]) =>
    winner.kind === "art"
      ? t(`categories.${winner.category as CategoryId}`)
      : localized(topics.get(winner.category) ?? { fa: winner.category }, locale);

  const best = works
    .filter((work) => work.status === "selected" && work.result)
    .sort((a, b) => (a.result?.rank ?? 9) - (b.result?.rank ?? 9))[0];
  const upcoming = festival.edition.announced ? undefined : festival.edition;
  const waiting = works.filter(
    (work) => work.edition.current && work.status !== "rejected" && !work.result,
  ).length;
  const byEdition = editions
    .map((edition) => ({
      edition,
      works: works
        .filter((work) => work.edition.id === edition.id && work.result)
        .sort((a, b) => (b.result?.score ?? 0) - (a.result?.score ?? 0)),
    }))
    .filter((group) => group.works.length > 0);

  return (
    <>
      <PageHeader title={t("results.title")} description={t("results.description")} />

      <div className="flex flex-col gap-6 lg:gap-8">
        <div className={cn("grid gap-4", best && upcoming && "lg:grid-cols-[minmax(0,1.4fr)_1fr]")}>
          {best?.result && (
            <section className="relative isolate overflow-hidden rounded-card-lg bg-green-950 p-6 text-parchment shadow-lift motion-safe:animate-page-in sm:p-7">
              <GirihPattern opacity={0.09} />
              <div
                aria-hidden
                className="pointer-events-none absolute -end-20 -top-24 -z-10 size-72 rounded-full bg-gold/20 blur-3xl"
              />
              <Star8Gem className="absolute end-6 top-6 size-14 drop-shadow-wordmark sm:size-16" />
              <p className="relative flex items-center gap-2 text-caption text-gold-light">
                <Trophy className="size-4" aria-hidden />
                {t("results.awardEyebrow", { edition: localized(best.edition.title, locale) })}
              </p>
              <h2 className="relative mt-3 max-w-[16rem] text-3xl font-extrabold sm:max-w-none sm:text-4xl">
                {best.result.rank
                  ? t("results.awardTitle", {
                      rank: t(`ranks.${best.result.rank}`),
                      section: section(best),
                    })
                  : t("results.selectedTitle", { section: section(best) })}
              </h2>
              <p className="relative mt-2 text-lead text-mist-light">«{best.title}»</p>
              <p className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-white/8 px-3.5 py-1.5 text-caption text-gold-light ring-1 ring-gold/25">
                <Medal className="size-4" aria-hidden />
                {t("work.finalScore")}: {format.number(best.result.score)} {t("score.outOf")}
              </p>
            </section>
          )}

          {upcoming && (
            <Card className="flex flex-col justify-between gap-4 p-5">
              <div>
                <p className="flex items-center gap-2 text-body font-bold text-ink">
                  <span className="flex size-8 items-center justify-center rounded-md bg-firuze/10 text-firuze-deep">
                    <CalendarClock className="size-4.5" aria-hidden />
                  </span>
                  {t("results.upcomingTitle", { edition: localized(upcoming.title, locale) })}
                </p>
                <p className="mt-2 text-caption text-ink-muted">
                  {waiting > 0
                    ? t("results.upcomingText", { count: waiting })
                    : t("results.upcomingNone")}
                </p>
              </div>
              {upcoming.closingDate && (
                <div>
                  <p className="mb-2 text-2xs text-ink-muted">
                    {t("results.ceremony")} · {date(upcoming.closingDate, "long")}
                  </p>
                  <LiveCountdown
                    endsAt={upcoming.closingDate}
                    initialNow={now}
                    size="sm"
                    locale={locale}
                    labels={{
                      days: t("countdown.days"),
                      hours: t("countdown.hours"),
                      minutes: t("countdown.minutes"),
                      seconds: t("countdown.seconds"),
                      ended: t("countdown.ended"),
                    }}
                  />
                </div>
              )}
            </Card>
          )}
        </div>

        {byEdition.length === 0 ? (
          <Card>
            <EmptyState
              icon={Trophy}
              title={t("results.emptyTitle")}
              description={t("results.emptyText")}
            />
          </Card>
        ) : (
          byEdition.map(({ edition, works: list }) => (
            <section key={edition.id} aria-labelledby={`results-${edition.id}`}>
              <SectionTitle
                id={`results-${edition.id}`}
                title={t("results.mine", { edition: localized(edition.title, locale) })}
              />
              <div className="grid gap-4 lg:grid-cols-2">
                {list.map((work) => (
                  <ResultCard key={work.id} work={work} result={work.result!} linked />
                ))}
              </div>
            </section>
          ))
        )}

        {latest && winners.length > 0 && (
          <section aria-labelledby="winners">
            <SectionTitle
              id="winners"
              title={t("results.winners", { edition: localized(latest.title, locale) })}
            />
            <Card>
              <ul className="divide-y divide-line">
                {winners.map((winner) => {
                  const you = winner.submissionId !== undefined && mine.has(winner.submissionId);
                  return (
                    <li
                      key={winner.id}
                      className={cn(
                        "flex items-center gap-3.5 px-4 py-3 sm:px-5",
                        you && "bg-gold/8",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-full text-caption font-extrabold shadow-card",
                          medals[winner.rank],
                        )}
                        aria-label={t(`ranks.${winner.rank}`)}
                      >
                        <Medal className="size-4.5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-ink">
                          {localized(winner.title, locale)}
                        </p>
                        <p className="truncate text-2xs text-ink-muted">
                          {localized(winner.name, locale)} · {localized(winner.province, locale)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {you && <Badge tone="green">{t("results.you")}</Badge>}
                        <span className="text-2xs text-ink-muted">
                          {winnerSection(winner)} · {t(`ranks.${winner.rank}`)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        )}
      </div>
    </>
  );
}
