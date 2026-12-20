"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import LoginForm from "@/components/LoginForm";
import { LogOutIcon, LogoMark } from "@/components/icons";
import { btn, PageLoading } from "@/components/ui";

type Session = { email: string; expire: () => void };
const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession must be used inside <AuthGate>");
  return s;
}

const NAV = [
  { href: "/", label: "Copilot", match: (p: string) => p === "/" },
  { href: "/search", label: "Search flights", match: (p: string) => p.startsWith("/search") || p.startsWith("/book/") },
  { href: "/trips", label: "My trips", match: (p: string) => p.startsWith("/trips") || p.startsWith("/booking") },
];

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <>
      {NAV.map((item) => {
        const active = pathname !== null && item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
              active
                ? "bg-accent-soft text-accent-text"
                : "text-muted hover:bg-surface-2 hover:text-fg"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

// usePathname() is runtime data, so with Cache Components it has to sit inside <Suspense>.
// The fallback shows the same links without the "current page" highlight.
function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

/**
 * Wraps every page: checks the login, shows the login screen when needed,
 * and provides the header. `layout="chat"` gives the page a fixed height so
 * the conversation scrolls inside it and the composer stays visible.
 */
export default function AuthGate({
  children,
  layout = "page",
}: {
  children: ReactNode;
  layout?: "page" | "chat";
}) {
  // undefined = still checking, null = logged out, string = logged-in email
  const [user, setUser] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.loggedIn ? d.email : null))
      .catch(() => setUser(null));
  }, []);

  const expire = useCallback(() => setUser(null), []);
  const session = useMemo(() => (user ? { email: user, expire } : null), [user, expire]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);   // unmounting the page also clears any on-screen conversation
  }

  if (user === undefined) return <PageLoading label="Loading..." />;
  if (user === null || !session) return <LoginForm onLoggedIn={(email) => setUser(email)} />;

  const initial = user.charAt(0).toUpperCase();

  return (
    <SessionContext.Provider value={session}>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center px-4 sm:px-6">
            <Link href="/" className="flex h-14 items-center gap-2.5" aria-label="Airline Copilot home">
              <LogoMark className="h-8 w-8" />
              <span className="text-[15px] font-semibold tracking-tight">Airline Copilot</span>
            </Link>

            <nav
              aria-label="Main"
              className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto pb-2 sm:order-none sm:mx-0 sm:ml-8 sm:w-auto sm:pb-0"
            >
              <Suspense fallback={<NavLinks pathname={null} />}>
                <ActiveNavLinks />
              </Suspense>
            </nav>

            <div className="ml-auto flex h-14 items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-text"
                aria-hidden="true"
              >
                {initial}
              </span>
              <span className="hidden max-w-[12rem] truncate text-sm text-muted md:block">{user}</span>
              <button onClick={logout} className={btn("ghost", "sm")} aria-label="Log out">
                <LogOutIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          </div>
        </header>

        {layout === "chat" ? (
          <main className="mx-auto flex h-[calc(100dvh-var(--header-h))] w-full max-w-3xl flex-col px-4 sm:px-6">
            {children}
          </main>
        ) : (
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
            <div className="animate-rise">{children}</div>
          </main>
        )}
      </div>
    </SessionContext.Provider>
  );
}