import { cache } from "react";
import { redirect } from "@/i18n/redirect";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/admin/store";
import { type Participant } from "@/lib/admin/types";

export const getParticipant = cache(async (): Promise<Participant | null> => {
  const session = await getSession();
  if (session?.role !== "participant") return null;
  return db.participants.find((item) => item.id === session.participantId) ?? null;
});

export async function requireParticipant(): Promise<Participant> {
  const participant = await getParticipant();
  if (!participant) return redirect("/login");
  return participant;
}
