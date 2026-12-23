import { describe, expect, it } from "vitest";
import { createRepository } from "@/lib/data/repository";
import { loadRawDataset } from "@/lib/data/load";
import { gradeQuiz, masteryOf } from "@/lib/quiz";
import { publicQuiz } from "@/lib/public-quiz";

const r = createRepository(loadRawDataset());

describe("search", () => {
  it.each([["ASML", "org:asml"], ["HBM", "mem:hbm"], ["GPS", "sensor:gnss"], ["CUDA", "sw:cuda"], ["transformer", "arch:transformer"]])("finds %s", (q, id) => {
    const hits = r.search(q, { limit: 5 });
    expect(hits.slice(0, 3).map((h) => h.id)).toContain(id);
  });
  it("is alias-aware", () => {
    const hit = r.search("GPS", { type: "entity" })[0];
    expect(hit.id).toBe("sensor:gnss");
    expect(hit.matched_alias).toBe("GPS");
  });
  it("handles empty and hostile input safely", () => {
    expect(r.search("")).toEqual([]);
    expect(() => r.search("'; DROP TABLE x; -- <script>".repeat(50))).not.toThrow();
  });
});

describe("graph neighborhood", () => {
  it("returns a bounded curated overview", () => {
    const n = r.neighborhood(null, 1, 60);
    expect(n.nodes.length).toBeGreaterThanOrEqual(20);
    expect(n.nodes.length).toBeLessThanOrEqual(80);
  });
  it("caps depth and node count", () => {
    const n = r.neighborhood("mem:hbm", 99, 10_000);
    expect(n.nodes.length).toBeLessThanOrEqual(150);
    const ids = new Set(n.nodes.map((x) => x.id));
    for (const e of n.edges) { expect(ids.has(e.source)).toBe(true); expect(ids.has(e.target)).toBe(true); }
  });
  it("returns empty for unknown entities", () => {
    expect(r.neighborhood("tech:nope", 1, 10).center).toBeNull();
  });
});

describe("entities API semantics", () => {
  it("paginates with cursors", () => {
    const p1 = r.entities({ limit: 50 });
    const p2 = r.entities({ limit: 50, cursor: p1.next_cursor! });
    expect(p1.items[0].id).not.toBe(p2.items[0].id);
    expect(p1.total).toBe(p2.total);
  });
  it("filters by domain", () => {
    expect(r.entities({ domain: "O05" }).items.every((e) => e.classifications.includes("O05"))).toBe(true);
  });
});

describe("quizzes", () => {
  it("grades every seeded item correctly against its own key and rejects a wrong answer", () => {
    for (const q of r.quizzes()) {
      const right = q.type === "mcq" ? q.answer : q.type === "order" ? q.answer : q.type === "match" ? q.answer : q.answer;
      expect(gradeQuiz(q, right as never).correct).toBe(true);
      const wrong = q.type === "mcq" ? q.options.find((o) => o.id !== q.answer)!.id : q.type === "order" ? [...q.answer].reverse() : q.type === "match" ? {} : q.answer + q.tolerance + 1000;
      expect(gradeQuiz(q, wrong as never).correct).toBe(false);
    }
  });
  it("never leaks answer keys to the client", () => {
    for (const q of r.quizzes()) {
      const p = publicQuiz(q) as Record<string, unknown>;
      expect(p.answer).toBeUndefined();
      if (q.type === "mcq") expect(JSON.stringify(p)).not.toContain('"why"');
    }
  });
  it("applies the documented mastery rule", () => {
    expect(masteryOf({}, ["a"])).toBe("none");
    expect(masteryOf({ a: true }, ["a", "b"])).toBe("practicing");
    expect(masteryOf({ a: true, b: true, c: true, d: true, e: false }, ["a", "b", "c", "d", "e"])).toBe("mastered");
  });
});
