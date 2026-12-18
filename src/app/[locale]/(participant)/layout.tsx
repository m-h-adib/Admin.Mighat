import { requireRole } from "@/lib/auth/session";
import { requireParticipant } from "@/lib/panel/session";
import { PanelShell } from "@/features/panel/PanelShell";

export default async function ParticipantLayout({ children }: LayoutProps<"/[locale]">) {
  await requireRole("participant");
  const participant = await requireParticipant();
  return <PanelShell participant={participant}>{children}</PanelShell>;
}
