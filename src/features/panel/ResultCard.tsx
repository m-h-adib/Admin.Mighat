import { getFormatter, getTranslations } from "next-intl/server";
import { Award } from "lucide-react";
import { cn } from "@/lib/cn";
import { type MyWork, type WorkResult } from "@/lib/panel/api";
import { Card } from "@/components/admin/primitives";
import { GirihPattern } from "@/components/ornaments/GirihPattern";
import { ScoreRing, StatusBadge, WorkIcon, getSectionLabel } from "@/features/panel/parts";
import { Link } from "@/i18n/navigation";

export async function ResultCard({
  work,
  result,
  linked = false,
}: {
  work: MyWork;
  result: WorkResult;
  linked?: boolean;
}) {
  const [t, format, section] = await Promise.all([
    getTranslations("Panel"),
    getFormatter(),
    getSectionLabel(),
  ]);
  const winner = result.selected;
  const message = winner
    ? result.rank
      ? t("work.congratsRank", { rank: t(`ranks.${result.rank}`), section: section(work) })
      : t("work.congrats")
    : t("work.judgedText");

  return (
    <Card
      className={cn(
        "overflow-hidden motion-safe:animate-page-in",
        winner && "border-gold/50",
        linked && "transition-[border-color,box-shadow] duration-200 hover:shadow-lift",
      )}
    >
      <div
        className={cn(
          "relative isolate flex items-center gap-4 p-4 sm:p-5",
          winner ? "bg-gold/12" : "bg-firuze/6",
        )}
      >
        {winner && <GirihPattern opacity={0.1} />}
        <ScoreRing
          score={result.score}
          tone={winner ? "gold" : "teal"}
          label={`${t("work.finalScore")}: ${format.number(result.score)} ${t("score.outOf")}`}
        />
        <div className="relative min-w-0 flex-1">
          {linked ? (
            <Link
              href={`/works/${work.id}`}
              className="flex items-center gap-2.5 rounded-md hover:text-teal"
            >
              <WorkIcon work={work} />
              <span className="min-w-0">
                <span className="block truncate text-body font-bold text-ink">{work.title}</span>
                <span className="block truncate text-2xs text-ink-muted">{section(work)}</span>
              </span>
            </Link>
          ) : (
            <h2 className="text-body font-bold text-ink">{t("work.result")}</h2>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <StatusBadge work={work} />
            {winner && <Award className="size-4.5 text-gold-ink" aria-hidden />}
          </div>
          <p className="mt-2 text-caption text-ink-muted">{message}</p>
        </div>
      </div>

      {!linked && (
        <div className="border-t border-line px-4 pt-4 pb-5 sm:px-5">
          <p className="mb-3 text-caption font-bold text-ink">{t("work.criteria")}</p>
          <ul className="flex flex-col gap-3">
            {result.criteria.map((criterion) => (
              <li key={criterion.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-caption">
                  <span className="text-ink">
                    {criterion.title}
                    <span className="ms-1.5 text-2xs text-sage">
                      {t("score.weight", { weight: format.number(criterion.weight) })}
                    </span>
                  </span>
                  <span className="font-bold text-ink tabular-nums">
                    {t("score.criterionOutOf", { score: format.number(criterion.score) })}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-green-900/6">
                  <div
                    className={cn(
                      "h-full rounded-full motion-safe:animate-grow",
                      winner ? "bg-gold" : "bg-teal",
                    )}
                    style={{ width: `${criterion.score * 10}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
