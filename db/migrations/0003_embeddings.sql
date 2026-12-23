CREATE EXTENSION IF NOT EXISTS vector;
-- A few hundred rows, so an exact scan is fast and needs no index. The column has no fixed dimension because
-- that depends on the configured model; every query filters on model.
CREATE TABLE search_embeddings (
  model text NOT NULL,
  type text NOT NULL,
  id text NOT NULL,
  content_hash text NOT NULL,
  embedding vector NOT NULL,
  PRIMARY KEY (model, type, id)
);
