-- D1 schema for anonymous catalog statistics (run once):
--   npx wrangler d1 execute photopattern-stats --remote --file=functions/schema.sql
CREATE TABLE IF NOT EXISTS design_daily (
  design_id TEXT NOT NULL,
  day TEXT NOT NULL,          -- YYYY-MM-DD (UTC)
  event TEXT NOT NULL,        -- select | purchase | like
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (design_id, day, event)
);

-- Anonymous funnel counters: visits reaching each step of the tool, per day and source.
CREATE TABLE IF NOT EXISTS funnel_daily (
  day TEXT NOT NULL,          -- YYYY-MM-DD (UTC)
  src TEXT NOT NULL,          -- ad | google | other
  step TEXT NOT NULL,         -- land | ad_cta_photo | ad_cta_design | photo_loaded | own_photo | sample_photo | design | background | settings | preview | sample_pdf | buy_single | buy_bundle | to_checkout | paid
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, src, step)
);
