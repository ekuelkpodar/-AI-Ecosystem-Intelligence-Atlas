import { z } from "zod";
import type { ProgressState } from "./progress";

const key = z.string().min(1).max(300);
const when = z.string().max(40).regex(/^\d{4}-\d{2}-\d{2}/);
/** Same-site paths only, so a stored link can never lead elsewhere. */
const href = z.string().max(2000).regex(/^\/(?![/\\])/);
const record = <T extends z.ZodType>(v: T, max: number) => z.record(key, v).refine((r) => Object.keys(r).length <= max, `at most ${max} entries`);

export const ProgressSchema: z.ZodType<ProgressState> = z.object({
  version: z.literal(1),
  depth: z.enum(["beginner", "intermediate", "advanced"]),
  reduceMotion: z.boolean(),
  lessons: record(z.object({ completed_at: when }), 2000),
  quiz: record(z.boolean(), 5000),
  last: z.object({ path: key, lesson: key }).nullable(),
  bookmarks: z.array(z.object({ href, title: z.string().max(500), added_at: when })).max(2000),
  notes: record(z.string().max(50_000), 2000),
  savedViews: z.array(z.object({ name: z.string().max(2000), href, saved_at: when })).max(1000),
  flashcards: record(z.object({ box: z.number().int().min(0).max(10), due: when }), 5000),
});

/** merge: combine with the account copy, losing nothing. replace: save edits, only if nothing changed since `base_revision`. */
export const ProgressPut = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("merge"), account_id: key, progress: ProgressSchema }),
  z.object({ mode: z.literal("replace"), account_id: key, base_revision: z.number().int().min(0), progress: ProgressSchema }),
]);
