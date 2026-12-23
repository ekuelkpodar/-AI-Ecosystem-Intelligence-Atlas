# Implementation roadmap

## Status by milestone

| Milestone | Status | Delivered |
|---|---|---|
| M0 Foundations | ✅ | Next 16 + TS + Tailwind; Zod schema; YAML/JSON seed loader; validator; repository interface; CI script and workflow |
| M1 Ontology | ✅ | 8 layers, 40 domains, 50 subdomains, crosswalk, 20 modules; atlas tree/list; domain/subdomain pages |
| M2 Catalog and evidence | ✅ (seeded) | 227 entities, 385 typed assertions, 155 sources; evidence/assertion/review badges; sources and methodology pages |
| M3 Visual explorers | ✅ | V1 value chain, V2 supply chain, V3 Cytoscape graph, V4 MapLibre map + fallback, V8 compare, V9 timeline |
| M4 Anatomy and explainers | ✅ | V5 chip/fab/package/GPU, V6 datacenter/cooling, V7 matmul, forward pass, gradient descent, tokenization, attention, RL, sensor fusion, agent loop, RAG |
| M5 Learning | ✅ | 47 lessons, 17 paths, 103 server-graded quiz items, 142-term glossary, Leitner flashcards, guest progress, depth modes |
| M6 Labs | ✅ | Energy, roofline, fictional supply sim, adoption, throughput/latency, network centrality (UI + API) |
| M7 API | ✅ | `/api/v1/*` with OpenAPI 3.1, error model, pagination, rate limit, exports (JSON / CSV / JSON-LD) |
| M8 Intelligence modules | 🟡 | Module pages and coverage. Only I19 has a connector (OpenAlex), and it is not yet successfully run. The others are catalog-only. |
| M9 Editorial workflow | 🟡 | Token-gated proposal intake with an audit log. There is no review UI yet. |
| M10 Accounts | ⛔ not started | Guest mode only; `/me/progress` returns 501 |

## Backlog (prioritised)
1. **Successful live ingestion.** Run `npm run ingest -- openalex --save-fixture` with an `OPENALEX_API_KEY` or after the rate limit resets. Commit the captured fixture and add an end-to-end test for fixture parsing.
2. **Editorial review UI:** list, diff and approve or reject proposals; promote review status (`editorial_draft` → `reviewed`) with reviewer attribution.
3. **Expert review of seed content.** Prioritise upgrading `single_source` and `unverified` assertions with corroborating sources.
4. **Run `check:sources` on a schedule** and surface broken links in the update log.
5. **Postgres adapter** for `AtlasRepository`, plus pgvector semantic search and hybrid ranking.
6. **Accounts** (OAuth) with a guest → account progress merge; implement `/api/v1/me/progress`.
7. **Quantitative overlays** from licensed public statistics (e.g. USGS mineral summaries, EIA electricity), with units, periods and an announced-versus-operational status. Country-level only.
8. **Additional connectors** (arXiv, Hugging Face Hub metadata, SEC EDGAR filings index), each behind a licence review and an end-to-end test.
9. **More explainers:** a mixture-of-experts router, a quantization visualiser, KV-cache growth, a lithography resolution calculator.
10. **Cross-browser e2e** (Firefox, WebKit), a manual screen-reader audit and a learner usability study.
11. **i18n** and print-friendly lesson pages.
12. **Docker image** and deployment guide. This requires authorisation before provisioning anything.
