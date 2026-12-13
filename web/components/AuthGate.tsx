"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import LoginForm from "@/components/LoginForm";

type Session = { email: string; expire: () => void };
const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession must be used inside <AuthGate>");
  return s;
}

export default function AuthGate({ children }: { children: ReactNode }) {
  // undefined = still checking, null = logged out, string = logged-in email
  const [user, setUser] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.loggedIn ? d.email : null))
      .catch(() => setUser(null));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  if (user === undefined) return <main className="p-4 text-sm text-gray-500">Loading...</main>;
  if (user === null) return <LoginForm onLoggedIn={(email) => setUser(email)} />;

  return (
    <SessionContext.Provider value={{ email: user, expire: () => setUser(null) }}>
      <div className="mx-auto max-w-3xl p-4">
        <header className="mb-6 flex items-center justify-between border-b border-gray-200 pb-3">
          <nav className="flex gap-4 text-sm font-medium">
            <Link href="/" className="text-blue-600 hover:underline">Copilot</Link>
            <Link href="/search" className="text-blue-600 hover:underline">Search flights</Link>
            <Link href="/trips" className="text-blue-600 hover:underline">My trips</Link>
          </nav>
          <div className="text-sm text-gray-500">
            {user}{" "}
            <button onClick={logout} className="ml-2 text-blue-600 underline">Log out</button>
          </div>
        </header>
        {children}
      </div>
    </SessionContext.Provider>
  );
}