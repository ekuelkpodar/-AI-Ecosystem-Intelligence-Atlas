# Implementation roadmap

## Status by milestone

| Milestone | Status | Delivered |
|---|---|---|
| M0 Foundations | ✅ | Next 16 + TS + Tailwind; Zod schema; YAML/JSON seed loader; validator; repository interface; CI script and workflow |
| M1 Ontology | ✅ | 8 layers, 40 domains, 50 subdomains, crosswalk, 20 modules; atlas tree/list; domain/subdomain pages |
| M2 Catalog and evidence | ✅ (seeded) | 227 entities, 385 typed assertions, 308 sources; evidence/assertion/review badges; sources and methodology pages |
| M3 Visual explorers | ✅ | V1 value chain, V2 supply chain, V3 Cytoscape graph, V4 MapLibre map + fallback, V8 compare, V9 timeline |
| M4 Anatomy and explainers | ✅ | V5 chip/fab/package/GPU, V6 datacenter/cooling, V7 matmul, forward pass, gradient descent, tokenization, attention, RL, sensor fusion, agent loop, RAG |
| M5 Learning | ✅ | 47 lessons, 17 paths, 103 server-graded quiz items, 142-term glossary, Leitner flashcards, guest progress, depth modes |
| M6 Labs | ✅ | Energy, roofline, fictional supply sim, adoption, throughput/latency, network centrality (UI + API) |
| M7 API | ✅ | `/api/v1/*` with OpenAPI 3.1, error model, pagination, rate limit, exports (JSON / CSV / JSON-LD) |
| M8 Intelligence connectors | ✅ | OpenAlex, arXiv and Hugging Face Hub run live, with captured fixtures and records shown as "ingested, unreviewed". SEC EDGAR is built but **unrun**: it needs a contact address in `AEIA_SEC_USER_AGENT`. Weekly source link check |
| M9 Editorial workflow | ✅ | `/editorial`: diff, approve or reject with a name and reason, audit log. Approval produces a validated git patch for a person to merge |
| M10 Accounts | ✅ built, not tried with GitHub | GitHub sign-in, progress sync and merge, export and deletion. Off unless configured. Tested with GitHub's endpoints simulated |

Also delivered: optional Postgres with hybrid search; nine country statistics from USGS and EIA; four more explainers (mixture-of-experts, quantization, KV cache, lithography); printable lessons; Firefox and WebKit tests; container files and a deployment guide.

## Needs a person
1. **Expert review of the content.** Every record is still `editorial_draft` and no evidence is `verified`. Sources for 192 relationships were found and matched by an AI assistant, so start with those.
2. **Manual screen-reader audit** (VoiceOver, NVDA). Automated axe checks pass, but they cover only part of accessibility.
3. **Learner usability study** and checks that the quizzes measure what they should.
4. **A real GitHub sign-in,** with an OAuth app you create.
5. **A SEC EDGAR run,** with your organisation's contact address.
6. **Hosting** and a privacy notice for your deployment. Nothing has been deployed.

## Backlog
1. Sources for the 40 relationships still `unverified`, then independent second sources for the 345 with one.
2. Translations.
3. Scheduled connector runs that feed the editorial queue.
4. One token serves all editors, and reviewers type their own name. Use individual editor accounts if more than a few people review.
