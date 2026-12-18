import { type Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getPageLocale } from "@/i18n/locale";
import { readOption, readParam } from "@/lib/admin/params";
import { getPanelFestival, localized } from "@/lib/panel/api";
import { requireParticipant } from "@/lib/panel/session";
import { getDateFormat } from "@/features/panel/parts";
import { SubmitForm } from "@/features/panel/SubmitForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Panel");
  return { title: t("submit.title") };
}

export default async function SubmitPage({ searchParams }: PageProps<"/[locale]/submit">) {
  const participant = await requireParticipant();
  const [locale, t, date, festival] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel"),
    getDateFormat(),
    getPanelFestival(participant.id),
  ]);
  const params = await searchParams;
  const { intake } = festival;

  return (
    <div className="mx-auto max-w-3xl">
      <SubmitForm
        locale={locale}
        heading={{
          title: t("submit.title"),
          description: t("submit.description", {
            edition: localized(festival.edition.title, locale),
          }),
        }}
        initial={{
          kind: readOption(params, "kind", ["art", "science"] as const),
          category: readParam(params, "category"),
        }}
        intake={{
          art: {
            open: intake.art.open,
            closedMessage: localized(intake.art.closedMessage, locale),
            deadline: intake.art.deadline && date(intake.art.deadline, "long"),
          },
          science: {
            open: intake.science.open,
            closedMessage: localized(intake.science.closedMessage, locale),
            deadline: intake.science.deadline && date(intake.science.deadline, "long"),
          },
        }}
        categories={festival.categories.map((category) => ({
          ...category,
          label: t(`categories.${category.id}`),
        }))}
        topics={festival.topics.map((topic) => ({
          id: topic.id,
          label: localized(topic.title, locale),
        }))}
        science={festival.science}
      />
    </div>
  );
}
