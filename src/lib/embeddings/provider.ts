/**
 * Embedding providers turn text into vectors for semantic search. None ships with the app and there is no
 * stand-in: without a configured provider, search is lexical and says so.
 */
import { z } from "zod";

export interface EmbeddingProvider {
  /** Stored with every vector. Vectors from different models are never compared. */
  model: string;
  embed(texts: string[], signal?: AbortSignal): Promise<number[][]>;
}

const Response = z.object({ data: z.array(z.object({ index: z.number().int(), embedding: z.array(z.number()).min(1) })) });

/** Any server with an OpenAI-style POST /embeddings endpoint, including self-hosted ones. */
export class HttpEmbeddingProvider implements EmbeddingProvider {
  constructor(private url: string, readonly model: string, private apiKey?: string) {}
  async embed(texts: string[], signal?: AbortSignal) {
    const res = await fetch(this.url, {
      method: "POST", signal: signal ?? AbortSignal.timeout(60_000),
      headers: { "Content-Type": "application/json", ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}) },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!res.ok) throw new Error(`embedding provider returned HTTP ${res.status}`);
    const { data } = Response.parse(await res.json());
    if (data.length !== texts.length) throw new Error("embedding provider returned the wrong number of vectors");
    return data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }
}

/** Configured by the operator only; the address never comes from a request. */
export function embeddingProvider(): EmbeddingProvider | null {
  const { AEIA_EMBEDDINGS_URL: url, AEIA_EMBEDDINGS_MODEL: model, AEIA_EMBEDDINGS_API_KEY: key } = process.env;
  return url && model ? new HttpEmbeddingProvider(url, model, key) : null;
}
