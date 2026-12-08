CREATE TABLE drops (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  open_until INTEGER
);
CREATE INDEX drops_expires_at ON drops (expires_at);

CREATE TABLE items (
  id TEXT PRIMARY KEY,
  drop_id TEXT NOT NULL REFERENCES drops (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('file', 'text')),
  filename TEXT,
  mime_type TEXT,
  size INTEGER NOT NULL,
  r2_key TEXT,
  content TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX items_drop_id ON items (drop_id);
