/** Learning progress and personal data, shared by guest storage and accounts. No dependencies: runs in the browser too. */
export type Depth = "beginner" | "intermediate" | "advanced";

export interface ProgressState {
  version: 1;
  depth: Depth;
  reduceMotion: boolean;
  lessons: Record<string, { completed_at: string }>;
  quiz: Record<string, boolean>; // latest result per question
  last: { path: string; lesson: string } | null;
  bookmarks: { href: string; title: string; added_at: string }[];
  notes: Record<string, string>; // key: href
  savedViews: { name: string; href: string; saved_at: string }[];
  flashcards: Record<string, { box: number; due: string }>; // Leitner boxes 1–5
}

export const EMPTY_PROGRESS: ProgressState = { version: 1, depth: "beginner", reduceMotion: false, lessons: {}, quiz: {}, last: null, bookmarks: [], notes: {}, savedViews: [], flashcards: {} };

export const NOTE_DIVIDER = "\n\n--- Also saved for this page ---\n\n";

function mergeRecords<T>(a: Record<string, T>, b: Record<string, T>, both: (x: T, y: T) => T): Record<string, T> {
  const out = new Map(Object.entries(a));
  for (const [k, v] of Object.entries(b)) { const x = out.get(k); out.set(k, x === undefined ? v : both(x, v)); }
  return Object.fromEntries(out);
}
function mergeLists<T>(a: T[], b: T[], key: (x: T) => string, date: (x: T) => string): T[] {
  const out = new Map<string, T>();
  for (const x of [...a, ...b]) { const prev = out.get(key(x)); if (!prev || date(x) < date(prev)) out.set(key(x), x); }
  return [...out.values()];
}

/**
 * Combine saved account data with this browser's data. Nothing recorded on either side is dropped:
 * every lesson, answer, bookmark, note, view and card survives, and merging again changes nothing.
 * Where both sides hold a value: the earliest completion date wins, a correct answer beats a wrong one,
 * differing notes are both kept, and the more advanced flashcard box wins. Settings come from the browser.
 */
export function mergeProgress(account: ProgressState, browser: ProgressState): ProgressState {
  return {
    version: 1,
    depth: browser.depth,
    reduceMotion: browser.reduceMotion,
    last: browser.last ?? account.last,
    lessons: mergeRecords(account.lessons, browser.lessons, (x, y) => (y.completed_at < x.completed_at ? y : x)),
    quiz: mergeRecords(account.quiz, browser.quiz, (x, y) => x || y),
    notes: mergeRecords(account.notes, browser.notes, (x, y) => (x.includes(y) ? x : y.includes(x) ? y : x + NOTE_DIVIDER + y)),
    flashcards: mergeRecords(account.flashcards, browser.flashcards, (x, y) => (y.box > x.box || (y.box === x.box && y.due > x.due) ? y : x)),
    bookmarks: mergeLists(account.bookmarks, browser.bookmarks, (b) => b.href, (b) => b.added_at),
    savedViews: mergeLists(account.savedViews, browser.savedViews, (v) => `${v.name}\n${v.href}`, (v) => v.saved_at),
  };
}

/** Counts for "what is saved where" summaries. */
export function progressCounts(s: ProgressState) {
  return { lessons: Object.keys(s.lessons).length, answers: Object.keys(s.quiz).length, bookmarks: s.bookmarks.length, notes: Object.keys(s.notes).length, views: s.savedViews.length, cards: Object.keys(s.flashcards).length };
}
