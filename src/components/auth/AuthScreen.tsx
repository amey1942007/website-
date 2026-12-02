"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { club } from "@/content/problem-statements";
import { useAuth } from "@/lib/auth";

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
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [entryNumber, setEntryNumber] = useState("");
  const [hostel, setHostel] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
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
      const user = mode === "login"
        ? await login(entry, password)
        : await register({ name, mobile, entryNumber: entry, hostel, password });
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
        <h1 className="text-balance">{club.batch} {club.portal}</h1>
        <div className="mode-switch" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => setMode("login")}>Login</button>
          <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => setMode("register")}>Register</button>
        </div>
        <form className="stack" onSubmit={onSubmit}>
          {mode === "register" && (
            <>
              <label className="field"><span>Name</span><input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required /></label>
              <label className="field"><span>Mobile number</span><input value={mobile} onChange={(event) => setMobile(event.target.value)} autoComplete="tel" inputMode="tel" required /></label>
              <label className="field">
                <span>Hostel</span>
                <input value={hostel} onChange={(event) => setHostel(event.target.value)} list="hostels" required />
                <datalist id="hostels">{hostels.map((item) => <option key={item} value={item} />)}</datalist>
              </label>
            </>
          )}
          <label className="field">
            <span>Entry number</span>
            <input value={entryNumber} onChange={(event) => setEntryNumber(event.target.value)} autoComplete="username" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn row" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Login" : "Register"}</button>
        </form>
      </section>
    </main>
  );
}
