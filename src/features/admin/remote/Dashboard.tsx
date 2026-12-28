"use client";

import { ArrowLeft, Users, Palette, CalendarRange, Settings2 } from "lucide-react";
import { Card } from "@/components/admin/primitives";
import { PageHeader } from "@/components/admin/page-header";
import { AdminLink, QueryStateProvider } from "@/features/admin/navigation";
import { formatNumber } from "@/lib/admin/format";
import { useApiQuery } from "@/lib/api/queries";
import { WithPeriod } from "./shared";

export function Dashboard() {
  return (
    <QueryStateProvider>
      <PageHeader title="پیشخوان" description="آمار ثبت‌شده در دورهٔ انتخابی" />
      <WithPeriod>{(id) => <Totals id={id} />}</WithPeriod>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {[
          { icon: CalendarRange, label: "دوره‌ها و بخش‌های جشنواره", href: "/admin/festival" },
          { icon: Settings2, label: "تنظیمات سایت", href: "/admin/site" },
        ].map((item) => (
          <AdminLink
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 rounded-box border border-line bg-white p-5 text-sm font-bold text-ink shadow-card hover:border-teal"
          >
            <item.icon className="size-5 text-teal" />
            {item.label}
            <ArrowLeft className="ms-auto size-4" />
          </AdminLink>
        ))}
      </div>
    </QueryStateProvider>
  );
}

function Totals({ id }: { id: number }) {
  const input = { PriodId: id, PageNumber: 1, PageSize: 1 };
  const arts = useApiQuery("GetArts", input);
  const users = useApiQuery("GetUsers", input);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {[
        { icon: Palette, label: "آثار هنری", href: "art", query: arts },
        { icon: Users, label: "شرکت‌کنندگان", href: "participants", query: users },
      ].map((item) => (
        <Card key={item.href} className="p-5">
          <AdminLink
            href={`/admin/${item.href}?edition=${id}`}
            className="mb-4 flex items-center gap-2 text-sm font-bold text-teal"
          >
            <item.icon className="size-5" />
            {item.label}
            <ArrowLeft className="ms-auto size-4" />
          </AdminLink>
          {item.query.error ? (
            <button className="text-sm text-danger" onClick={() => void item.query.refetch()}>
              {item.query.error.message} · تلاش دوباره
            </button>
          ) : (
            <p className="text-4xl font-bold text-ink">
              {item.query.data ? formatNumber(item.query.data.paging.totalItems) : "…"}
            </p>
          )}
        </Card>
      ))}
    </div>
  );
}
