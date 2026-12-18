import { type Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import {
  BookOpenText,
  CircleAlert,
  Hourglass,
  Layers,
  type LucideIcon,
  Palette,
  Send,
  Sparkles,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getPageLocale } from "@/i18n/locale";
import { Link } from "@/i18n/navigation";
import { siteHref } from "@/lib/env";
import { renderTime } from "@/lib/admin/format";
import { getPanelFestival, listMyWorks, listNews, localized } from "@/lib/panel/api";
import { requireParticipant } from "@/lib/panel/session";
import { adminButton } from "@/components/admin/button";
import { EmptyState } from "@/components/admin/primitives";
import { buttonVariants } from "@/components/ui/button-variants";
import { GirihPattern } from "@/components/ornaments/GirihPattern";
import { LiveCountdown } from "@/features/admin/timers/LiveCountdown";
import { SectionTitle, TextLink, WorkCard, getDateFormat } from "@/features/panel/parts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Panel");
  return { title: t("home.title") };
}

const newsTones = {
  pine: "bg-tone-pine",
  umber: "bg-tone-umber",
  indigo: "bg-tone-indigo",
  plum: "bg-tone-plum",
  jade: "bg-tone-jade",
  rust: "bg-tone-rust",
  ocean: "bg-tone-ocean",
  olive: "bg-tone-olive",
};

export default async function ParticipantHome() {
  const participant = await requireParticipant();
  const [locale, t, format, date, works, festival, news] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getFormatter(),
    getDateFormat(),
    listMyWorks(participant.id),
    getPanelFestival(participant.id),
    listNews(3),
  ]);
  const now = renderTime();
  const { edition, intake } = festival;
  const open = intake.art.open || intake.science.open;
  const timer = festival.timers[0];
  const deadline =
    timer?.endsAt ??
    [intake.art, intake.science]
      .filter((item) => item.open && item.deadline && new Date(item.deadline).getTime() > now)
      .map((item) => item.deadline!)
      .sort()[0];

  const stats = [
    { key: "sent", icon: Send, value: works.length },
    {
      key: "active",
      icon: Hourglass,
      value: works.filter((work) => ["pending", "judging", "awaiting"].includes(work.status))
        .length,
    },
    {
      key: "selected",
      icon: Trophy,
      value: works.filter((work) => work.status === "selected").length,
    },
  ] as const;

  const submitLabels = { art: t("home.submitArt"), science: t("home.submitScience") };
  const rejected = works.find((work) => work.status === "rejected" && work.edition.current);
  const announced = works.find((work) => work.result)?.edition;

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <section className="relative isolate overflow-hidden rounded-card-lg bg-green-950 p-5 text-parchment shadow-lift sm:p-7">
        <GirihPattern opacity={0.07} />
        <div
          aria-hidden
          className="pointer-events-none absolute -end-24 -top-28 -z-10 size-80 rounded-full bg-firuze/18 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -start-16 -bottom-32 -z-10 size-72 rounded-full bg-gold/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-caption text-mist">
              {t("editionCaravan", {
                edition: localized(edition.title, locale),
                caravan: format.number(Number(participant.caravanNo), { useGrouping: false }),
              })}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-parchment sm:text-4xl">
              {t("home.greeting", { name: participant.firstName })}
            </h1>
            <div className="mt-5 hidden gap-2.5 lg:flex">
              <SubmitLinks open={open} labels={submitLabels} />
            </div>
          </div>
          {open && deadline ? (
            <div>
              <p className="mb-2 text-caption text-gold-light">
                {timer ? localized(timer.label, locale) : t("home.deadline")}
              </p>
              <LiveCountdown
                endsAt={deadline}
                initialNow={now}
                tone="dark"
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
          ) : (
            !open && <p className="text-body text-mist-light">{t("home.closed")}</p>
          )}
          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <SubmitLinks open={open} labels={submitLabels} />
          </div>
        </div>

        <dl
          aria-label={t("home.stats.label")}
          className="relative mt-6 grid grid-cols-3 rounded-box bg-white/6 ring-1 ring-white/8 backdrop-blur-sm"
        >
          {stats.map((stat, index) => (
            <div
              key={stat.key}
              className={cn(
                "flex flex-col items-center gap-0.5 px-2 py-3 text-center sm:flex-row sm:justify-center sm:gap-3",
                index > 0 && "border-s border-white/8",
              )}
            >
              <stat.icon className="hidden size-5 text-gold-light sm:block" aria-hidden />
              <dd className="order-first text-2xl leading-tight font-bold text-parchment tabular-nums sm:order-none">
                {format.number(stat.value)}
              </dd>
              <dt className="text-2xs text-mist sm:text-caption">{t(`home.stats.${stat.key}`)}</dt>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          {(rejected || announced) && (
            <div className="flex flex-col gap-3">
              {announced && (
                <Notice
                  tone="gold"
                  icon={Trophy}
                  title={t("home.announced.title", {
                    edition: localized(announced.title, locale),
                  })}
                  text={t("home.announced.text")}
                  action={{ href: "/results", label: t("home.announced.action") }}
                />
              )}
              {rejected && (
                <Notice
                  tone="danger"
                  icon={CircleAlert}
                  title={t("home.rejected.title", { title: rejected.title })}
                  text={t("home.rejected.text", { reason: rejected.rejectReason ?? "—" })}
                  action={
                    intake[rejected.kind].open
                      ? {
                          href: `/submit?kind=${rejected.kind}&category=${rejected.category}`,
                          label: t("home.rejected.action"),
                        }
                      : undefined
                  }
                />
              )}
            </div>
          )}

          <section aria-labelledby="recent-works">
            <SectionTitle
              id="recent-works"
              title={t("home.recent")}
              action={works.length > 0 && <TextLink href="/works">{t("home.seeAll")}</TextLink>}
            />
            {works.length === 0 ? (
              <div className="rounded-box border border-dashed border-line-strong bg-white/60">
                <EmptyState
                  icon={Layers}
                  title={t("home.emptyTitle")}
                  description={t("home.emptyText")}
                  action={
                    <Link
                      href="/submit"
                      className={adminButton({ variant: "primary", className: "mt-1" })}
                    >
                      {t("nav.submit")}
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {works.slice(0, 4).map((work, index) => (
                  <WorkCard key={work.id} work={work} index={index} />
                ))}
              </div>
            )}
          </section>
        </div>

        {news.length > 0 && (
          <section aria-labelledby="festival-news" className="min-w-0">
            <SectionTitle
              id="festival-news"
              title={t("home.news")}
              action={
                <a
                  href={siteHref("/news", locale)}
                  className="inline-flex min-h-9 items-center px-1 text-caption font-medium text-teal hover:text-green-900"
                >
                  {t("home.allNews")}
                </a>
              }
            />
            <ul className="-mx-4 no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
              {news.map((item) => (
                <li key={item.id} className="w-[min(18rem,78vw)] shrink-0 snap-start lg:w-auto">
                  <a
                    href={siteHref(`/news/${item.slug}`, locale)}
                    className={cn(
                      "group relative isolate flex h-full min-h-40 flex-col overflow-hidden rounded-box p-4 text-parchment shadow-card",
                      "transition-[box-shadow,scale] duration-200 ease-miqat hover:shadow-lift active:scale-[0.985]",
                      newsTones[item.tone],
                    )}
                  >
                    <GirihPattern opacity={0.08} />
                    <Sparkles
                      className="absolute end-4 top-4 size-4 text-gold-light/70"
                      aria-hidden
                    />
                    <time dateTime={item.publishAt} className="relative text-2xs text-gold-light">
                      {date(item.publishAt)}
                    </time>
                    <p className="relative mt-2 line-clamp-2 text-body leading-relaxed font-bold">
                      {localized(item.title, locale)}
                    </p>
                    <p className="relative mt-auto line-clamp-2 pt-2 text-caption text-mist-light">
                      {localized(item.excerpt, locale)}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function SubmitLinks({
  open,
  labels,
}: {
  open: boolean;
  labels: { art: string; science: string };
}) {
  if (!open) return null;
  return (
    <>
      <Link
        href="/submit?kind=art"
        className={buttonVariants({ variant: "gold", size: "sm", className: "px-3.5" })}
      >
        <Palette className="size-4.5" aria-hidden />
        {labels.art}
      </Link>
      <Link
        href="/submit?kind=science"
        className={buttonVariants({ variant: "ghost", size: "sm", className: "px-3.5" })}
      >
        <BookOpenText className="size-4.5" aria-hidden />
        {labels.science}
      </Link>
    </>
  );
}

function Notice({
  tone,
  icon: Icon,
  title,
  text,
  action,
}: {
  tone: "gold" | "danger";
  icon: LucideIcon;
  title: string;
  text: string;
  action?: { href: "/results" | `/submit?${string}`; label: string };
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-box border p-4 motion-safe:animate-page-in sm:flex-row sm:items-center",
        tone === "gold" ? "border-gold/40 bg-gold/10" : "border-danger/25 bg-danger/5",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            tone === "gold" ? "bg-gold text-green-950" : "bg-danger/12 text-danger",
          )}
        >
          <Icon className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">{title}</p>
          <p className="mt-0.5 text-caption text-ink-muted">{text}</p>
        </div>
      </div>
      {action && (
        <Link
          href={action.href}
          className={adminButton({
            variant: tone === "gold" ? "primary" : "outline",
            size: "sm",
            className: "self-start sm:self-auto",
          })}
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
