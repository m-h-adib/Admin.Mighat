"use client";

import { useState, type ReactNode } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { adminButton } from "@/components/admin/button";
import { Select } from "@/components/admin/controls";
import { useToast } from "@/components/admin/toast";
import { useQueryState } from "@/features/admin/navigation";
import { useApiMutation, useApiQuery } from "@/lib/api/queries";
import { type ApiError } from "@/lib/api/errors";
import { type Input, type WriteOperation, type Result } from "@/lib/api/contracts";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import { displayTime } from "@/lib/jalali";
import { latinDigits } from "@/lib/digits";

export const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export const integer = (form: FormData, key: string) => Number(latinDigits(text(form, key)));
export const countLabel = (value?: number | null) => (value == null ? "—" : formatNumber(value));
export const dateLabel = (date?: string | null) => (date ? formatDateTime(displayTime(date)) : "—");

export function Problem({ error, retry }: { error: ApiError | null; retry?: () => void }) {
  if (!error) return null;
  return (
    <div
      dir="rtl"
      role="alert"
      className="flex flex-wrap items-center gap-2 rounded-btn-sm border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger-ink"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p>{error.message}</p>
        {error.retryAfter && (
          <p>پس از {error.retryAfter.toLocaleString("fa")} ثانیه دوباره امتحان کنید.</p>
        )}
        {[...new Set(Object.values(error.fields))]
          .filter((value) => value !== error.message)
          .map((value) => (
            <p key={value}>{value}</p>
          ))}
      </div>
      {retry && (
        <button type="button" className={adminButton({ size: "sm" })} onClick={retry}>
          تلاش دوباره
        </button>
      )}
    </div>
  );
}

export function Resource<T>({
  query,
  children,
}: {
  query: UseQueryResult<T, ApiError>;
  children: (data: T) => ReactNode;
}) {
  if (query.isLoadingError || (query.isError && [401, 403].includes(query.error.status)))
    return <Problem error={query.error} retry={() => void query.refetch()} />;
  if (query.isPending)
    return (
      <p role="status" className="flex items-center gap-2 p-5 text-sm text-ink-muted">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        {query.isPaused ? "منتظر اتصال به اینترنت…" : "در حال دریافت اطلاعات…"}
      </p>
    );
  return (
    <div className="min-w-0" aria-busy={query.isFetching}>
      {query.isRefetchError && <Problem error={query.error} retry={() => void query.refetch()} />}
      {children(query.data)}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-9 text-center text-sm text-ink-muted">{children}</p>;
}

export function Save({ pending, children = "ذخیره" }: { pending: boolean; children?: ReactNode }) {
  return (
    <button
      type="submit"
      className={adminButton({ variant: "primary", className: "self-end" })}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? "در حال ارسال…" : children}
    </button>
  );
}

export function useSave<K extends WriteOperation>(name: K, done?: () => void) {
  const mutation = useApiMutation(name);
  const notify = useToast();
  return {
    reset: mutation.reset,
    pending: mutation.isPending,
    error: mutation.error,
    save: (input: Input<K>) => {
      if (mutation.isPending) return;
      mutation.mutate(input, {
        onSuccess: () => {
          notify({ tone: "success", title: "تغییرات با موفقیت ثبت شد." });
          done?.();
        },
      });
    },
  };
}

type Options = Result<"GetLanguages">;
export function options(items: Options) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.title, (counts.get(item.title) ?? 0) + 1);
  return items.map(({ id, title }) => ({
    value: String(id),
    label: counts.get(title)! > 1 ? title + " · " + id.toLocaleString("fa") : title,
  }));
}

export function WithLanguage({ children }: { children: (languageId: number) => ReactNode }) {
  const query = useApiQuery("GetLanguages", {});
  const [current, set] = useState<number>();
  return (
    <Resource query={query}>
      {(languages) => {
        const language =
          languages.find((item) => item.id === current) ??
          languages.find((item) => item.title === "فارسی") ??
          languages[0];
        if (!language) return <Empty>زبانی برای مدیریت محتوا تعریف نشده است.</Empty>;
        return (
          <>
            <div className="mb-4 flex items-center gap-3 text-caption text-ink-muted">
              زبان محتوا
              <Select
                aria-label="زبان محتوا"
                size="sm"
                options={options(languages)}
                value={String(language.id)}
                onValueChange={(value) => set(Number(value))}
                className="min-w-36"
              />
            </div>
            <div key={language.id}>{children(language.id)}</div>
          </>
        );
      }}
    </Resource>
  );
}

export function WithPeriod({ children }: { children: (priodId: number) => ReactNode }) {
  const { params, update } = useQueryState();
  const query = useApiQuery("GetPriodFilter", {});
  return (
    <Resource query={query}>
      {(periods) => {
        const period =
          periods.find((p) => p.id === Number(params.get("edition"))) ??
          periods.find((p) => p.isDefault) ??
          periods[0];
        if (!period) return <Empty>هنوز دوره‌ای برای نمایش تعریف نشده است.</Empty>;
        return (
          <>
            <div className="mb-4 flex items-center gap-3 text-caption text-ink-muted">
              دوره جشنواره
              <Select
                aria-label="دوره جشنواره"
                size="sm"
                options={options(periods)}
                value={String(period.id)}
                onValueChange={(edition) => update({ edition })}
                className="max-w-60 min-w-36"
              />
            </div>
            <div key={period.id}>{children(period.id)}</div>
          </>
        );
      }}
    </Resource>
  );
}
export function paging(params: URLSearchParams) {
  const num = Number(params.get("page"));
  return {
    PageNumber: Number.isSafeInteger(num) && num > 0 ? num : 1,
    PageSize: 20,
    Term: params.get("q")?.trim() || undefined,
    ProvinceId: Number(params.get("province")) || undefined,
  };
}
