import { ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";
export function GET() { return ok({ glossary: repo().glossary() }, { cache: "static" }); }
