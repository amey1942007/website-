import { rpc, getSupabase } from "@/lib/supabase";
import type { AdminUser, ManualGrade, ParticipantTag, ProgressRow, SaveProgressInput, Session, SessionUser, StoredFile } from "@/lib/types";

const MAX_BYTES = 50 * 1024 * 1024;

export async function registerAccount(input: {
  name: string;
  mobile: string;
  entryNumber: string;
  hostel: string;
  password: string;
  personalGmail: string;
  previousExperience?: string | null;
  clubsSocieties: string;
  joinReason: string;
  hoursPerWeek: number;
  projectIdea?: string | null;
  dateOfBirth: string;
}): Promise<Session> {
  return rpc<Session>("recruit_register", {
    p_name: input.name,
    p_mobile: input.mobile,
    p_entry_number: input.entryNumber,
    p_hostel: input.hostel,
    p_password: input.password,
    p_personal_gmail: input.personalGmail,
    p_previous_experience: input.previousExperience ?? null,
    p_clubs_societies: input.clubsSocieties,
    p_join_reason: input.joinReason,
    p_hours_per_week: input.hoursPerWeek,
    p_project_idea: input.projectIdea ?? null,
    p_date_of_birth: input.dateOfBirth,
  });
}

export async function loginAccount(entryNumber: string, password: string): Promise<Session> {
  return rpc<Session>("recruit_login", {
    p_entry_number: entryNumber,
    p_password: password,
  });
}

export async function logoutAccount(token: string): Promise<void> {
  await rpc("recruit_logout", { p_token: token });
}

export async function fetchMe(token: string): Promise<SessionUser> {
  return rpc<SessionUser>("recruit_me", { p_token: token });
}

export async function fetchMyProgress(token: string): Promise<ProgressRow[]> {
  const rows = await rpc<ProgressRow[]>("recruit_my_progress", { p_token: token });
  return Array.isArray(rows) ? rows : [];
}

export async function saveProgress(token: string, input: SaveProgressInput): Promise<ProgressRow> {
  return rpc<ProgressRow>("recruit_save_progress", {
    p_token: token,
    p_ps_slug: input.psSlug,
    p_status: input.status,
    p_score: input.score ?? null,
    p_tests_passed: input.testsPassed ?? null,
    p_tests_total: input.testsTotal ?? null,
    p_level: input.level ?? null,
    p_code: input.code ?? null,
    p_text: input.text ?? null,
    p_links: input.links ?? null,
    p_files: input.files ?? null,
    p_payload: input.payload ?? null,
    p_attempt: Boolean(input.attempt),
  });
}

export async function fetchAdminOverview(token: string): Promise<AdminUser[]> {
  const data = await rpc<{ users: AdminUser[] }>("recruit_admin_overview", { p_token: token });
  return data?.users ?? [];
}

export class GradesUnavailableError extends Error {
  constructor(message = "Manual grades are not available yet.") {
    super(message);
    this.name = "GradesUnavailableError";
  }
}

export async function fetchAdminGrades(token: string): Promise<ManualGrade[]> {
  try {
    const data = await rpc<{ grades: ManualGrade[] }>("recruit_admin_grades", { p_token: token });
    return data?.grades ?? [];
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load grades";
    if (/could not find the function|schema cache|recruit_admin_grades/i.test(message)) {
      throw new GradesUnavailableError(message);
    }
    throw err;
  }
}

export class TagsUnavailableError extends Error {
  constructor(message = "Participant tags are not available yet.") {
    super(message);
    this.name = "TagsUnavailableError";
  }
}

function tagsMissing(message: string) {
  return /could not find the function|schema cache|recruit_admin_tags|recruit_admin_set_interview_shortlist|recruit_admin_sync_trainees/i.test(message);
}

export async function fetchAdminTags(token: string): Promise<ParticipantTag[]> {
  try {
    const data = await rpc<{ tags: ParticipantTag[] }>("recruit_admin_tags", { p_token: token });
    return data?.tags ?? [];
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load tags";
    if (tagsMissing(message)) throw new TagsUnavailableError(message);
    throw err;
  }
}

export async function syncTraineeTags(token: string): Promise<{ matched: number; unmatched: string[]; ambiguous: string[] }> {
  try {
    return await rpc("recruit_admin_sync_trainees", { p_token: token });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not tag trainees";
    if (tagsMissing(message)) throw new TagsUnavailableError(message);
    throw err;
  }
}

export async function setInterviewShortlist(token: string, userIds: string[]): Promise<ParticipantTag[]> {
  try {
    const data = await rpc<{ tags: ParticipantTag[] }>("recruit_admin_set_interview_shortlist", {
      p_token: token,
      p_user_ids: userIds,
    });
    return data?.tags ?? [];
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save the interview shortlist";
    if (tagsMissing(message)) throw new TagsUnavailableError(message);
    throw err;
  }
}

export async function uploadSubmissionFile(userId: string, psSlug: string, file: File): Promise<StoredFile> {
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is larger than 50 MB`);
  }
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "file";
  const path = `${userId}/${psSlug}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase.storage.from("recruit-submissions").upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return { path, name: file.name, size: file.size, mime: file.type || "application/octet-stream" };
}

export async function downloadSubmissionFile(path: string, name: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.storage.from("recruit-submissions").download(path);
  if (error || !data) throw new Error(error?.message || "Download failed");
  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name || "submission";
  anchor.click();
  // Revoking straight away can cancel the download in Safari and Firefox.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
