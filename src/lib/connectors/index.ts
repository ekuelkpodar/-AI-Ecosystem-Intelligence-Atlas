import { arxivConnector } from "./arxiv";
import { huggingFaceConnector } from "./huggingface";
import { openAlexConnector } from "./openalex";
import { secEdgarConnector } from "./sec-edgar";
import type { Connector } from "./types";

export const CONNECTORS: Record<string, Connector> = Object.fromEntries(
  [openAlexConnector, arxivConnector, huggingFaceConnector, secEdgarConnector].map((c) => [c.meta.id, c]),
);
