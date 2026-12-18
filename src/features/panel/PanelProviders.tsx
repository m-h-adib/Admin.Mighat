"use client";

import { type ReactNode } from "react";
import { Direction } from "radix-ui";
import { Toaster } from "@/components/admin/toast";

export function PanelProviders({
  dir,
  toast,
  children,
}: {
  dir: "rtl" | "ltr";
  toast: { label: string; close: string };
  children: ReactNode;
}) {
  return (
    <Direction.Provider dir={dir}>
      <Toaster label={toast.label} closeLabel={toast.close}>
        {children}
      </Toaster>
    </Direction.Provider>
  );
}
