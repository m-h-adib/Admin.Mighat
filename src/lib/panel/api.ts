import { type CategoryId, type Localized, type Rank } from "@/types/domain";
import { type Locale } from "@/i18n/config";
import { db, newId, nowIso } from "@/lib/admin/store";
import {
  type AdminEdition,
  type AdminNews,
  type ID,
  type Participant,
  type Submission,
  type SubmissionFile,
  type SubmissionKind,
  type TimerRow,
  type WinnerEntry,
} from "@/lib/admin/types";
import { listTimers } from "@/lib/admin/api/timers";
import { formFor, scoreFields, weightShares } from "@/lib/admin/scoring";
import type { SubmissionInput, SubmissionRules } from "@/lib/panel/submission";

export function localized(value: Localized, locale: Locale): string {
  return value[locale] || value.fa;
}

const scienceRules = { formats: ["pdf", "docx"], maxSizeMb: 10, maxPerParticipant: 2 };

export type WorkStatus = "pending" | "judging" | "awaiting" | "judged" | "selected" | "rejected";

export const workSteps = ["sent", "review", "judging", "result"] as const;
export type StepKey = (typeof workSteps)[number];
export type StepState = "done" | "current" | "upcoming" | "failed";

export interface WorkStep {
  key: StepKey;
  state: StepState;
  date?: string;
}

export interface WorkResult {
  score: number;
  rank?: Rank;
  selected: boolean;
  criteria: { id: ID; title: string; weight: number; score: number }[];
}

export interface PanelEdition {
  id: ID;
  number: number;
  title: Localized;
  closingDate?: string;
  announced: boolean;
  current: boolean;
}

export interface MyWork {
  id: ID;
  code: string;
  kind: SubmissionKind;
  category: string;
  topic?: Localized;
  title: string;
  summary: string;
  file: SubmissionFile;
  submittedAt: string;
  edition: PanelEdition;
  status: WorkStatus;
  rejectReason?: string;
  steps: WorkStep[];
  result?: WorkResult;
}

function toEdition(edition: AdminEdition, now: number): PanelEdition {
  return {
    id: edition.id,
    number: edition.number,
    title: edition.title,
    closingDate: edition.closingDate,
    announced: Boolean(edition.closingDate && new Date(edition.closingDate).getTime() <= now),
    current: edition.id === db.festival.currentEditionId,
  };
}

function statusOf(submission: Submission, announced: boolean): WorkStatus {
  if (submission.status === "judged" || submission.status === "selected")
    return announced ? submission.status : "awaiting";
  return submission.status;
}

const earliest = (dates: (string | undefined)[]) =>
  dates.filter((date): date is string => Boolean(date)).sort()[0];
const latest = (dates: (string | undefined)[]) =>
  dates
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);

function stepsOf(submission: Submission, edition: PanelEdition): WorkStep[] {
  const { assignments, status } = submission;
  const assignedAt = earliest(assignments.map((item) => item.assignedAt));
  const judgedAt =
    assignments.length > 0 && assignments.every((item) => item.scoredAt)
      ? latest(assignments.map((item) => item.scoredAt))
      : undefined;
  const finished = status === "judged" || status === "selected";
  const reached = {
    pending: 1,
    judging: 2,
    judged: 3,
    selected: 3,
    rejected: assignedAt ? 2 : 1,
  }[status];
  const current = finished && edition.announced ? workSteps.length : reached;
  const dates = [
    submission.submittedAt,
    assignedAt,
    judgedAt,
    edition.announced ? edition.closingDate : undefined,
  ];
  return workSteps.map((key, index) => ({
    key,
    state:
      index < current
        ? "done"
        : index > current
          ? "upcoming"
          : status === "rejected"
            ? "failed"
            : "current",
    date: index < current ? dates[index] : undefined,
  }));
}

function resultOf(submission: Submission): WorkResult | undefined {
  if (submission.score === undefined) return undefined;
  const sheets = submission.assignments.filter((item) => item.scores);
  const used = sheets[0]?.formId;
  const form =
    (used && db.judgingForms.find((item) => item.id === used)) ||
    formFor(db.judgingForms, submission.kind, submission.category);
  const shares = weightShares(form?.fields ?? []);
  return {
    score: submission.score,
    rank: submission.rank,
    selected: submission.status === "selected",
    criteria: scoreFields(form?.fields ?? []).map((field) => {
      const values = sheets.map((item) => ((item.scores?.[field.id] ?? 0) / field.max) * 10);
      const average = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
      return {
        id: field.id,
        title: field.title,
        weight: shares[field.id] ?? 0,
        score: Math.round(average * 10) / 10,
      };
    }),
  };
}

function toWork(submission: Submission, editions: Map<ID, PanelEdition>): MyWork | undefined {
  const edition = editions.get(submission.editionId);
  if (!edition) return undefined;
  const status = statusOf(submission, edition.announced);
  return {
    id: submission.id,
    code: submission.code,
    kind: submission.kind,
    category: submission.category,
    topic:
      submission.kind === "science"
        ? db.festival.topics.find((topic) => topic.id === submission.category)?.title
        : undefined,
    title: submission.title,
    summary: submission.summary,
    file: submission.file,
    submittedAt: submission.submittedAt,
    edition,
    status,
    rejectReason: status === "rejected" ? submission.rejectReason : undefined,
    steps: stepsOf(submission, edition),
    result: status === "judged" || status === "selected" ? resultOf(submission) : undefined,
  };
}

function editionMap() {
  const now = Date.now();
  return new Map(db.festival.editions.map((edition) => [edition.id, toEdition(edition, now)]));
}

export async function listMyWorks(participantId: ID): Promise<MyWork[]> {
  const editions = editionMap();
  return db.submissions
    .filter((item) => item.participantId === participantId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    .flatMap((item) => toWork(item, editions) ?? []);
}

export async function getMyWork(participantId: ID, id: ID): Promise<MyWork | undefined> {
  const submission = db.submissions.find(
    (item) => item.id === id && item.participantId === participantId,
  );
  return submission && toWork(submission, editionMap());
}

interface PanelCategory extends SubmissionRules {
  id: CategoryId;
  maxDurationMin?: number;
}

export interface PanelIntake {
  open: boolean;
  closedMessage: Localized;
  deadline?: string;
}

export interface PanelFestival {
  edition: PanelEdition & { worksDeadline?: string; papersDeadline?: string };
  intake: Record<SubmissionKind, PanelIntake>;
  categories: PanelCategory[];
  topics: { id: ID; title: Localized }[];
  science: SubmissionRules;
  timers: TimerRow[];
}

export async function getPanelFestival(participantId: ID): Promise<PanelFestival> {
  const { festival } = db;
  const edition = festival.editions.find((item) => item.id === festival.currentEditionId)!;
  const mine = db.submissions.filter(
    (item) =>
      item.participantId === participantId &&
      item.editionId === edition.id &&
      item.status !== "rejected",
  );
  const used = (kind: SubmissionKind, category?: string) =>
    mine.filter((item) => item.kind === kind && (!category || item.category === category)).length;
  const timers = await listTimers();

  return {
    edition: {
      ...toEdition(edition, Date.now()),
      worksDeadline: edition.worksDeadline,
      papersDeadline: edition.papersDeadline,
    },
    intake: {
      art: { ...festival.intake.art, deadline: edition.worksDeadline },
      science: { ...festival.intake.science, deadline: edition.papersDeadline },
    },
    categories: festival.categories
      .filter((category) => category.enabled)
      .map((category) => ({
        id: category.id,
        formats: category.formats,
        maxSizeMb: category.maxSizeMb,
        maxDurationMin: category.maxDurationMin,
        maxPerParticipant: category.maxPerParticipant,
        used: used("art", category.id),
      })),
    topics: festival.topics
      .filter((topic) => topic.enabled)
      .map((topic) => ({ id: topic.id, title: topic.title })),
    science: { ...scienceRules, used: used("science") },
    timers: timers.filter((timer) => timer.state === "running" && timer.editionId === edition.id),
  };
}

export async function listAnnouncedEditions(): Promise<PanelEdition[]> {
  return [...editionMap().values()]
    .filter((edition) => edition.announced)
    .sort((a, b) => b.number - a.number);
}

export async function listWinners(editionId: ID): Promise<WinnerEntry[]> {
  return db.winners
    .filter((winner) => winner.editionId === editionId)
    .sort(
      (a, b) =>
        a.kind.localeCompare(b.kind) || a.category.localeCompare(b.category) || a.rank - b.rank,
    );
}

export async function listNews(limit: number): Promise<AdminNews[]> {
  const now = nowIso();
  return db.news
    .filter((item) => item.published && item.publishAt <= now)
    .sort((a, b) => b.publishAt.localeCompare(a.publishAt))
    .slice(0, limit);
}

const fileTypes: Record<string, SubmissionFile["type"]> = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  tif: "image",
  mp4: "video",
  mov: "video",
  mp3: "audio",
  m4a: "audio",
};

export async function createSubmission(participantId: ID, input: SubmissionInput): Promise<ID> {
  const editionId = db.festival.currentEditionId;
  const edition = db.festival.editions.find((item) => item.id === editionId)!;
  const prefix = `${input.kind === "art" ? "A" : "S"}${edition.number}-`;
  const next =
    Math.max(
      0,
      ...db.submissions
        .filter((item) => item.code.startsWith(prefix))
        .map((item) => Number(item.code.slice(prefix.length))),
    ) + 1;
  const extension = input.file.name.split(".").pop()?.toLowerCase() ?? "";
  const submission: Submission = {
    id: newId(),
    code: `${prefix}${String(next).padStart(input.kind === "art" ? 5 : 4, "0")}`,
    kind: input.kind,
    editionId,
    category: input.category,
    title: input.title,
    summary: input.summary,
    file: { ...input.file, type: fileTypes[extension] ?? "document" },
    participantId,
    submittedAt: nowIso(),
    status: "pending",
    assignments: [],
  };
  db.submissions.push(submission);
  return submission.id;
}

export async function updateContact(participantId: ID, input: Pick<Participant, "phone">) {
  const participant = db.participants.find((item) => item.id === participantId);
  if (participant) Object.assign(participant, input);
}
