import { type Metadata } from "next";
import { demoMode } from "@/lib/api/session";
import { Arts } from "@/features/admin/remote/Arts";
import { SubmissionsPage } from "@/features/admin/submissions/SubmissionsPage";

export const metadata: Metadata = { title: "آثار هنری" };

export default function Page({ searchParams }: PageProps<"/[locale]/admin/art">) {
  if (!demoMode) return <Arts />;
  return <SubmissionsPage kind="art" searchParams={searchParams} />;
}
