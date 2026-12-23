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
  Lesson, Mapping, QuizItem, Region, Source, Subdomain, SupplyChain, TimelineEvent,
} from "../schema";

// turbopackIgnore: data files are traced explicitly via outputFileTracingIncludes in next.config.ts
export const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.AEIA_DATA_ROOT ?? process.cwd());

export interface LoadIssue { file: string; index?: number; message: string }

function parseFile(file: string): unknown {
  const raw = fs.readFileSync(file, "utf8");
  return file.endsWith(".json") ? JSON.parse(raw) : yamlLoad(raw);
}

function listFiles(rel: string): string[] {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [abs];
  return fs
    .readdirSync(abs)
    .filter((f) => /\.(json|ya?ml)$/.test(f))
    .sort()
    .map((f) => path.join(abs, f));
}

function loadArray<T>(rel: string, schema: z.ZodType<T>, issues: LoadIssue[]): T[] {
  const out: T[] = [];
  for (const file of listFiles(rel)) {
    let data: unknown;
    try {
      data = parseFile(file);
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

function loadObject<T>(rel: string, schema: z.ZodType<T>, issues: LoadIssue[], fallback: T): T {
  const files = listFiles(rel);
  if (!files.length) return fallback;
  try {
    const r = schema.safeParse(parseFile(files[0]));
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
  compare: CompareProfile[];
  supplyChain: SupplyChain;
  issues: LoadIssue[];
}

export function loadRawDataset(): RawDataset {
  const issues: LoadIssue[] = [];
  return {
    layers: loadArray("taxonomy/layers.yaml", Layer, issues),
    domains: loadArray("taxonomy/domains.yaml", Domain, issues),
    subdomains: loadArray("taxonomy/subdomains.yaml", Subdomain, issues),
    mappings: loadArray("taxonomy/mappings.yaml", Mapping, issues),
    modules: loadArray("taxonomy/modules.yaml", IntelligenceModule, issues),
    entities: loadArray("data/seed/catalog", Entity, issues),
    assertions: loadArray("data/seed/assertions", Assertion, issues),
    sources: loadArray("data/seed/sources", Source, issues),
    lessons: loadArray("data/seed/learning/lessons", Lesson, issues),
    paths: loadArray("data/seed/learning/paths", LearningPath, issues),
    quizzes: loadArray("data/seed/learning/quizzes", QuizItem, issues),
    glossary: loadArray("data/seed/learning/glossary", GlossaryTerm, issues),
    timeline: loadArray("data/seed/atlas/timeline.json", TimelineEvent, issues),
    regions: loadArray("data/seed/atlas/regions.json", Region, issues),
    compare: loadArray("data/seed/atlas/compare.json", CompareProfile, issues),
    supplyChain: loadObject("data/seed/atlas/supply-chain.json", SupplyChain, issues, { stages: [], edges: [], categories: [] }),
    issues,
  };
}
