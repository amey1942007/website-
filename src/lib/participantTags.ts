import { compileParticipant, type ManualGradeLike, type ScoreProgress } from "./scoring";

export const TRAINEE_TAG = "trainee";
export const INTERVIEW_SHORTLIST_TAG = "interview_shortlist";

export const TRAINEE_TAG_LABEL = "Trainee";
export const INTERVIEW_SHORTLIST_LABEL = "Interview shortlist";

/** Previously selected Robotics Club trainees. Matched to participant accounts; never used to create accounts. */
export const TRAINEE_NAMES = [
  "Kyna Rathaur",
  "Akshit Kumar Singh",
  "Vatsala Jindal",
  "Asmi Gupta",
  "Darsh Agrawal",
  "Lakshya Shukla",
  "Nishant Prajapati",
  "Shreyas Mishra",
  "Yash Kapoor",
  "Gauransh Singhal",
  "Nakul Garg",
  "Atishay Jain",
  "Anirudha Gupta",
  "Kovid Singhal",
  "Ayaan Verma",
] as const;

export type ParticipantRef = {
  id: string;
  name: string;
  entryNumber?: string | null;
  isAdmin?: boolean;
};

export type TraineeMatch = {
  requestedName: string;
  status: "matched" | "unmatched" | "ambiguous";
  userId?: string;
  accountName?: string;
  entryNumber?: string;
  candidateIds?: string[];
};

export function normalizePersonName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizeEntry(entry: string | null | undefined): string {
  return (entry ?? "").trim().toLowerCase();
}

/**
 * Match a trainee to a registered participant by name.
 * If more than one account shares the name, the entry number decides when one is supplied.
 * A missing account is reported; this never creates a participant.
 */
export function matchTrainee(
  requestedName: string,
  users: ParticipantRef[],
  entryNumber?: string | null,
): TraineeMatch {
  const wanted = normalizePersonName(requestedName);
  const participants = users.filter((user) => !user.isAdmin);
  let hits = participants.filter((user) => normalizePersonName(user.name) === wanted);
  const entry = normalizeEntry(entryNumber);
  if (hits.length > 1 && entry) {
    const byEntry = hits.filter((user) => normalizeEntry(user.entryNumber) === entry);
    if (byEntry.length) hits = byEntry;
  }
  if (hits.length === 1) {
    return {
      requestedName,
      status: "matched",
      userId: hits[0].id,
      accountName: hits[0].name,
      entryNumber: hits[0].entryNumber ?? undefined,
    };
  }
  if (hits.length > 1) {
    return { requestedName, status: "ambiguous", candidateIds: hits.map((user) => user.id) };
  }
  return { requestedName, status: "unmatched" };
}

export function matchTrainees(users: ParticipantRef[], names: readonly string[] = TRAINEE_NAMES): TraineeMatch[] {
  return names.map((name) => matchTrainee(name, users));
}

export type RankedParticipant<T extends ParticipantRef & { progress: ScoreProgress[] }> = {
  user: T;
  total: number;
  ungraded: number;
  perPs: Record<string, number>;
};

/** Highest compiled total first, then name. Same marks Compile Results uses. */
export function rankByCompiledResult<T extends ParticipantRef & { progress: ScoreProgress[] }>(
  users: T[],
  gradeFor: (userId: string, slug: string) => ManualGradeLike,
): RankedParticipant<T>[] {
  const rows = users
    .filter((user) => !user.isAdmin)
    .map((user) => ({ user, ...compileParticipant(user.progress, (slug) => gradeFor(user.id, slug)) }));
  rows.sort((a, b) => b.total - a.total || a.user.name.localeCompare(b.user.name));
  return rows;
}

/** Top N by compiled result. N is clamped to the participant count. */
export function topCompiledIds<T extends ParticipantRef & { progress: ScoreProgress[] }>(
  users: T[],
  gradeFor: (userId: string, slug: string) => ManualGradeLike,
  count: number,
): string[] {
  const n = Math.max(0, Math.trunc(count));
  return rankByCompiledResult(users, gradeFor).slice(0, n).map((row) => row.user.id);
}
