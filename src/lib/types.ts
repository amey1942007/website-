export type SessionUser = {
  id: string;
  name: string;
  mobile: string;
  entryNumber: string;
  hostel: string;
  personalGmail?: string | null;
  previousExperience?: string | null;
  clubsSocieties?: string | null;
  joinReason?: string | null;
  hoursPerWeek?: number | null;
  projectIdea?: string | null;
  dateOfBirth?: string | null;
  isAdmin: boolean;
  createdAt?: string;
};

export type Session = {
  token: string;
  user: SessionUser;
};

export type StoredFile = {
  path: string;
  name: string;
  size: number;
  mime: string;
};

export type ProgressRow = {
  psSlug: string;
  status: "in_progress" | "submitted" | "completed";
  attempts: number;
  bestScore: number | null;
  testsPassed: number | null;
  testsTotal: number | null;
  currentLevel: number;
  code: string | null;
  textAnswer: string | null;
  links: string[];
  files: StoredFile[];
  payload: Record<string, unknown>;
  updatedAt: string;
  submittedAt: string | null;
};

export type SaveProgressInput = {
  psSlug: string;
  status: ProgressRow["status"];
  score?: number | null;
  testsPassed?: number | null;
  testsTotal?: number | null;
  level?: number | null;
  code?: string | null;
  text?: string | null;
  links?: string[] | null;
  files?: StoredFile[] | null;
  payload?: Record<string, unknown> | null;
  attempt?: boolean;
};

export type AdminUser = SessionUser & {
  createdAt: string;
  progress: ProgressRow[];
};

export type ManualGrade = {
  userId: string;
  psSlug: string;
  score: number;
  note: string | null;
  gradedBy: string | null;
  gradedAt: string;
  gradedByName?: string | null;
  gradedByEntry?: string | null;
};

export type ParticipantTag = {
  userId: string;
  tag: "trainee" | "interview_shortlist";
  createdAt?: string;
};
