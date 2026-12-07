export const EXPERIENCE_MAX = 2000;
export const CLUBS_MAX = 500;
export const JOIN_REASON_MAX = 1000;
export const PROJECT_IDEA_MAX = 1000;
export const MIN_AGE = 13;
export const MAX_AGE = 35;
export const MIN_HOURS = 1;
export const MAX_HOURS = 40;

export type RegisterFields = {
  name: string;
  mobile: string;
  entryNumber: string;
  hostel: string;
  password: string;
  personalGmail: string;
  previousExperience?: string | null;
  clubsSocieties: string;
  joinReason: string;
  hoursPerWeek: number | string | null;
  projectIdea?: string | null;
  dateOfBirth: string;
};

export type NormalizedRegisterFields = {
  name: string;
  mobile: string;
  entryNumber: string;
  hostel: string;
  password: string;
  personalGmail: string;
  previousExperience: string | null;
  clubsSocieties: string;
  joinReason: string;
  hoursPerWeek: number;
  projectIdea: string | null;
  dateOfBirth: string;
};

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** True if YYYY-MM-DD is a real calendar date. */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function ageOn(birth: Date, today: Date): number {
  const now = startOfDay(today);
  const dob = startOfDay(birth);
  let age = now.getFullYear() - dob.getFullYear();
  const monthDelta = now.getMonth() - dob.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function dobInputLimits(today: Date): { min: string; max: string } {
  const latest = startOfDay(today);
  latest.setFullYear(latest.getFullYear() - MIN_AGE);
  const earliest = startOfDay(today);
  earliest.setFullYear(earliest.getFullYear() - (MAX_AGE + 1));
  earliest.setDate(earliest.getDate() + 1);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { min: iso(earliest), max: iso(latest) };
}

function optionalText(value: string | null | undefined, max: number, label: string): string | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  if (text.length > max) {
    throw new Error(`${label} must be at most ${max} characters`);
  }
  return text;
}

export function validateRegisterFields(
  input: RegisterFields,
  today = new Date(),
): { ok: true; value: NormalizedRegisterFields } | { ok: false; error: string } {
  try {
    const name = input.name.trim();
    if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your full name" };

    const mobile = input.mobile.trim();
    if (mobile.replace(/\D/g, "").length < 8 || mobile.length > 20) {
      return { ok: false, error: "Enter a valid mobile number" };
    }

    const entryNumber = input.entryNumber.trim();
    if (!/^[A-Za-z0-9-]{2,32}$/.test(entryNumber)) {
      return { ok: false, error: "Entry number should be 2-32 letters or digits" };
    }
    if (entryNumber.toLowerCase() === "admin") {
      return { ok: false, error: "That entry number is reserved" };
    }

    const hostel = input.hostel.trim();
    if (hostel.length < 2 || hostel.length > 80) return { ok: false, error: "Enter your hostel" };

    if (!input.password || input.password.length < 6 || input.password.length > 200) {
      return { ok: false, error: "Password must be at least 6 characters" };
    }

    const personalGmail = input.personalGmail.trim().toLowerCase();
    if (!personalGmail) return { ok: false, error: "Enter a personal Gmail address" };
    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(personalGmail)) {
      return { ok: false, error: "Use a Gmail address ending in @gmail.com" };
    }

    let previousExperience: string | null;
    let projectIdea: string | null;
    try {
      previousExperience = optionalText(input.previousExperience, EXPERIENCE_MAX, "Previous experience");
      projectIdea = optionalText(input.projectIdea, PROJECT_IDEA_MAX, "Project idea");
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Check the form" };
    }

    const clubsSocieties = input.clubsSocieties.trim();
    if (!clubsSocieties) {
      return { ok: false, error: "Say which clubs or societies you are part of, or aim to join" };
    }
    if (clubsSocieties.length > CLUBS_MAX) {
      return { ok: false, error: `Clubs or societies must be at most ${CLUBS_MAX} characters` };
    }

    const joinReason = input.joinReason.trim();
    if (!joinReason) return { ok: false, error: "Say why you want to join the club" };
    if (joinReason.length > JOIN_REASON_MAX) {
      return { ok: false, error: `Keep that under ${JOIN_REASON_MAX} characters` };
    }

    const hoursRaw = typeof input.hoursPerWeek === "string" ? input.hoursPerWeek.trim() : input.hoursPerWeek;
    const hoursPerWeek = typeof hoursRaw === "number" ? hoursRaw : hoursRaw ? Number(hoursRaw) : NaN;
    if (!Number.isInteger(hoursPerWeek) || hoursPerWeek < MIN_HOURS || hoursPerWeek > MAX_HOURS) {
      return { ok: false, error: "Enter whole hours between 1 and 40" };
    }

    const dateOfBirth = input.dateOfBirth.trim();
    if (!dateOfBirth) return { ok: false, error: "Enter your date of birth" };
    const dob = parseIsoDate(dateOfBirth);
    if (!dob) return { ok: false, error: "Enter a real date of birth" };
    const age = ageOn(dob, today);
    if (age < MIN_AGE || age > MAX_AGE) {
      return { ok: false, error: "You must be between 13 and 35" };
    }

    return {
      ok: true,
      value: {
        name,
        mobile,
        entryNumber,
        hostel,
        password: input.password,
        personalGmail,
        previousExperience,
        clubsSocieties,
        joinReason,
        hoursPerWeek,
        projectIdea,
        dateOfBirth,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Check the form" };
  }
}
