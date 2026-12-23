# Ontology

## Taxonomy
- **8 macro-layers (L1–L8)** — `taxonomy/layers.yaml`: Physical foundations → Semiconductor ecosystem → Computing infrastructure → Data and knowledge → Computational intelligence → AI engineering → Intelligent systems → Institutional and societal systems.
- **40 operational domains (O01–O40)** — `taxonomy/domains.yaml`. Each has three depth descriptions, key concepts and optional equations.
- **50 subdomains (S01–S50)** — `taxonomy/subdomains.yaml`.
- **Crosswalk** — `taxonomy/mappings.yaml` maps every subdomain to one primary domain plus optional secondary domains. A subdomain may legitimately serve several domains: for example, S06 Lithography sits under O05 Semiconductor equipment and is also relevant to O07 Fabrication.
- **20 intelligence modules (I01–I20)** — `taxonomy/modules.yaml`. These are lenses over domains, subdomains and entity kinds. `ingestion` states honestly whether a module is `catalog_only` or has a connector.

IDs are stable and validated as exact sets. Renaming a label never changes an ID.

## Entities
`Entity` = id (`prefix:slug`), slug, name, aliases, kind (from `ENTITY_KINDS`, ~40 kinds such as Material, Equipment, ChipArchitecture, MemoryType, Organization, ModelArchitecture, Algorithm, Regulation…), classifications (domains/subdomains/layer), description_{beginner,intermediate,advanced}, role, optional headquarters_country, source_ids, review_status.

Headquarters is **not** production location. Organizations are described by role, never ranked.

## Assertions (typed edges)
`Assertion` = subject, predicate, object, `assertion_class`, `evidence_status`, `source_ids`, statement, review_status, optional valid_from/valid_to.

- **Predicates:** 49 typed verbs, e.g. `MANUFACTURES`, `FABRICATES`, `USES_EQUIPMENT`, `GENERALLY_REQUIRES`, `RUNS_ON`, `DERIVED_FROM`, `PREREQUISITE_FOR`, `REGULATED_BY`. `PREDICATE_CONSTRAINTS` restricts subject and object kinds: for example, `FABRICATES` requires an Organization subject.
- **assertion_class:**
  - `conceptual` — generally true, how the technology works.
  - `observed` — a specific documented fact.
  - `inferred`.
  - `scenario` — hypothetical; must be `synthetic`.
- **evidence_status:** `verified` › `corroborated` › `single_source` › `disputed` › `unverified` › `synthetic`. Any status except unverified or synthetic requires at least one valid source.
- **review_status:** `editorial_draft`, `in_review`, `reviewed`, `planned`. Seed content is mostly `editorial_draft`, and the UI says so.

## Sources
`Source` = id, title, publisher, uri, content_type (official_web_page, preprint, peer_reviewed_paper, government_publication, technical_documentation, standard_summary, educational_resource, news_release, regulatory_filing), license, access_method, published_at, accessed_at. Sources are referenced, never copied. The UI shows short paraphrases only.

## Learning objects
Lessons (hook, objectives, explanation, worked example, diagram, recap, prerequisites, domain/subdomain links), paths (8 layer paths, 8 journeys A–H, 1 practitioner path), quizzes (mcq / order / match / numeric, each with explanations) and glossary terms. The validator requires every domain and subdomain to be covered by at least one lesson, and every domain to have a quiz.

## Validation rules (`src/lib/data/validate.ts`)
The validator checks:
- **Taxonomy:** exact ID sets, no duplicates, every subdomain mapped, module references valid.
- **Entities:** slug and alias collisions.
- **Assertions:** dangling references, self-loops, predicate kind constraints, source requirement by evidence status, scenario ⇒ synthetic.
- **Learning:** lesson, path and quiz coverage, and quiz answer-key validity.
- **Atlas data:** referential integrity for timeline, regions, compare and supply chain.
