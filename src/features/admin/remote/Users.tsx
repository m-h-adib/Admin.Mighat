"use client";

import { useState } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { Card } from "@/components/admin/primitives";
import { Table, Td, Th, Tr } from "@/components/admin/table";
import { Field, Input } from "@/components/admin/form";
import { Dialog, DialogContent, DialogTrigger } from "@/components/admin/overlay";
import { adminButton } from "@/components/admin/button";
import { FilterSelect, Pagination, SearchBox, Toolbar, ClearFilters } from "@/features/admin/list";
import { QueryStateProvider, useQueryState } from "@/features/admin/navigation";
import { useApiQuery } from "@/lib/api/queries";
import { formatDigits } from "@/lib/admin/format";
import {
  countLabel,
  dateLabel,
  Empty,
  options,
  paging,
  Problem,
  Resource,
  Save,
  useSave,
  WithPeriod,
} from "./shared";

export function Participants() {
  return (
    <QueryStateProvider>
      <PageHeader title="شرکت‌کنندگان" />
      <WithPeriod>{(id) => <Directory period={id} />}</WithPeriod>
    </QueryStateProvider>
  );
}

function Directory({ period }: { period: number }) {
  const { params } = useQueryState();
  const provinces = useApiQuery("GetProvinces", {});
  const list = useApiQuery("GetUsers", { ...paging(params), PriodId: period });
  return (
    <Card className="overflow-hidden">
      <Toolbar>
        <SearchBox placeholder="نام، کد ملی یا تلفن همراه" />
        <Resource query={provinces}>
          {(data) => (
            <FilterSelect
              param="province"
              label="استان"
              options={options(data)}
              allLabel="همه استان‌ها"
            />
          )}
        </Resource>
        <ClearFilters params={["q", "province"]} />
        <ImportUsers period={period} />
      </Toolbar>
      <Resource query={list}>
        {({ items, paging }) => (
          <>
            {!items.length ? (
              <Empty>شرکت‌کننده‌ای پیدا نشد.</Empty>
            ) : (
              <Table>
                <thead>
                  <tr>
                    {[
                      "نام و نام خانوادگی",
                      "کد ملی",
                      "تلفن همراه",
                      "کاروان",
                      "استان",
                      "آثار",
                      "مقالات",
                      "ثبت‌نام",
                    ].map((title) => (
                      <Th key={title}>{title}</Th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((person) => (
                    <Tr key={person.id}>
                      <Td className="min-w-36 font-bold">{person.name || "—"}</Td>
                      <Td>{formatDigits(person.nationalCode ?? "—")}</Td>
                      <Td>{formatDigits(person.mobile ?? "—")}</Td>
                      <Td>{person.karvan ?? "—"}</Td>
                      <Td>{person.province ?? "—"}</Td>
                      <Td>{countLabel(person.artNo)}</Td>
                      <Td>{countLabel(person.articleNo)}</Td>
                      <Td className="whitespace-nowrap">{dateLabel(person.registerDate)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
            <Pagination total={paging.totalItems} page={paging.page} pageSize={paging.size} />
          </>
        )}
      </Resource>
    </Card>
  );
}

function ImportUsers({ period }: { period: number }) {
  const [open, setOpen] = useState(false);
  const { save, pending, error, reset } = useSave("ImportUsers", () => setOpen(false));
  const [problem, setProblem] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) {
          reset();
          setProblem("");
          setOpen(value);
        }
      }}
    >
      <DialogTrigger asChild>
        <button className={adminButton({ variant: "primary", size: "sm", className: "ms-auto" })}>
          ورود از اکسل
        </button>
      </DialogTrigger>
      <DialogContent title="افزودن شرکت‌کنندگان از اکسل">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const file = new FormData(event.currentTarget).get("File");
            if (!(file instanceof File) || !file.size || !/[.]xlsx?$/i.test(file.name)) {
              setProblem("فایل اکسل معتبر و غیرخالی انتخاب کنید.");
              return;
            }
            save({ PriodId: period, File: file });
          }}
        >
          <a
            className="text-sm font-bold text-teal underline"
            href="/api/miqat/user-template"
            download
          >
            دریافت قالب اکسل
          </a>
          <Field label="فایل شرکت‌کنندگان" required error={problem || error?.fields.File}>
            <Input
              type="file"
              name="File"
              accept=".xlsx,.xls"
              onChange={() => setProblem("")}
              required
              className="py-2"
            />
          </Field>
          <Problem error={error} />
          <Save pending={pending}>افزودن به دورهٔ انتخابی</Save>
        </form>
      </DialogContent>
    </Dialog>
  );
}
