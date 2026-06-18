CREATE TABLE links (
  id uuid PRIMARY KEY,
  code varchar(16) NOT NULL,
  original_url text NOT NULL,
  normalized_url text NOT NULL,
  visit_count bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT links_code_unique UNIQUE (code),
  CONSTRAINT links_normalized_url_unique UNIQUE (normalized_url),
  CONSTRAINT links_code_format CHECK (code ~ '^[A-Za-z0-9_-]+$'),
  CONSTRAINT links_visit_count_nonnegative CHECK (visit_count >= 0)
);

CREATE INDEX links_created_at_index ON links (created_at DESC, id DESC);
