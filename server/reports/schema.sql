CREATE TABLE reports (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('bug','idea','other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 4000),
  email text CHECK (char_length(email) <= 254),
  system text CHECK (char_length(system) <= 100),
  app_version text CHECK (char_length(app_version) <= 30),
  sender_hash text NOT NULL,
  status text NOT NULL DEFAULT 'new'
);
CREATE TABLE report_images (
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  position int NOT NULL,
  object_key text NOT NULL,
  content_type text NOT NULL,
  bytes int NOT NULL,
  PRIMARY KEY (report_id, position)
);
CREATE INDEX reports_sender_recent ON reports (sender_hash, created_at);
CREATE INDEX reports_recent ON reports (created_at);
