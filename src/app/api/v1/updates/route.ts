import { ok } from "@/lib/api";
import { updatesFeed } from "@/lib/updates";

export async function GET() {
  return ok({ updates: (await updatesFeed()) });
}
