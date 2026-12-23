/**
 * Filesystem loader for version-controlled seed data. Server-only.
 * Reads every .json/.yaml file in a directory and concatenates arrays,
 * so contributors can split content across files without touching code.
 */
import fs from "node:fs";
import path from "node:path";
import { load as yamlLoad } from "js-yaml";
import { z } from "zod";
import {
  Assertion, CompareProfile, Domain, Entity, GlossaryTerm, IntelligenceModule, Layer, LearningPath,
  Lesson, Mapping, QuizItem, Region, Source, Statistic, Subdomain, SupplyChain, TimelineEvent,
} from "../schema";

// turbopackIgnore: data files are traced explicitly via outputFileTracingIncludes in next.config.ts
export const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.AEIA_DATA_ROOT ?? process.cwd());

export interface LoadIssue { file: string; index?: number; message: string }

/** Replacement contents by path relative to ROOT, used to validate a proposed change without writing it. */
export type Overrides = Record<string, string>;

function parseFile(file: string, overrides: Overrides): unknown {
  const raw = overrides[path.relative(ROOT, file)] ?? fs.readFileSync(file, "utf8");
  return file.endsWith(".json") ? JSON.parse(raw) : yamlLoad(raw);
}

function listFiles(rel: string, overrides: Overrides): string[] {
  const abs = path.join(ROOT, rel);
  const added = Object.keys(overrides).filter((f) => path.dirname(f) === rel).map((f) => path.basename(f));
  if (!fs.existsSync(abs)) return added.sort().map((f) => path.join(abs, f));
  if (fs.statSync(abs).isFile()) return [abs];
  return [...new Set([...fs.readdirSync(abs), ...added])]
    .filter((f) => /\.(json|ya?ml)$/.test(f))
    .sort()
    .map((f) => path.join(abs, f));
}

function loadArray<T>(rel: string, schema: z.ZodType<T>, issues: LoadIssue[], overrides: Overrides): T[] {
  const out: T[] = [];
  for (const file of listFiles(rel, overrides)) {
    let data: unknown;
    try {
      data = parseFile(file, overrides);
    } catch (e) {
      issues.push({ file, message: `parse error: ${(e as Error).message}` });
      continue;
    }
    if (!Array.isArray(data)) {
      issues.push({ file, message: "expected a top-level array" });
      continue;
    }
    data.forEach((rec, index) => {
      const r = schema.safeParse(rec);
      if (r.success) out.push(r.data);
      else
        issues.push({
          file: path.relative(ROOT, file),
          index,
          message: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") +
            ` (record ${(rec as { id?: string; slug?: string })?.id ?? (rec as { slug?: string })?.slug ?? index})`,
        });
    });
  }
  return out;
}

function loadObject<T>(rel: string, schema: z.ZodType<T>, issues: LoadIssue[], fallback: T, overrides: Overrides): T {
  const files = listFiles(rel, overrides);
  if (!files.length) return fallback;
  try {
    const r = schema.safeParse(parseFile(files[0], overrides));
    if (r.success) return r.data;
    issues.push({ file: rel, message: r.error.issues.slice(0, 10).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
  } catch (e) {
    issues.push({ file: rel, message: `parse error: ${(e as Error).message}` });
  }
  return fallback;
}

export interface RawDataset {
  layers: Layer[];
  domains: Domain[];
  subdomains: Subdomain[];
  mappings: z.infer<typeof Mapping>[];
  modules: IntelligenceModule[];
  entities: Entity[];
  assertions: Assertion[];
  sources: Source[];
  lessons: Lesson[];
  paths: LearningPath[];
  quizzes: QuizItem[];
  glossary: GlossaryTerm[];
  timeline: TimelineEvent[];
  regions: Region[];
  statistics: Statistic[];
  compare: CompareProfile[];
  supplyChain: SupplyChain;
  issues: LoadIssue[];
}

export function loadRawDataset(overrides: Overrides = {}): RawDataset {
  const issues: LoadIssue[] = [];
  return {
    layers: loadArray("taxonomy/layers.yaml", Layer, issues, overrides),
    domains: loadArray("taxonomy/domains.yaml", Domain, issues, overrides),
    subdomains: loadArray("taxonomy/subdomains.yaml", Subdomain, issues, overrides),
    mappings: loadArray("taxonomy/mappings.yaml", Mapping, issues, overrides),
    modules: loadArray("taxonomy/modules.yaml", IntelligenceModule, issues, overrides),
    entities: loadArray("data/seed/catalog", Entity, issues, overrides),
    assertions: loadArray("data/seed/assertions", Assertion, issues, overrides),
    sources: loadArray("data/seed/sources", Source, issues, overrides),
    lessons: loadArray("data/seed/learning/lessons", Lesson, issues, overrides),
    paths: loadArray("data/seed/learning/paths", LearningPath, issues, overrides),
    quizzes: loadArray("data/seed/learning/quizzes", QuizItem, issues, overrides),
    glossary: loadArray("data/seed/learning/glossary", GlossaryTerm, issues, overrides),
    timeline: loadArray("data/seed/atlas/timeline.json", TimelineEvent, issues, overrides),
    regions: loadArray("data/seed/atlas/regions.json", Region, issues, overrides),
    statistics: loadArray("data/seed/atlas/statistics.json", Statistic, issues, overrides),
    compare: loadArray("data/seed/atlas/compare.json", CompareProfile, issues, overrides),
    supplyChain: loadObject("data/seed/atlas/supply-chain.json", SupplyChain, issues, { stages: [], edges: [], categories: [] }, overrides),
    issues,
  };
}
