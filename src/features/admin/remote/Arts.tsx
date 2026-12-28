"use client";

import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/admin/primitives";
import {
  ClearFilters,
  DateRangeFilter,
  FilterSelect,
  SearchBox,
  Toolbar,
} from "@/features/admin/list";
import { QueryStateProvider, useQueryState } from "@/features/admin/navigation";
import { useApiQuery } from "@/lib/api/queries";
import { date } from "@/lib/api/contracts/common";
import { formatNumber } from "@/lib/admin/format";
import { Empty, options, paging, Resource, WithPeriod } from "./shared";

export function Arts() {
  return (
    <QueryStateProvider>
      <PageHeader title="آثار هنری" description="تعداد آثار بر اساس فیلترهای انتخابی" />
      <WithPeriod>{(id) => <ArtList period={id} />}</WithPeriod>
    </QueryStateProvider>
  );
}

function ArtList({ period }: { period: number }) {
  const { params } = useQueryState();
  const statuses = useApiQuery("GetStatusFilter", {});
  const sections = useApiQuery("GetSectionFilter", {});
  const provinces = useApiQuery("GetProvinces", {});
  const from = params.get("from") || undefined;
  const to = params.get("to") || undefined;
  const invalidDate = [from, to].some((value) => value && !date.safeParse(value).success);
  const invalid = invalidDate || (!!from && !!to && Date.parse(from) > Date.parse(to));
  const query = useApiQuery(
    "GetArts",
    {
      ...paging(params),
      PriodId: period,
      SectionId: Number(params.get("section")) || undefined,
      Status: Number(params.get("status")) || undefined,
      FromTime: from,
      ToTime: to,
    },
    !invalid,
  );
  return (
    <Card className="overflow-hidden">
      <Toolbar>
        <SearchBox placeholder="جست‌وجوی آثار" />
        <Resource query={statuses}>
          {(list) => (
            <FilterSelect
              param="status"
              label="وضعیت"
              allLabel="همه وضعیت‌ها"
              options={options(list)}
            />
          )}
        </Resource>
        <Resource query={sections}>
          {(list) => (
            <FilterSelect
              param="section"
              label="بخش"
              allLabel="همه بخش‌ها"
              options={options(list)}
            />
          )}
        </Resource>
        <Resource query={provinces}>
          {(list) => (
            <FilterSelect
              param="province"
              label="استان"
              allLabel="همه استان‌ها"
              options={options(list)}
            />
          )}
        </Resource>
        <DateRangeFilter />
        <ClearFilters params={["q", "status", "section", "province", "from", "to"]} />
      </Toolbar>
      {invalid ? (
        <p role="alert" className="p-4 text-sm text-danger">
          {invalidDate ? "تاریخ انتخابی معتبر نیست." : "تاریخ پایان نباید پیش از تاریخ شروع باشد."}
        </p>
      ) : (
        <Resource query={query}>
          {({ paging }) =>
            paging.totalItems === 0 ? (
              <Empty>اثری با این شرایط پیدا نشد.</Empty>
            ) : (
              <p className="p-5 text-sm text-ink">
                تعداد آثار مطابق فیلترها {formatNumber(paging.totalItems)}
              </p>
            )
          }
        </Resource>
      )}
    </Card>
  );
}
