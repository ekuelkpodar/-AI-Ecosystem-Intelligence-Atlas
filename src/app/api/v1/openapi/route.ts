import { NextResponse } from "next/server";
import { z } from "zod";
import { DecisionInput, ProposalInput } from "@/lib/editorial/types";
import { ProgressPut } from "@/lib/progress-schema";
import { SCHEMA_VERSION, Statistic } from "@/lib/schema";

const p = (name: string, desc: string, schema: object = { type: "string" }, required = false) => ({ name, in: "query", description: desc, required, schema });
const errorRef = { $ref: "#/components/schemas/Error" };
const resp = (d: string) => ({ "200": { description: d }, "400": { description: "Invalid parameter", content: { "application/json": { schema: errorRef } } }, "404": { description: "Not found", content: { "application/json": { schema: errorRef } } } });
const pathId = (pattern?: string) => ({ name: "id", in: "path", required: true, schema: { type: "string", ...(pattern && { pattern }) } });
/** Responses for signed-in and editor routes: a success line, then any of the shared error statuses. */
const ERRORS: Record<number, string> = { 401: "Not signed in", 403: "Not allowed, or a cross-site request", 404: "Not found", 409: "Conflicts with a newer change", 413: "Body too large", 422: "Body failed validation", 429: "Too many requests", 501: "Accounts are not configured on this server" };
const withErrors = (success: string, codes: number[], status = 200) => Object.fromEntries([[status, { description: success }], ...codes.map((c) => [c, { description: ERRORS[c], content: { "application/json": { schema: errorRef } } }])]);
/** Request bodies come from the Zod schemas the routes validate with. */
const json = (schema: z.ZodType) => ({ required: true, content: { "application/json": { schema: z.toJSONSchema(schema, { io: "input", target: "draft-2020-12" }) } } });
const editor = [{ editorToken: [] }, { editorSession: [] }];
const account = [{ accountSession: [] }];

export function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "AEIA public API", version: "1.0.0", description: `Educational catalog API. Schema ${SCHEMA_VERSION}. Data mode: seed (editorial draft). The catalog is read-only. Editorial routes return 403 unless AEIA_EDITOR_TOKEN is set, and /me routes return 501 unless accounts are configured. Sign-in itself is handled at /api/auth, outside this API.` },
    servers: [{ url: "/api/v1" }],
    components: { securitySchemes: {
      editorToken: { type: "http", scheme: "bearer", description: "AEIA_EDITOR_TOKEN, for scripts that submit proposals." },
      editorSession: { type: "apiKey", in: "cookie", name: "aeia_editor", description: "HttpOnly cookie from POST /editorial/session. Writes must be same-origin." },
      accountSession: { type: "apiKey", in: "cookie", name: "better-auth.session_token", description: "HttpOnly cookie set by GitHub sign-in (prefixed __Secure- over HTTPS). Writes must be same-origin." },
    }, schemas: { Statistic: z.toJSONSchema(Statistic, { target: "draft-2020-12" }), Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: {} }, required: ["code", "message"] } } } } },
    paths: {
      "/taxonomy": { get: { summary: "Layer → domain → subdomain hierarchy and version", responses: resp("Taxonomy") } },
      "/domains/{id}": { get: { summary: "Domain detail", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^O\\d{2}$" } }], responses: resp("Domain") } },
      "/subdomains/{id}": { get: { summary: "Subdomain detail", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^S\\d{2}$" } }], responses: resp("Subdomain") } },
      "/entities": { get: { summary: "Entities with cursor pagination", parameters: [p("kind", "Entity class"), p("domain", "O/S id"), p("region", "ISO2 headquarters"), p("status", "evidence_status"), p("keyword", "Search text"), p("cursor", "Opaque cursor"), p("limit", "1–200", { type: "integer" })], responses: resp("Page of entities") } },
      "/entities/{id}": { get: { summary: "Entity detail, relations and sources", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Entity") } },
      "/graph/neighborhood": { get: { summary: "Bounded neighborhood (depth ≤ 3, limit ≤ 150)", parameters: [p("entity_id", "Center entity; omit for curated overview"), p("depth", "1–3", { type: "integer" }), p("limit", "1–150", { type: "integer" })], responses: resp("Nodes and typed edges") } },
      "/search": { get: { summary: "Search. `mode` in the response says whether results are lexical or hybrid (lexical + semantic), and `note` says why", parameters: [p("mode", "lexical|hybrid. Hybrid needs Postgres, an embeddings server and an index; otherwise results are lexical"), p("q", "Query", { type: "string" }, true), p("type", "layer|domain|subdomain|entity|lesson|glossary"), p("domain", "Filter by O/S id"), p("limit", "1–100", { type: "integer" })], responses: resp("Ranked results") } },
      "/supply-chain": { get: { summary: "Conceptual supply-chain stages, edges, categories", parameters: [p("category", "e.g. gpu, hbm")], responses: resp("Supply chain") } },
      "/map/aggregates": { get: { summary: "Country-level role summaries, and public statistics in `metrics`", parameters: [p("overlay", "materials|semiconductor|hardware|cloud|datacenter|research"), p("period", "Year of the statistics, e.g. 2024")], responses: { ...resp("Regions and statistics"), "200": { description: "Regions and statistics", content: { "application/json": { schema: { type: "object", properties: { regions: { type: "array" }, metrics: { type: "array", items: { $ref: "#/components/schemas/Statistic" } } } } } } } } } },
      "/compare": { get: { summary: "Comparison profiles (2–4)", parameters: [p("ids", "Comma-separated cmp:* or entity ids", { type: "string" }, true)], responses: resp("Comparison") } },
      "/lessons": { get: { summary: "Lessons and learning paths", responses: resp("Lessons") } },
      "/lessons/{id}": { get: { summary: "Lesson content with quiz items (answer keys withheld)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Lesson") } },
      "/quiz/grade": { post: { summary: "Grade a quiz response", requestBody: { content: { "application/json": { schema: { type: "object", properties: { id: { type: "string" }, response: {} }, required: ["id", "response"] } } } }, responses: resp("Grade") } },
      "/me": {
        get: { summary: "The signed-in user", security: account, responses: withErrors("User", [401, 429, 501]) },
        delete: { summary: "Permanently delete the account and its data", security: account, requestBody: json(z.object({ confirm: z.literal("delete my account") })), responses: withErrors("Deleted", [401, 403, 422, 429, 501]) },
      },
      "/me/progress": {
        get: { summary: "The signed-in user's saved progress and its revision", security: account, responses: withErrors("Progress", [401, 429, 501]) },
        put: { summary: "Save progress. `merge` combines both copies without losing either; `replace` needs the current base_revision", security: account, requestBody: json(ProgressPut), responses: withErrors("Saved progress", [401, 403, 409, 413, 422, 429, 501]) },
      },
      "/me/export": { get: { summary: "Download everything stored for the signed-in user", security: account, responses: withErrors("JSON file", [401, 429, 501]) } },
      "/glossary": { get: { summary: "Glossary terms", responses: resp("Glossary") } },
      "/timeline": { get: { summary: "Timeline events", responses: resp("Timeline") } },
      "/openapi": { get: { summary: "This document", responses: { "200": { description: "OpenAPI 3.1" } } } },
      "/sources/{id}": { get: { summary: "Source metadata and citing records", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: resp("Source") } },
      "/updates": { get: { summary: "Dated editorial releases and recorded ingestion runs", responses: resp("Updates") } },
      "/labs/{id}/run": { post: { summary: "Run an educational simulation with bounded parameters", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", enum: ["energy", "compute", "supply", "adoption", "throughput", "network"] } }], responses: { ...resp("Result"), "422": { description: "Parameters out of bounds" } } } },
      "/modules": { get: { summary: "20 intelligence modules with evidence coverage", responses: resp("Modules") } },
      "/export": { get: { summary: "Export catalog", parameters: [p("format", "json|csv|jsonld"), p("kind", "entities|assertions|taxonomy (csv)")], responses: resp("File") } },
      "/editorial/session": {
        post: { summary: "Exchange the editor token for a session cookie", requestBody: json(z.object({ token: z.string(), reviewer: z.string().min(2).max(80) })), responses: withErrors("Signed in", [403, 422, 429]) },
        delete: { summary: "Sign out", security: [{ editorSession: [] }], responses: withErrors("Signed out", [403]) },
      },
      "/editorial/proposals": {
        get: { summary: "List proposals", security: editor, responses: withErrors("Proposals", [403, 429]) },
        post: { summary: "Submit a proposal for human review. It is never published automatically", security: editor, requestBody: json(ProposalInput), responses: withErrors("Queued", [403, 413, 422, 429], 201) },
      },
      "/editorial/proposals/{id}/decision": { post: { summary: "Approve or reject, with a reason. Approval stores a git patch for a person to merge", security: [{ editorSession: [] }], parameters: [pathId("^prop-[0-9a-f-]{36}$")], requestBody: json(DecisionInput), responses: withErrors("Decided proposal", [403, 404, 409, 422, 429]) } },
      "/editorial/proposals/{id}/patch": { get: { summary: "Download the patch of an approved proposal", security: editor, parameters: [pathId("^prop-[0-9a-f-]{36}$")], responses: withErrors("Git patch (text)", [403, 404, 429]) } },
    },
  });
}
