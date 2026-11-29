import { authenticate } from "@/lib/spring";

export async function POST(req: Request) {
  return authenticate("register", await req.json().catch(() => ({})));
}