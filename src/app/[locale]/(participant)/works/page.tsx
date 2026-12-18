import { type Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Layers, Plus } from "lucide-react";
import { getPageLocale } from "@/i18n/locale";
import { type Pathname } from "@/i18n/href";
import { Link } from "@/i18n/navigation";
import { readOption } from "@/lib/admin/params";
import { listMyWorks, localized, type MyWork } from "@/lib/panel/api";
import { requireParticipant } from "@/lib/panel/session";
import { adminButton } from "@/components/admin/button";
import { EmptyState } from "@/components/admin/primitives";
import { PageHeader } from "@/components/admin/page-header";
import { SectionTitle, WorkCard } from "@/features/panel/parts";
import { WorksFilters } from "@/features/panel/WorksFilters";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Panel");
  return { title: t("works.title") };
}

const kinds = ["art", "science"] as const;
type Kind = (typeof kinds)[number];

interface Filter {
  kind?: Kind;
  edition?: string;
}

function worksHref(filter: Filter): Pathname {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `/works?${text}` : "/works";
}

const matches = (work: MyWork, filter: Filter) =>
  (!filter.kind || work.kind === filter.kind) &&
  (!filter.edition || work.edition.id === filter.edition);

export default async function WorksPage({ searchParams }: PageProps<"/[locale]/works">) {
  const participant = await requireParticipant();
  const [locale, t, format, works, params] = await Promise.all([
    getPageLocale(),
    getTranslations("Panel.works"),
    getFormatter(),
    listMyWorks(participant.id),
    searchParams,
  ]);
  const editions = [...new Map(works.map((work) => [work.edition.id, work.edition])).values()].sort(
    (a, b) => b.number - a.number,
  );
  const kind = readOption(params, "kind", kinds);
  const edition = readOption(
    params,
    "edition",
    editions.map((item) => item.id),
  );
  const count = (filter: Filter) =>
    format.number(works.filter((work) => matches(work, filter)).length);
  const shown = works.filter((work) => matches(work, { kind, edition }));

  const groups = new Map<string, { title: string; works: MyWork[] }>();
  for (const work of shown) {
    const group = groups.get(work.edition.id) ?? {
      title: localized(work.edition.title, locale),
      works: [],
    };
    group.works.push(work);
    groups.set(work.edition.id, group);
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        className="mb-5"
        actions={
          <Link
            href={kind ? `/submit?kind=${kind}` : "/submit"}
            className={adminButton({ variant: "primary", className: "max-lg:hidden" })}
          >
            <Plus aria-hidden />
            {t("submitNew")}
          </Link>
        }
      />

      <WorksFilters
        filters={[
          {
            label: t("filters.label"),
            value: kind ?? "all",
            options: [undefined, ...kinds].map((option) => ({
              value: option ?? "all",
              label: t(`filters.${option ?? "all"}`),
              count: count({ kind: option, edition }),
              href: worksHref({ kind: option, edition }),
            })),
          },
          ...(editions.length > 1
            ? [
                {
                  label: t("filters.editionLabel"),
                  value: edition ?? "all",
                  options: [undefined, ...editions].map((option) => ({
                    value: option?.id ?? "all",
                    label: option ? localized(option.title, locale) : t("filters.allEditions"),
                    count: count({ kind, edition: option?.id }),
                    href: worksHref({ kind, edition: option?.id }),
                  })),
                },
              ]
            : []),
        ]}
      />

      {shown.length === 0 ? (
        <div className="rounded-box border border-dashed border-line-strong bg-white/60">
          <EmptyState
            icon={Layers}
            title={t("emptyTitle")}
            description={t("emptyText")}
            action={
              <Link
                href={kind ? `/submit?kind=${kind}` : "/submit"}
                className={adminButton({ variant: "primary", className: "mt-1" })}
              >
                {t("emptyAction")}
              </Link>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {[...groups].map(([id, group]) => (
            <section key={id} aria-labelledby={`edition-${id}`}>
              <SectionTitle
                id={`edition-${id}`}
                title={group.title}
                action={
                  <span className="text-caption text-ink-muted">
                    {t("count", { count: group.works.length })}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {group.works.map((work, index) => (
                  <WorkCard key={work.id} work={work} index={index} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
