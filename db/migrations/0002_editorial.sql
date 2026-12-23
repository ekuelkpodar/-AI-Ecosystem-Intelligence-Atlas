CREATE TABLE editorial_proposals (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL,
  doc json NOT NULL
);
-- One row per proposal: the primary key is what makes a decision final.
CREATE TABLE editorial_decisions (
  proposal_id text PRIMARY KEY REFERENCES editorial_proposals(id),
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  reviewer text NOT NULL,
  reason text NOT NULL,
  decided_at timestamptz NOT NULL,
  patch text
);
CREATE TABLE editorial_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL,
  allowed boolean NOT NULL,
  reviewer text,
  proposal_id text,
  detail text
);
