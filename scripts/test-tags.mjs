import assert from "node:assert/strict";

function normalizePersonName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchTrainee(requestedName, users, entryNumber) {
  const wanted = normalizePersonName(requestedName);
  let hits = users.filter((user) => !user.isAdmin && normalizePersonName(user.name) === wanted);
  const entry = (entryNumber ?? "").trim().toLowerCase();
  if (hits.length > 1 && entry) {
    const byEntry = hits.filter((user) => (user.entryNumber ?? "").trim().toLowerCase() === entry);
    if (byEntry.length) hits = byEntry;
  }
  if (hits.length === 1) return { status: "matched", userId: hits[0].id };
  if (hits.length > 1) return { status: "ambiguous" };
  return { status: "unmatched" };
}

const users = [
  { id: "1", name: "Kyna Rathaur", entryNumber: "2026CS11125", isAdmin: false },
  { id: "2", name: "GAURANSH SINGHAL", entryNumber: "2026EE10724", isAdmin: false },
  { id: "6", name: "Same Name", entryNumber: "S1", isAdmin: false },
  { id: "7", name: "Same Name", entryNumber: "S2", isAdmin: false },
];

assert.equal(matchTrainee("Kyna Rathaur", users).userId, "1");
assert.equal(matchTrainee("gauransh singhal", users).userId, "2");
assert.equal(matchTrainee("Lakshya Shukla", users).status, "unmatched");
assert.equal(matchTrainee("Same Name", users).status, "ambiguous");
assert.equal(matchTrainee("Same Name", users, "s2").userId, "7");

const { compileParticipant } = await import("../src/lib/scoring.ts");
const ranked = [
  { id: "alex", name: "Alex Kumar", total: compileParticipant([{ psSlug: "coding-kinematics", bestScore: 50, testsTotal: 100 }], () => null).total },
  { id: "blair", name: "Blair Shah", total: compileParticipant([{ psSlug: "coding-kinematics", bestScore: 90, testsTotal: 100 }], () => null).total },
].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
assert.equal(ranked[0].id, "blair");
assert.equal(ranked[1].id, "alex");

console.log("tag matching and shortlist ranking ok");
