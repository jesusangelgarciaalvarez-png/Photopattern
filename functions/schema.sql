-- D1 schema for anonymous catalog statistics (run once):
--   npx wrangler d1 execute photopattern-stats --remote --file=functions/schema.sql
CREATE TABLE IF NOT EXISTS design_daily (
  design_id TEXT NOT NULL,
  day TEXT NOT NULL,          -- YYYY-MM-DD (UTC)
  event TEXT NOT NULL,        -- select | purchase | like
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (design_id, day, event)
);
