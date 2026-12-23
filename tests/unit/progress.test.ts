import { describe, expect, it } from "vitest";
import { GET as me, DELETE as del } from "@/app/api/v1/me/route";
import { GET, PUT } from "@/app/api/v1/me/progress/route";
import { GET as auth } from "@/app/api/auth/[...all]/route";
import { EMPTY_PROGRESS, mergeProgress, type ProgressState } from "@/lib/progress";
import { ProgressSchema } from "@/lib/progress-schema";
import { NextRequest } from "next/server";

/** Small seeded generator so random cases are reproducible. */
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }
function randomState(r: () => number): ProgressState {
  const pick = <T,>(n: number, f: (i: number) => [string, T]) => Object.fromEntries(Array.from({ length: n }, (_, i) => i).filter(() => r() < 0.5).map(f));
  const day = () => `2030-01-${String(1 + Math.floor(r() * 28)).padStart(2, "0")}T00:00:00.000Z`;
  return {
    version: 1, depth: "beginner", reduceMotion: false, last: null,
    lessons: pick(8, (i) => [`l${i}`, { completed_at: day() }]), quiz: pick(8, (i) => [`q:${i}`, r() < 0.5]),
    notes: pick(5, (i) => [`/p${i}`, `note ${Math.floor(r() * 3)}`]), flashcards: pick(6, (i) => [`c${i}`, { box: 1 + Math.floor(r() * 5), due: day() }]),
    bookmarks: Object.values(pick(6, (i) => [`${i}`, { href: `/b${i}`, title: `B${i}`, added_at: day() }])),
    savedViews: Object.values(pick(4, (i) => [`${i}`, { name: `V${i}`, href: `/v${i}`, saved_at: day() }])),
  };
}

describe("mergeProgress", () => {
  it("loses nothing and is stable when repeated, over 300 random pairs", () => {
    const r = rng(42);
    for (let n = 0; n < 300; n++) {
      const a = randomState(r), b = randomState(r), m = mergeProgress(a, b);
      for (const s of [a, b]) {
        for (const [k, v] of Object.entries(s.lessons)) expect(m.lessons[k].completed_at <= v.completed_at).toBe(true);
        for (const [k, v] of Object.entries(s.quiz)) expect(m.quiz[k] || !v).toBe(true);
        for (const [k, v] of Object.entries(s.notes)) expect(m.notes[k]).toContain(v);
        for (const [k, v] of Object.entries(s.flashcards)) expect(m.flashcards[k].box).toBeGreaterThanOrEqual(v.box);
        for (const x of s.bookmarks) expect(m.bookmarks.filter((y) => y.href === x.href)).toHaveLength(1);
        for (const x of s.savedViews) expect(m.savedViews.filter((y) => y.href === x.href)).toHaveLength(1);
      }
      expect(mergeProgress(m, b)).toEqual(m);
      expect(mergeProgress(m, m)).toEqual(m);
      expect(ProgressSchema.safeParse(m).success).toBe(true);
    }
  });
  it("keeps both versions of a note that differs", () => {
    const m = mergeProgress({ ...EMPTY_PROGRESS, notes: { "/a": "from account" } }, { ...EMPTY_PROGRESS, notes: { "/a": "from browser" } });
    expect(m.notes["/a"]).toMatch(/from account[\s\S]*from browser/);
  });
});

describe("ProgressSchema", () => {
  it("refuses links that leave the site, and unknown versions", () => {
    const bm = (href: string) => ProgressSchema.safeParse({ ...EMPTY_PROGRESS, bookmarks: [{ href, title: "x", added_at: "2030-01-01" }] }).success;
    expect(bm("/entities/asml")).toBe(true);
    for (const h of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) expect(bm(h)).toBe(false);
    expect(ProgressSchema.safeParse({ ...EMPTY_PROGRESS, version: 2 }).success).toBe(false);
  });
});

describe("account endpoints without configuration", () => {
  it("all answer 501 auth_not_enabled", async () => {
    const req = () => new NextRequest("http://localhost/api/v1/me", { headers: { "x-forwarded-for": "198.51.100.77" } });
    for (const h of [me, del, GET, PUT, auth]) {
      const res = await h(req());
      expect(res.status).toBe(501);
      expect((await res.json()).error.code).toBe("auth_not_enabled");
    }
  });
});
