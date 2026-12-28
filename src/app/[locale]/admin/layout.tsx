import { env } from "@/lib/env";
import { QueryProvider } from "@/components/QueryProvider";
import { apiSession, demoMode } from "@/lib/api/session";
import { redirect } from "@/i18n/redirect";
import { requireRole } from "@/lib/auth/session";
import { can } from "@/lib/admin/permissions";
import { requireViewer } from "@/lib/admin/session";
import { getFestival } from "@/lib/admin/api/festival";
import { getJudgeQueue, getPendingCounts } from "@/lib/admin/api/submissions";
import { getAudienceCounts } from "@/lib/admin/api/audience";
import { editionName } from "@/lib/admin/labels";
import { AdminProviders } from "@/features/admin/shell/AdminProviders";
import { AdminShell } from "@/features/admin/shell/AdminShell";

export default async function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  await requireRole("admin");
  if (!demoMode) {
    const user = await apiSession();
    if (!user) return redirect("/login");
    return (
      <QueryProvider key={user.key}>
        <AdminProviders>
          <AdminShell
            viewer={{
              id: user.key,
              name: user.name,
              title: "مدیر سامانه",
              permissions: [
                "dashboard.view",
                "art.view",
                "participants.view",
                "festival.view",
                "site.view",
              ],
              scope: { topics: [], categories: [] },
            }}
            siteUrl={`${env.siteUrl}/fa`}
            badges={{ art: 0, science: 0, comments: 0, messages: 0 }}
          >
            {children}
          </AdminShell>
        </AdminProviders>
      </QueryProvider>
    );
  }
  const viewer = await requireViewer();
  const festival = await getFestival();
  const editionId = festival.currentEditionId;
  const [pending, queue, audience] = await Promise.all([
    getPendingCounts(editionId),
    getJudgeQueue(viewer.id, editionId),
    getAudienceCounts(),
  ]);
  const edition = festival.editions.find((item) => item.id === editionId);
  const badge = (kind: "art" | "science") =>
    can(viewer, `${kind}.review`) ? pending[kind] : can(viewer, `${kind}.judge`) ? queue[kind] : 0;

  return (
    <AdminProviders>
      <AdminShell
        viewer={viewer}
        siteUrl={`${env.siteUrl}/fa`}
        edition={{
          name: edition ? editionName(edition.number) : "",
          open: festival.intake.art.open || festival.intake.science.open,
        }}
        badges={{
          art: badge("art"),
          science: badge("science"),
          comments: can(viewer, "comments.moderate") ? audience.comments : 0,
          messages: can(viewer, "inbox.view") ? audience.messages : 0,
        }}
      >
        {children}
      </AdminShell>
    </AdminProviders>
  );
}
