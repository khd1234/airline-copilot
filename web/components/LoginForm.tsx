"use client";

import { useState, type FormEvent } from "react";
import { PlaneIcon, SearchIcon, ShieldCheckIcon, SparklesIcon, LogoMark } from "@/components/icons";
import { Alert, Button, Field, inputCls } from "@/components/ui";

const FEATURES = [
  {
    icon: SearchIcon,
    title: "Book flights your way",
    text: "Search, compare and book in a few clicks, or just ask the copilot.",
  },
  {
    icon: SparklesIcon,
    title: "An assistant that proposes",
    text: "The AI can look things up and prepare changes. It never acts alone.",
  },
  {
    icon: ShieldCheckIcon,
    title: "You approve every payment",
    text: "Anything that costs or refunds money waits for your explicit approval.",
  },
];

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

  function fillDemo() {
    setMode("login");
    setEmail("ravi@example.com");
    setPassword("Passw0rd!");
    setError("");
  }

  const isLogin = mode === "login";

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#1e1b4b_0%,#312e81_45%,#4f46e5_100%)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/25">
            <PlaneIcon className="h-5 w-5 rotate-45" />
          </span>
          <span className="text-base font-semibold tracking-tight">Airline Copilot</span>
        </div>

        <div className="max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Book flights.
            <br />
            Let AI do the legwork.
            <br />
            <span className="text-indigo-200">Stay in control.</span>
          </h1>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="mt-0.5 text-sm leading-relaxed text-indigo-100/80">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-indigo-100/60">
          A portfolio project: Spring Boot, FastAPI and Next.js.
        </p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark className="h-9 w-9" />
            <span className="text-base font-semibold tracking-tight">Airline Copilot</span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            {isLogin ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            {isLogin ? "Log in to search, book and manage your trips." : "It takes less than a minute."}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {!isLogin && (
              <Field label="Full name">
                <input
                  className={inputCls}
                  placeholder="Ravi Kumar"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </Field>
            )}
            <Field label="Email">
              <input
                className={inputCls}
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Password" hint={isLogin ? undefined : "At least 8 characters"}>
              <input
                className={inputCls}
                type="password"
                placeholder={isLogin ? "Your password" : "Choose a password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>

            {error && <Alert tone="danger">{error}</Alert>}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {isLogin ? "Log in" : "Create account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted">
            {isLogin ? "New here?" : "Already registered?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(isLogin ? "register" : "login");
                setError("");
              }}
              className="font-medium text-accent-text hover:underline"
            >
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>

          {isLogin && (
            <div className="mt-8 flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong bg-surface-2/60 px-4 py-3">
              <div className="min-w-0 text-xs text-muted">
                <div className="font-medium text-fg">Demo account</div>
                <div className="truncate">ravi@example.com</div>
              </div>
              <Button variant="secondary" size="sm" onClick={fillDemo}>
                Fill in
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}