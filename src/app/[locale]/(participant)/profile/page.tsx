import { type Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronLeft, ExternalLink, Info, Languages, LogOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { getPageLocale } from "@/i18n/locale";
import { localeSettings, locales } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { signOut } from "@/lib/auth/actions";
import { siteHref } from "@/lib/env";
import { persianDigits } from "@/lib/digits";
import { fullName } from "@/lib/admin/format";
import { listMyWorks } from "@/lib/panel/api";
import { requireParticipant } from "@/lib/panel/session";
import { Avatar, Card, CardHeader } from "@/components/admin/primitives";
import { GirihPattern } from "@/components/ornaments/GirihPattern";
import { getDateFormat } from "@/features/panel/parts";
import { ContactForm } from "@/features/panel/ContactForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Panel");
  return { title: t("profile.title") };
}

const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-5 text-sm text-ink transition-colors duration-150 hover:bg-green-900/4";

export default async function ProfilePage() {
  const participant = await requireParticipant();
  const [locale, t, format, date, works] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getFormatter(),
    getDateFormat(),
    listMyWorks(participant.id),
  ]);
  const digits = (value: string) => (locale === "fa" ? persianDigits(value) : value);
  const other = locales.find((item) => item !== locale)!;

  const details = [
    { label: t("profile.nationalId"), value: digits(participant.nationalId), ltr: true },
    { label: t("profile.caravan"), value: digits(participant.caravanNo), ltr: true },
    { label: t("profile.province"), value: participant.province },
    {
      label: t("profile.birthYear"),
      value: format.number(participant.birthYear, { useGrouping: false }),
    },
  ];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <section className="relative isolate overflow-hidden rounded-card-lg bg-green-950 px-5 py-6 text-parchment shadow-lift sm:px-7">
        <GirihPattern opacity={0.07} />
        <div
          aria-hidden
          className="pointer-events-none absolute -end-20 -top-24 -z-10 size-72 rounded-full bg-firuze/15 blur-3xl"
        />
        <div className="relative flex items-center gap-4">
          <span className="rounded-full p-1 ring-2 ring-gold/50">
            <Avatar name={fullName(participant)} id={participant.id} size="lg" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold">{fullName(participant)}</h1>
            <p className="mt-0.5 text-caption text-mist">
              {t("profile.summary", {
                works: works.length,
                editions: new Set(works.map((work) => work.edition.id)).size,
              })}
            </p>
            <p className="text-2xs text-sage">
              {t("profile.since", { date: date(participant.registeredAt, "long") })}
            </p>
          </div>
        </div>
      </section>

      <Card>
        <CardHeader title={t("profile.details")} />
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden border-y border-line bg-line">
          {details.map((item) => (
            <div key={item.label} className="bg-white px-5 py-3">
              <dt className="text-2xs text-ink-muted">{item.label}</dt>
              <dd
                dir={item.ltr ? "ltr" : undefined}
                className="mt-0.5 text-body font-bold text-ink tabular-nums rtl:text-end"
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="flex items-start gap-2 px-5 py-3.5 text-2xs text-ink-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-sage" aria-hidden />
          {t("profile.registryNote")}
        </p>
      </Card>

      <Card>
        <CardHeader title={t("profile.contact")} />
        <div className="px-5 pt-3 pb-5">
          <ContactForm locale={locale} phone={participant.phone} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title={t("profile.settings")} className="pb-2" />
        <ul className="divide-y divide-line">
          <li>
            <Link href="/profile" locale={other} lang={other} className={rowClass}>
              <Languages className="size-4.5 text-sage" aria-hidden />
              <span className="flex-1">{t("profile.language")}</span>
              <span className="text-caption text-ink-muted">
                {localeSettings[other].nativeName}
              </span>
              <ChevronLeft className="size-4 text-sage ltr:rotate-180" aria-hidden />
            </Link>
          </li>
          <li>
            <a href={siteHref("/", locale)} className={rowClass}>
              <ExternalLink className="size-4.5 text-sage" aria-hidden />
              <span className="flex-1">{t("profile.site")}</span>
              <ChevronLeft className="size-4 text-sage ltr:rotate-180" aria-hidden />
            </a>
          </li>
          <li>
            <form action={signOut}>
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className={cn(rowClass, "text-danger hover:bg-danger/5")}>
                <LogOut className="size-4.5 rtl:-scale-x-100" aria-hidden />
                <span className="flex-1 text-start">{t("logout")}</span>
              </button>
            </form>
          </li>
        </ul>
      </Card>
    </div>
  );
}
