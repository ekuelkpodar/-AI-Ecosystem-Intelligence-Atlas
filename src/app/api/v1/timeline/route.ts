import { ok } from "@/lib/api";
import { repo } from "@/lib/data/repository";
export function GET() { return ok({ events: repo().timeline() }, { cache: "static" }); }
