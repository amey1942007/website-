import { readFileSync } from "node:fs";
import {
  CLUBS_MAX,
  EXPERIENCE_MAX,
  JOIN_REASON_MAX,
  PROJECT_IDEA_MAX,
  ageOn,
  dobInputLimits,
  parseIsoDate,
  validateRegisterFields,
} from "../src/lib/registerFields.ts";

const today = new Date(2026, 11, 7); // 7 Dec 2026

function valid(overrides = {}) {
  return {
    name: "Test User",
    mobile: "9876543210",
    entryNumber: "QAREG12345",
    hostel: "Kumaon",
    password: "secret1",
    personalGmail: "someone@gmail.com",
    previousExperience: "",
    clubsSocieties: "Robotics Club",
    joinReason: "I want to build robots with the club.",
    hoursPerWeek: 6,
    projectIdea: "",
    dateOfBirth: "2005-06-15",
    ...overrides,
  };
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function expectError(overrides, fragment) {
  const result = validateRegisterFields(valid(overrides), today);
  assert(!result.ok, `expected an error for ${JSON.stringify(overrides)}, got ${JSON.stringify(result)}`);
  assert(result.error.toLowerCase().includes(fragment.toLowerCase()), `error "${result.error}" should mention "${fragment}"`);
}

function expectOk(overrides = {}) {
  const result = validateRegisterFields(valid(overrides), today);
  assert(result.ok, `expected ok for ${JSON.stringify(overrides)}, got ${JSON.stringify(result)}`);
  return result.value;
}

const ok = expectOk();
assert(ok.personalGmail === "someone@gmail.com", "gmail should be stored lowercased");
assert(ok.previousExperience === null, "empty experience should be null");
assert(ok.projectIdea === null, "empty project idea should be null");
assert(ok.hoursPerWeek === 6, "hours should stay an integer");
assert(ok.dateOfBirth === "2005-06-15", "dob should stay ISO");

const mixed = expectOk({ personalGmail: "Someone.Name+tag@Gmail.com", hoursPerWeek: "8" });
assert(mixed.personalGmail === "someone.name+tag@gmail.com", "gmail case and plus-tag should be kept, lowercased");
assert(mixed.hoursPerWeek === 8, "hours as a numeric string should parse");

expectOk({ previousExperience: "Built a line follower last summer.", projectIdea: "A campus delivery bot." });
expectOk({ dateOfBirth: "2013-12-07" }); // exactly 13
expectOk({ dateOfBirth: "1990-12-08" }); // still 35
expectOk({ hoursPerWeek: 1 });
expectOk({ hoursPerWeek: 40 });

expectError({ personalGmail: "" }, "Gmail");
expectError({ personalGmail: "user@yahoo.com" }, "@gmail.com");
expectError({ personalGmail: "user@googlemail.com" }, "@gmail.com");
expectError({ personalGmail: "not-an-email" }, "@gmail.com");
expectError({ clubsSocieties: "" }, "clubs or societies");
expectError({ clubsSocieties: "x".repeat(CLUBS_MAX + 1) }, "500");
expectError({ joinReason: "" }, "why you want to join");
expectError({ joinReason: "x".repeat(JOIN_REASON_MAX + 1) }, "1000");
expectError({ previousExperience: "x".repeat(EXPERIENCE_MAX + 1) }, "2000");
expectError({ projectIdea: "x".repeat(PROJECT_IDEA_MAX + 1) }, "1000");
expectError({ hoursPerWeek: "" }, "hours");
expectError({ hoursPerWeek: 0 }, "hours");
expectError({ hoursPerWeek: 41 }, "hours");
expectError({ hoursPerWeek: 2.5 }, "hours");
expectError({ dateOfBirth: "" }, "date of birth");
expectError({ dateOfBirth: "2020-02-30" }, "real date");
expectError({ dateOfBirth: "2013-12-08" }, "13 and 35"); // 12
expectError({ dateOfBirth: "1990-12-07" }, "13 and 35"); // 36
expectError({ dateOfBirth: "2030-01-01" }, "13 and 35");

assert(parseIsoDate("2020-02-30") === null, "Feb 30 is not a real date");
assert(parseIsoDate("2005-06-15") instanceof Date, "a real ISO date should parse");
assert(ageOn(parseIsoDate("2005-06-15"), today) === 21, "age 21");
assert(ageOn(parseIsoDate("2013-12-07"), today) === 13, "age 13 on birthday");
assert(ageOn(parseIsoDate("1990-12-08"), today) === 35, "age 35 the day before 36");

const limits = dobInputLimits(today);
assert(limits.max === "2013-12-07", `latest dob should be 2013-12-07, got ${limits.max}`);
assert(limits.min === "1990-12-08", `earliest dob should be 1990-12-08, got ${limits.min}`);

const form = readFileSync(new URL("../src/components/auth/AuthScreen.tsx", import.meta.url), "utf8");
for (const name of [
  "personalGmail",
  "dateOfBirth",
  "previousExperience",
  "clubsSocieties",
  "joinReason",
  "projectIdea",
  "hoursPerWeek",
]) {
  assert(form.includes(`name="${name}"`), `register form missing name=${name}`);
}
assert(form.includes('type="email"'), "gmail should use type=email");
assert(form.includes('type="date"'), "date of birth should use type=date");
assert(form.includes('type="number"'), "hours should use type=number");
assert(form.includes("validateRegisterFields"), "form should validate on the client");

const admin = readFileSync(new URL("../src/components/admin/AdminDashboard.tsx", import.meta.url), "utf8");
for (const token of ["personalGmail", "dateOfBirth", "previousExperience", "clubsSocieties", "joinReason", "projectIdea", "hoursPerWeek"]) {
  assert(admin.includes(token), `admin view/CSV missing ${token}`);
}

const api = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
assert(api.includes("p_personal_gmail"), "RPC payload missing p_personal_gmail");
assert(api.includes("p_date_of_birth"), "RPC payload missing p_date_of_birth");
assert(api.includes("p_project_idea"), "RPC payload missing p_project_idea");

const migration = readFileSync(
  new URL("../supabase/migrations/20261207153000_recruit_register_extra_fields.sql", import.meta.url),
  "utf8",
);
assert(migration.includes("add column if not exists personal_gmail"), "migration must be additive");
assert(migration.includes("drop function if exists public.recruit_register(text, text, text, text, text)"), "old register RPC must be dropped");
assert(migration.includes("p_date_of_birth date"), "new register RPC must take a date of birth");
assert(migration.includes("recruit_user_json"), "user JSON must include the new fields");
assert(migration.includes("recruit_admin_overview"), "admin overview must be updated");

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
assert(css.includes("overflow-y: auto"), "register page must be able to scroll vertically");
assert(css.includes('.pixel-gate .field textarea'), "gate textareas must have a minimum height");

console.log("register fields ok");
