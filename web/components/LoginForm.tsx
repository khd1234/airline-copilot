"use client";

import { useState, type FormEvent } from "react";

export default function LoginForm({ onLoggedIn }: { onLoggedIn: (email: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login" ? { email, password } : { email, password, full_name: fullName }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail ?? "Something went wrong");
        return;
      }
      setPassword("");
      onLoggedIn(data.email ?? email);
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded border border-gray-600 bg-gray-800 px-3 py-2 text-base text-white placeholder:text-gray-300";

  return (
    <main className="mx-auto mt-24 max-w-sm p-4">
      <h1 className="mb-1 text-xl font-semibold">Airline Copilot</h1>
      <p className="mb-4 text-sm text-gray-500">
        {mode === "login" ? "Log in to continue" : "Create an account"}
      </p>
      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <input className={input} placeholder="Full name" value={fullName}
                 onChange={(e) => setFullName(e.target.value)} required />
        )}
        <input className={input} type="email" placeholder="Email" value={email}
               onChange={(e) => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder="Password (8+ characters)" value={password}
               onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy}
                className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
          {mode === "login" ? "Log in" : "Register"}
        </button>
      </form>
      <button
        onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
        className="mt-3 text-sm text-blue-600 underline"
      >
        {mode === "login" ? "No account? Register" : "Have an account? Log in"}
      </button>
      <p className="mt-6 text-xs text-gray-500">Demo: ravi@example.com / Passw0rd!</p>
    </main>
  );
}
