import { ok } from "@/lib/api";
import { updatesFeed } from "@/lib/updates";

export function GET() {
  return ok({ updates: updatesFeed() });
}
