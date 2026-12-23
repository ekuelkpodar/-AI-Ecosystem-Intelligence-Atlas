import { NextResponse } from "next/server";
import { SCHEMA_VERSION } from "@/lib/schema";

const p = (name: string, desc: string, schema: object = { type: "string" }, required = false) => ({ name, in: "query", description: desc, required, schema });
const errorRef = { $ref: "#/components/schemas/Error" };
const resp = (d: string) => ({ "200": { description: d }, "400": { description: "Invalid parameter", content: { "application/json": { schema: errorRef } } }, "404": { description: "Not found", content: { "application/json": { schema: errorRef } } } });

export function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "AEIA public API", version: "1.0.0", description: `Read-only educational catalog API. Schema ${SCHEMA_VERSION}. Data mode: seed (editorial draft).` },
    servers: [{ url: "/api/v1" }],
    components: { schemas: { Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: {} }, required: ["code", "message"] } } } } },
    paths: {
      "/taxonomy": { get: { summary: "Layer → domain → subdomain hierarchy and version", responses: resp("Taxonomy") } },
      "/domains/{id}": { get: { summary: "Domain detail", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^O\\d{2}$" } }], responses: resp("Domain") } },
      "/subdomains/{id}": { get: { summary: "Subdomain detail", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^S\\d{2}$" } }], responses: resp("Subdomain") } },
      "/entities": { get: { summary: "Entities with cursor pagination", parameters: [p("kind", "Entity class"), p("domain", "O/S id"), p("region", "ISO2 headquarters"), p("status", "evidence_status"), p("keyword", "Search text"), p("cursor", "Opaque cursor"), p("limit", "1–200", { type: "integer" })], responses: resp("Page of entities") } },
      "/entities/{id}": { get: { summary: "Entity detail, relations and sources", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Entity") } },
      "/graph/neighborhood": { get: { summary: "Bounded neighborhood (depth ≤ 3, limit ≤ 150)", parameters: [p("entity_id", "Center entity; omit for curated overview"), p("depth", "1–3", { type: "integer" }), p("limit", "1–150", { type: "integer" })], responses: resp("Nodes and typed edges") } },
      "/search": { get: { summary: "Lexical search with aliases", parameters: [p("q", "Query", { type: "string" }, true), p("type", "layer|domain|subdomain|entity|lesson|glossary"), p("domain", "Filter by O/S id"), p("limit", "1–100", { type: "integer" })], responses: resp("Ranked results") } },
      "/supply-chain": { get: { summary: "Conceptual supply-chain stages, edges, categories", parameters: [p("category", "e.g. gpu, hbm")], responses: resp("Supply chain") } },
      "/map/aggregates": { get: { summary: "Country-level role summaries", parameters: [p("overlay", "materials|semiconductor|hardware|cloud|datacenter|research"), p("period", "Reserved")], responses: resp("Regions") } },
      "/compare": { get: { summary: "Comparison profiles (2–4)", parameters: [p("ids", "Comma-separated cmp:* or entity ids", { type: "string" }, true)], responses: resp("Comparison") } },
      "/lessons": { get: { summary: "Lessons and learning paths", responses: resp("Lessons") } },
      "/lessons/{id}": { get: { summary: "Lesson content with quiz items (answer keys withheld)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Lesson") } },
      "/quiz/grade": { post: { summary: "Grade a quiz response", requestBody: { content: { "application/json": { schema: { type: "object", properties: { id: { type: "string" }, response: {} }, required: ["id", "response"] } } } }, responses: resp("Grade") } },
      "/me/progress": { get: { summary: "Account progress (501 — auth not enabled; guest progress is local)", responses: { "501": { description: "Not enabled" } } } },
      "/sources/{id}": { get: { summary: "Source metadata and citing records", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Source") } },
      "/updates": { get: { summary: "Dated editorial releases and recorded ingestion runs", responses: resp("Updates") } },
      "/labs/{id}/run": { post: { summary: "Run an educational simulation with bounded parameters", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", enum: ["energy", "compute", "supply", "adoption", "throughput", "network"] } }], responses: { ...resp("Result"), "422": { description: "Parameters out of bounds" } } } },
      "/modules": { get: { summary: "20 intelligence modules with evidence coverage", responses: resp("Modules") } },
      "/export": { get: { summary: "Export catalog", parameters: [p("format", "json|csv|jsonld"), p("kind", "entities|assertions|taxonomy (csv)")], responses: resp("File") } },
      "/editorial/proposals": { post: { summary: "Submit a proposal for human review (editor role; disabled unless configured)", security: [{ bearer: [] }], responses: { "201": { description: "Queued" }, "403": { description: "Forbidden" } } } },
    },
  });
}
