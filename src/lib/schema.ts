/**
 * AEIA canonical data schemas (Zod). This file is the single contract for all
 * seed content in /taxonomy and /data/seed. The validator (scripts/validate-data.ts)
 * and the runtime repository both parse every record through these schemas.
 *
 * Schema version is bumped on any breaking change; see docs/ONTOLOGY.md.
 */
import { z } from "zod";

export const SCHEMA_VERSION = "1.1.0";

// ---------- shared enums ----------

export const LAYER_IDS = ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"] as const;
export const LayerId = z.enum(LAYER_IDS);
export const DomainId = z.string().regex(/^O(0[1-9]|[1-3][0-9]|40)$/, "Domain IDs are O01–O40");
export const SubdomainId = z.string().regex(/^S(0[1-9]|[1-4][0-9]|50)$/, "Subdomain IDs are S01–S50");
export const ModuleId = z.string().regex(/^I(0[1-9]|1[0-9]|20)$/, "Module IDs are I01–I20");
export const TaxonomyRef = z.union([DomainId, SubdomainId]);

/** Editorial workflow state of a record (independent of evidence). */
export const ReviewStatus = z.enum(["editorial_draft", "in_review", "reviewed", "planned"]);

/** Strength of evidence for a factual assertion. */
export const EvidenceStatus = z.enum([
  "verified", // checked against cited primary source by a reviewer
  "corroborated", // two or more independent sources agree
  "single_source", // one cited source, not independently corroborated
  "disputed",
  "unverified", // editorial/conceptual statement without a checked citation
  "synthetic", // fictional/illustrative data for teaching
]);

export const AssertionClass = z.enum(["conceptual", "observed", "inferred", "scenario"]);

export const ENTITY_KINDS = [
  "TechnologyConcept",
  "Material",
  "Chemical",
  "Component",
  "Equipment",
  "ManufacturingProcess",
  "Device",
  "ChipArchitecture",
  "InstructionSet",
  "ProductFamily",
  "Product",
  "MemoryType",
  "NetworkTechnology",
  "FacilityCategory",
  "InfrastructureSystem",
  "Organization",
  "ResearchInstitution",
  "DataResource",
  "Dataset",
  "Algorithm",
  "ModelArchitecture",
  "AIModel",
  "ModelRelease",
  "Benchmark",
  "MetricDefinition",
  "Software",
  "CloudService",
  "Protocol",
  "Robot",
  "AutonomousSystem",
  "Industry",
  "Application",
  "Standard",
  "Regulation",
  "ResearchPublication",
  "Patent",
  "RiskCategory",
  "DefensiveControl",
] as const;
export const EntityKind = z.enum(ENTITY_KINDS);
export type EntityKind = z.infer<typeof EntityKind>;

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase-kebab slug");
/** Entity ids look like `org:asml`, `tech:euv-lithography`. Prefix is free-form lowercase. */
export const EntityIdStr = z.string().regex(/^[a-z]+:[a-z0-9]+(?:-[a-z0-9]+)*$/, "prefix:slug");
export const SourceIdStr = z.string().regex(/^src:[a-z0-9]+(?:-[a-z0-9]+)*$/, "src:slug");
const IsoDate = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "YYYY, YYYY-MM or YYYY-MM-DD");

/** Layered explanations. `null` means "not yet written" and is shown honestly as such. */
export const Descriptions = z.object({
  beginner: z.string().min(20),
  intermediate: z.string().min(20).nullable(),
  advanced: z.string().min(20).nullable(),
});

// ---------- taxonomy ----------

export const Layer = z.object({
  id: LayerId,
  name: z.string(),
  short: z.string(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  summary: z.string().min(20),
  why_it_matters: z.string().min(20),
  analogy: z.string().min(10),
  connects_to: z.array(z.object({ layer: LayerId, how: z.string().min(10) })),
  descriptions: Descriptions,
});
export type Layer = z.infer<typeof Layer>;

export const Domain = z.object({
  id: DomainId,
  layer: LayerId,
  name: z.string(),
  scope: z.string(), // "Required subject matter" column from the spec
  summary: z.string().min(20), // one sentence, plain language
  why_it_matters: z.string().min(20),
  analogy: z.string().min(10).optional(),
  descriptions: Descriptions,
  key_concepts: z.array(z.string()).default([]),
  equations: z
    .array(z.object({ label: z.string(), expression: z.string(), note: z.string().optional() }))
    .default([]),
});
export type Domain = z.infer<typeof Domain>;

export const Subdomain = z.object({
  id: SubdomainId,
  name: z.string(),
  children: z.array(z.string()).min(1), // illustrative children/technologies from spec
  summary: z.string().min(20),
  why_it_matters: z.string().min(20),
  descriptions: Descriptions,
});
export type Subdomain = z.infer<typeof Subdomain>;

/** Crosswalk: domain -> subdomains (many-to-many). */
export const Mapping = z.object({ domain: DomainId, subdomains: z.array(SubdomainId).min(1) });

export const IntelligenceModule = z.object({
  id: ModuleId,
  name: z.string(),
  scope: z.string(),
  domains: z.array(DomainId).min(1),
  subdomains: z.array(SubdomainId).min(1),
  entity_kinds: z.array(EntityKind).min(1),
  view: z.enum(["catalog", "catalog+timeline", "catalog+map", "catalog+compare"]),
  capabilities: z.array(z.string()),
  allowed_connectors: z.array(z.string()),
  ingestion: z.enum(["catalog_only", "fixture_connector", "live_connector"]),
});
export type IntelligenceModule = z.infer<typeof IntelligenceModule>;

// ---------- sources & provenance ----------

export const Source = z.object({
  id: SourceIdStr,
  title: z.string(),
  publisher: z.string(),
  uri: z.string().url(),
  content_type: z.enum([
    "official_web_page",
    "technical_documentation",
    "annual_report",
    "regulatory_filing",
    "government_publication",
    "dataset",
    "peer_reviewed_paper",
    "preprint",
    "standard_summary",
    "educational_resource",
    "news_release",
  ]),
  license: z.string(), // e.g. "Public domain (US Gov)", "Link only; publisher copyright"
  jurisdiction: z.string().optional(),
  access_method: z.enum(["link_only", "public_api", "bulk_download"]),
  published_at: IsoDate.nullable().default(null),
  /** Date the source was last opened, by an editor or by software. It does not mean a reviewer checked it. null = registered only. */
  accessed_at: IsoDate.nullable().default(null),
  notes: z.string().optional(),
});
export type Source = z.infer<typeof Source>;

export const Metric = z.object({
  definition: z.string(), // stable metric definition name
  value: z.union([z.number(), z.string()]),
  unit: z.string(),
  period: z.string(), // e.g. "2023" or "as of 2024-03"
  scope: z.string(), // measurement boundary
  methodology: z.string().optional(),
  source_ids: z.array(SourceIdStr).min(1), // metrics always require a source
  evidence_status: EvidenceStatus,
});

export const Entity = z.object({
  id: EntityIdStr,
  slug: Slug,
  kind: EntityKind,
  display_name: z.string(),
  aliases: z.array(z.string()).default([]),
  classifications: z.array(TaxonomyRef).min(1),
  descriptions: Descriptions,
  why_it_matters: z.string().min(20),
  role: z
    .object({
      requires: z.array(z.string()).default([]),
      produces: z.array(z.string()).default([]),
      enables: z.array(z.string()).default([]),
    })
    .default({ requires: [], produces: [], enables: [] }),
  /** Organizations only: ISO 3166-1 alpha-2 of headquarters. Never implies production location. */
  headquarters_country: z.string().length(2).optional(),
  product_categories: z.array(z.string()).optional(),
  metrics: z.array(Metric).default([]),
  review_status: ReviewStatus,
  evidence_status: EvidenceStatus,
  source_ids: z.array(SourceIdStr).default([]),
  last_reviewed: IsoDate.nullable().default(null),
  version: z.number().int().positive().default(1),
});
export type Entity = z.infer<typeof Entity>;

// ---------- relationships ----------

export const PREDICATES = [
  "CLASSIFIED_UNDER", "PART_OF", "HAS_COMPONENT", "INSTANCE_OF", "RELATED_CONCEPT",
  "EXTRACTS", "REFINES", "PROCESSES", "MANUFACTURES", "FABRICATES", "PACKAGES", "ASSEMBLES", "TESTS",
  "USES_EQUIPMENT", "USES_MATERIAL", "GENERALLY_REQUIRES", "GENERALLY_ENABLES", "HAS_OUTPUT",
  "IMPLEMENTS", "RUNS_ON", "ACCELERATES", "CONNECTS", "POWERS", "COOLS",
  "TRAINED_ON", "FINE_TUNED_FROM", "DERIVED_FROM", "EVALUATED_ON", "HAS_METRIC",
  "DEVELOPS", "OPERATES", "OFFERS", "PUBLISHED_BY", "CITES",
  "LOCATED_IN", "HEADQUARTERED_IN", "ASSOCIATED_WITH_REGION",
  "PARTNERS_WITH", "COMPETES_WITH", "INVESTS_IN",
  "REGULATED_BY", "APPLIES_TO", "COMPLIES_WITH",
  "ADDRESSES_RISK", "MITIGATES_RISK", "PREREQUISITE_FOR", "TAUGHT_IN",
  "PRECEDES", "SUCCEEDS", "SUBSTITUTABLE_IN_CONTEXT",
] as const;
export const Predicate = z.enum(PREDICATES);
export type Predicate = z.infer<typeof Predicate>;

export const Assertion = z.object({
  assertion_id: z.string().regex(/^a:[a-z0-9-]+$/),
  subject_id: EntityIdStr,
  predicate: Predicate,
  object_id: EntityIdStr,
  claim: z.string().min(10), // human-readable statement of exactly what is claimed
  assertion_class: AssertionClass,
  evidence_status: EvidenceStatus,
  source_ids: z.array(SourceIdStr).default([]),
  evidence_pointer: z.string().optional(), // page/section, never long copyrighted quotes
  published_at: IsoDate.nullable().default(null),
  valid_from: IsoDate.nullable().default(null),
  valid_to: IsoDate.nullable().default(null),
  confidence_basis: z.string().optional(),
  reviewer_notes: z.string().optional(),
  review_status: ReviewStatus.default("editorial_draft"),
  revision: z.number().int().positive().default(1),
  supersedes: z.string().nullable().default(null),
});
export type Assertion = z.infer<typeof Assertion>;

// ---------- learning ----------

export const QuizItem = z.discriminatedUnion("type", [
  z.object({
    id: z.string().regex(/^q:[a-z0-9-]+$/),
    type: z.literal("mcq"),
    domain_id: DomainId,
    lesson_slug: Slug,
    prompt: z.string(),
    options: z.array(z.object({ id: z.string(), text: z.string(), why: z.string() })).min(2),
    answer: z.string(), // option id
  }),
  z.object({
    id: z.string().regex(/^q:[a-z0-9-]+$/),
    type: z.literal("order"),
    domain_id: DomainId,
    lesson_slug: Slug,
    prompt: z.string(),
    items: z.array(z.object({ id: z.string(), text: z.string() })).min(3),
    answer: z.array(z.string()), // correct order of item ids
    explanation: z.string(),
  }),
  z.object({
    id: z.string().regex(/^q:[a-z0-9-]+$/),
    type: z.literal("match"),
    domain_id: DomainId,
    lesson_slug: Slug,
    prompt: z.string(),
    left: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
    right: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
    answer: z.record(z.string(), z.string()), // left id -> right id
    explanation: z.string(),
  }),
  z.object({
    id: z.string().regex(/^q:[a-z0-9-]+$/),
    type: z.literal("numeric"),
    domain_id: DomainId,
    lesson_slug: Slug,
    prompt: z.string(),
    answer: z.number(),
    tolerance: z.number().nonnegative(), // absolute tolerance
    unit: z.string(),
    explanation: z.string(),
  }),
]);
export type QuizItem = z.infer<typeof QuizItem>;

export const Lesson = z.object({
  slug: Slug,
  title: z.string(),
  domain_id: DomainId,
  subdomain_ids: z.array(SubdomainId).min(1),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  estimated_minutes: z.number().int().positive(), // editorial estimate, labeled as such in UI
  prerequisites: z.array(Slug).default([]),
  status: z.enum(["published_draft", "planned"]),
  hook: z.string().min(20),
  objectives: z.array(z.string()).min(2),
  explanation: z.array(z.string().min(20)).min(2), // paragraphs
  worked_example: z.object({ title: z.string(), body: z.string().min(20) }),
  /** Key of a built-in original diagram/interaction (see src/components/diagrams/registry). */
  diagram: z.string().optional(),
  interaction: z.string().optional(),
  recap: z.array(z.string()).min(2),
  glossary_terms: z.array(Slug).default([]),
  related_entity_ids: z.array(EntityIdStr).default([]),
  source_ids: z.array(SourceIdStr).default([]),
});
export type Lesson = z.infer<typeof Lesson>;

export const LearningPath = z.object({
  slug: Slug,
  title: z.string(),
  journey: z.string().optional(), // A–H for the guided journeys
  layer: LayerId.optional(), // set for the eight layer paths
  audience: z.enum(["beginner", "practitioner", "all"]),
  summary: z.string().min(20),
  outcomes: z.array(z.string()).min(2),
  lesson_slugs: z.array(Slug).min(2),
});
export type LearningPath = z.infer<typeof LearningPath>;

export const GlossaryTerm = z.object({
  slug: Slug,
  term: z.string(),
  aliases: z.array(z.string()).default([]),
  definition: z.string().min(20),
  related: z.array(TaxonomyRef).default([]),
});
export type GlossaryTerm = z.infer<typeof GlossaryTerm>;

// ---------- atlas datasets ----------

export const TimelineEvent = z.object({
  id: z.string().regex(/^ev:[a-z0-9-]+$/),
  date: IsoDate,
  date_type: z.enum(["announcement", "publication", "availability", "observation", "revision"]),
  title: z.string(),
  category: z.enum(["semiconductor", "hardware", "algorithm", "model", "infrastructure", "policy", "research", "robotics"]),
  status: z.enum(["accomplished", "proposed_emerging"]),
  description: z.string().min(20),
  entity_ids: z.array(EntityIdStr).default([]),
  source_ids: z.array(SourceIdStr).default([]),
  evidence_status: EvidenceStatus,
});
export type TimelineEvent = z.infer<typeof TimelineEvent>;

export const OVERLAYS = ["materials", "semiconductor", "hardware", "cloud", "datacenter", "research"] as const;
export const Overlay = z.enum(OVERLAYS);

export const Region = z.object({
  iso2: z.string().length(2),
  name: z.string(),
  /** Country-level centroid used only for placing an aggregate marker. */
  centroid: z.tuple([z.number(), z.number()]), // [lon, lat]
  summary: z.string().min(20),
  roles: z
    .array(
      z.object({
        overlay: Overlay,
        /** Which geography this is: headquarters of firms vs production vs research activity. */
        basis: z.enum(["headquarters", "production", "research", "consumption", "mixed"]),
        description: z.string().min(10),
        example_entity_ids: z.array(EntityIdStr).default([]),
        evidence_status: EvidenceStatus,
        source_ids: z.array(SourceIdStr).default([]),
      }),
    )
    .min(1),
  coverage_note: z.string(),
});
export type Region = z.infer<typeof Region>;

/** One country-level public statistic for one period. Every value shares the unit, period, source and licence. */
export const Statistic = z.object({
  id: z.string().regex(/^stat:[a-z0-9-]+$/),
  label: z.string(),
  topic: z.enum(["materials", "energy"]),
  unit: z.string().min(2),
  period: z.string().regex(/^\d{4}$/),
  source_id: SourceIdStr,
  license: z.string().min(3),
  /** Where in the source the values are. */
  locator: z.string().min(5),
  retrieved_at: IsoDate,
  /** What the numbers do not show. */
  caveat: z.string().min(20),
  values: z.array(z.object({
    /** Set only for countries in the atlas; other rows are listed by the source's name. */
    iso2: z.string().length(2).nullable(),
    name: z.string().min(2),
    value: z.number().nonnegative().nullable(), // null = withheld or not available, never zero
    status: z.enum(["reported", "estimated", "withheld", "not_available"]),
    note: z.string().optional(),
  })).min(1),
});
export type Statistic = z.infer<typeof Statistic>;

export const CompareField = z.object({
  value: z.string().nullable(), // null = not researched
  comparable: z.boolean().default(true),
  note: z.string().optional(),
});
export const CompareProfile = z.object({
  id: z.string().regex(/^cmp:[a-z0-9-]+$/),
  group: z.enum(["hardware", "cooling", "process", "architecture"]),
  name: z.string(),
  entity_id: EntityIdStr.optional(),
  fields: z.record(z.string(), CompareField),
  evidence_status: EvidenceStatus,
  source_ids: z.array(SourceIdStr).default([]),
  last_reviewed: IsoDate.nullable().default(null),
});
export type CompareProfile = z.infer<typeof CompareProfile>;

export const SupplyStage = z.object({
  id: z.string().regex(/^st:[a-z0-9-]+$/),
  name: z.string(),
  order: z.number().int(),
  lane: z.enum(["materials", "equipment", "design", "manufacturing", "hardware", "infrastructure", "software", "applications"]),
  domains: z.array(DomainId).min(1),
  description: z.string().min(20),
  inputs: z.array(z.string()),
  outputs: z.array(z.string()),
  example_entity_ids: z.array(EntityIdStr).default([]),
});
export const SupplyEdge = z.object({
  from: z.string(),
  to: z.string(),
  kind: z.enum(["material_flow", "conceptual_dependency", "service_dependency"]),
  label: z.string(),
  evidence_status: EvidenceStatus,
});
export const SupplyCategory = z.object({
  id: Slug,
  name: z.string(),
  summary: z.string().min(20),
  stages: z.array(z.string()).min(2), // ordered stage ids on this category's path
  upstream: z.array(z.string()),
  downstream: z.array(z.string()),
  convergence_note: z.string(),
});
export const SupplyChain = z.object({
  stages: z.array(SupplyStage),
  edges: z.array(SupplyEdge),
  categories: z.array(SupplyCategory),
});
export type SupplyChain = z.infer<typeof SupplyChain>;

// ---------- relationship type constraints ----------

const K = (...k: EntityKind[]) => k;
const ANY = [...ENTITY_KINDS] as EntityKind[];
const ORG = K("Organization", "ResearchInstitution");
const ARTIFACT = K(
  "Product", "ProductFamily", "Device", "Component", "Equipment", "MemoryType", "Material", "Chemical",
  "ChipArchitecture", "NetworkTechnology", "InfrastructureSystem", "Robot", "AutonomousSystem",
);
const SOFT = K("Software", "AIModel", "ModelRelease", "ModelArchitecture", "Algorithm", "Protocol", "CloudService", "Dataset", "Benchmark", "Standard");
const TECH = K("TechnologyConcept", "ManufacturingProcess", "Algorithm", "ModelArchitecture", "ChipArchitecture", "InstructionSet", "NetworkTechnology", "MemoryType", "Protocol");

/** Allowed subject/object kinds per predicate. Undeclared predicates allow ANY→ANY. */
export const PREDICATE_CONSTRAINTS: Partial<Record<Predicate, { subject: EntityKind[]; object: EntityKind[]; requiresSource?: boolean }>> = {
  MANUFACTURES: { subject: ORG, object: ARTIFACT, requiresSource: true },
  FABRICATES: { subject: ORG, object: [...ARTIFACT, ...TECH], requiresSource: true },
  PACKAGES: { subject: ORG, object: ARTIFACT, requiresSource: true },
  DEVELOPS: { subject: ORG, object: [...ARTIFACT, ...SOFT, ...TECH, "Application", "Standard"], requiresSource: true },
  OPERATES: { subject: ORG, object: K("CloudService", "InfrastructureSystem", "FacilityCategory", "Software"), requiresSource: true },
  OFFERS: { subject: ORG, object: [...ARTIFACT, ...SOFT], requiresSource: true },
  PUBLISHED_BY: { subject: K("ResearchPublication", "Standard", "Regulation", "Dataset", "Benchmark", "Patent"), object: ORG },
  HEADQUARTERED_IN: { subject: ORG, object: ANY },
  PARTNERS_WITH: { subject: ORG, object: ORG, requiresSource: true },
  COMPETES_WITH: { subject: ORG, object: ORG, requiresSource: true },
  INVESTS_IN: { subject: ORG, object: ORG, requiresSource: true },
  COMPLIES_WITH: { subject: ANY, object: K("Standard", "Regulation"), requiresSource: true },
  REGULATED_BY: { subject: ANY, object: K("Regulation", "Standard"), requiresSource: true },
  MITIGATES_RISK: { subject: K("DefensiveControl", "Standard", "Software", "TechnologyConcept", "Regulation"), object: K("RiskCategory") },
  ADDRESSES_RISK: { subject: ANY, object: K("RiskCategory") },
  TRAINED_ON: { subject: K("AIModel", "ModelRelease"), object: K("Dataset", "DataResource"), requiresSource: true },
  FINE_TUNED_FROM: { subject: K("AIModel", "ModelRelease"), object: K("AIModel", "ModelRelease"), requiresSource: true },
  EVALUATED_ON: { subject: K("AIModel", "ModelRelease", "Product", "Software"), object: K("Benchmark") },
  INSTANCE_OF: { subject: ANY, object: K("TechnologyConcept", "ModelArchitecture", "ChipArchitecture", "ProductFamily", "MemoryType", "NetworkTechnology", "FacilityCategory", "Algorithm", "Industry", "Application", "AutonomousSystem", "Robot", "Protocol", "InstructionSet", "Equipment", "ManufacturingProcess") },
  IMPLEMENTS: { subject: ANY, object: [...TECH, "Standard", "InstructionSet", "Protocol"] },
};
