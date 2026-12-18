"use client";

import { useOptimistic, useTransition } from "react";
import { cn } from "@/lib/cn";
import { type Pathname } from "@/i18n/href";
import { useRouter } from "@/i18n/navigation";
import { Select } from "@/components/admin/controls";

export interface WorksFilter {
  label: string;
  value: string;
  options: { value: string; label: string; count: string; href: Pathname }[];
}

export function WorksFilters({ filters }: { filters: WorksFilter[] }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-2 sm:flex">
      {filters.map((filter) => (
        <FilterSelect key={filter.label} filter={filter} />
      ))}
    </div>
  );
}

function FilterSelect({ filter }: { filter: WorksFilter }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(filter.value);

  function change(next: string) {
    const option = filter.options.find((item) => item.value === next);
    if (!option) return;
    startTransition(() => {
      setValue(next);
      router.replace(option.href);
    });
  }

  return (
    <Select
      aria-label={filter.label}
      value={value}
      onValueChange={change}
      options={filter.options.map((option) => ({
        value: option.value,
        label: (
          <span className="flex items-center gap-2">
            {option.label}
            <span className="rounded-full bg-green-900/6 px-1.75 text-2xs font-bold text-ink-muted tabular-nums">
              {option.count}
            </span>
          </span>
        ),
      }))}
      className={cn("min-w-0 sm:w-52", pending && "opacity-70")}
    />
  );
}
