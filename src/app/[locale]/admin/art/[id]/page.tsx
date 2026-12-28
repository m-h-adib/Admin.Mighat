import { type Metadata } from "next";
import { notFound } from "next/navigation";
import { demoMode } from "@/lib/api/session";
import { getSubmission } from "@/lib/admin/api/submissions";
import { SubmissionDetailPage } from "@/features/admin/submissions/SubmissionDetailPage";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/art/[id]">): Promise<Metadata> {
  if (!demoMode) return { title: "داوری اثر" };
  const submission = await getSubmission((await params).id);
  return { title: submission?.title ?? "آثار هنری" };
}

export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/art/[id]">) {
  if (!demoMode) notFound();
  return <SubmissionDetailPage kind="art" id={(await params).id} searchParams={searchParams} />;
}
