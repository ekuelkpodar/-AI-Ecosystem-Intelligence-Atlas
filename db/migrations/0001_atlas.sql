-- Catalog tables. `doc` holds the whole record exactly as in the seed file and is parsed with the same Zod schemas
-- on load; json (not jsonb) keeps key order, which some records use for display. The other columns exist for keys,
-- integrity and ad-hoc queries.
CREATE TABLE sources (
  id text PRIMARY KEY,
  position integer NOT NULL,
  doc json NOT NULL
);
CREATE TABLE entities (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  kind text NOT NULL,
  evidence_status text NOT NULL,
  position integer NOT NULL,
  doc json NOT NULL
);
CREATE TABLE assertions (
  id text PRIMARY KEY,
  subject_id text NOT NULL REFERENCES entities(id) DEFERRABLE INITIALLY DEFERRED,
  predicate text NOT NULL,
  object_id text NOT NULL REFERENCES entities(id) DEFERRABLE INITIALLY DEFERRED,
  evidence_status text NOT NULL,
  position integer NOT NULL,
  doc json NOT NULL
);
CREATE INDEX assertions_subject ON assertions (subject_id);
CREATE INDEX assertions_object ON assertions (object_id);
-- Everything else: taxonomy, learning content and atlas datasets.
CREATE TABLE documents (
  collection text NOT NULL,
  id text NOT NULL,
  position integer NOT NULL,
  doc json NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE TABLE dataset (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  content_hash text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);
