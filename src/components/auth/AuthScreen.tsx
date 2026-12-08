"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { dobInputLimits, validateRegisterFields } from "@/lib/registerFields";

const hostels = [
  "Aravali",
  "Dronagiri",
  "Girnar",
  "Himadri",
  "Jwalamukhi",
  "Kailash",
  "Karakoram",
  "Kumaon",
  "Nilgiri",
  "Satpura",
  "Shivalik",
  "Udaigiri",
  "Vindhyachal",
  "Zanskar",
];

export function AuthScreen() {
  const router = useRouter();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const heading = useRef<HTMLHeadingElement>(null);
  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current !== mode) heading.current?.focus();
    previousMode.current = mode;
  }, [mode]);
  const [name, setName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [mobile, setMobile] = useState("");
  const [personalGmail, setPersonalGmail] = useState("");
  const [entryNumber, setEntryNumber] = useState("");
  const [hostel, setHostel] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [previousExperience, setPreviousExperience] = useState("");
  const [clubsSocieties, setClubsSocieties] = useState("");
  const [joinReason, setJoinReason] = useState("");
  const [projectIdea, setProjectIdea] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dobLimits, setDobLimits] = useState({ min: "", max: "" });

  useEffect(() => {
    const limits = dobInputLimits(new Date());
    queueMicrotask(() => setDobLimits(limits));
    if (window.sessionStorage.getItem("recruit.session.ended") !== "1") return;
    window.sessionStorage.removeItem("recruit.session.ended");
    queueMicrotask(() => setError("That session ended. Sign in again."));
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const entry = entryNumber.trim();
      if (mode === "login") {
        const user = await login(entry, password);
        router.push(user.isAdmin ? "/admin" : "/home");
        return;
      }
      if (password !== confirm) {
        setError("Those passwords do not match.");
        setBusy(false);
        return;
      }
      const checked = validateRegisterFields({
        name,
        mobile,
        entryNumber: entry,
        hostel,
        password,
        personalGmail,
        previousExperience,
        clubsSocieties,
        joinReason,
        hoursPerWeek,
        projectIdea,
        dateOfBirth,
      });
      if (!checked.ok) {
        setError(checked.error);
        setBusy(false);
        return;
      }
      const user = await register(checked.value);
      router.push(user.isAdmin ? "/admin" : "/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not continue");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pixel-gate" data-mode={mode}>
      <section className="gate-card" data-accent="coding">
        <h1 ref={heading} tabIndex={-1}>{mode === "login" ? "Login" : "Register"}</h1>
        <form className={mode === "register" ? "stack is-register" : "stack"} onSubmit={onSubmit}>
          {mode === "register" && (
            <>
              <label className="field">
                <span>Name</span>
                <input name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
              </label>
              <label className="field">
                <span>Date of birth</span>
                <input
                  name="dateOfBirth"
                  type="date"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  min={dobLimits.min}
                  max={dobLimits.max}
                  autoComplete="bday"
                  required
                />
              </label>
              <label className="field">
                <span>Mobile number</span>
                <input name="mobile" value={mobile} onChange={(event) => setMobile(event.target.value)} autoComplete="tel" inputMode="tel" required />
              </label>
              <label className="field">
                <span>Personal Gmail</span>
                <input
                  name="personalGmail"
                  type="email"
                  value={personalGmail}
                  onChange={(event) => setPersonalGmail(event.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  required
                />
              </label>
              <label className="field">
                <span>Hostel</span>
                <select name="hostel" value={hostel} onChange={(event) => setHostel(event.target.value)} required>
                  <option value="" disabled>Choose your hostel</option>
                  {hostels.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
            </>
          )}
          <label className="field">
            <span>Entry number</span>
            <input name="entryNumber" value={entryNumber} onChange={(event) => setEntryNumber(event.target.value)} autoComplete="username" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
          </label>
          {mode === "register" ? (
            <>
              <label className="field">
                <span>Confirm password</span>
                <input name="confirmPassword" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" required />
              </label>
              <label className="field">
                <span>Previous experience (optional)</span>
                <textarea
                  name="previousExperience"
                  value={previousExperience}
                  onChange={(event) => setPreviousExperience(event.target.value)}
                  maxLength={2000}
                  rows={3}
                />
              </label>
              <label className="field">
                <span>Clubs or societies you are part of, or aim to join</span>
                <input name="clubsSocieties" value={clubsSocieties} onChange={(event) => setClubsSocieties(event.target.value)} required />
              </label>
              <label className="field">
                <span>Why do you want to join the club</span>
                <textarea
                  name="joinReason"
                  value={joinReason}
                  onChange={(event) => setJoinReason(event.target.value)}
                  maxLength={1000}
                  rows={4}
                  required
                />
              </label>
              <label className="field">
                <span>Any project idea? (optional)</span>
                <textarea
                  name="projectIdea"
                  value={projectIdea}
                  onChange={(event) => setProjectIdea(event.target.value)}
                  maxLength={1000}
                  rows={3}
                />
              </label>
              <label className="field">
                <span>Hours per week you can give the club</span>
                <input
                  name="hoursPerWeek"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={40}
                  step={1}
                  value={hoursPerWeek}
                  onChange={(event) => setHoursPerWeek(event.target.value)}
                  required
                />
              </label>
            </>
          ) : null}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn row" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Login" : "Register"}</button>
          {mode === "login" ? (
            <p className="gate-switch">New here? <button type="button" onClick={() => { setError(null); setMode("register"); }}>Register</button></p>
          ) : (
            <p className="gate-switch">Have an account? <button type="button" onClick={() => { setError(null); setMode("login"); }}>Login</button></p>
          )}
        </form>
      </section>
    </main>
  );
}
