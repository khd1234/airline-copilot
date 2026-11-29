import { cookies } from "next/headers";

const COOKIE_NAME = "copilot_token";

// A JWT's payload is just base64 JSON. We only read it to show the email in the UI.
export function decodePayload(token: string): { email?: string; exp?: number } | null {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export async function setSession(token: string, maxAgeSeconds: number) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,                                   // JavaScript can't read it
    sameSite: "lax",                                  // not sent on cross-site requests
    secure: process.env.NODE_ENV === "production",    // HTTPS only when deployed
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function getToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value;
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}