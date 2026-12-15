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
  step TEXT NOT NULL,         -- land | ad_cta_photo | ad_cta_design | photo_loaded | own_photo | sample_photo | design | background | settings | preview | sample_pdf | buy_single | buy_bundle | to_checkout | paid | kit_* 
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, src, step)
);

-- Physical kit orders (only with VITE_KITS_ENABLED + R2 binding KITS). The
-- customer's address lives in Stripe; here only what the owner needs to order
-- the kit. Images in R2 (orders/<id>/print.jpg, box.jpg) are deleted after 60 days.
CREATE TABLE IF NOT EXISTS kit_orders (
  id TEXT PRIMARY KEY,        -- PP-XXXXXXXX
  created TEXT NOT NULL,      -- datetime('now') UTC
  kit TEXT NOT NULL,          -- diamond | pbn
  country TEXT NOT NULL,      -- MX | CA | US
  orient TEXT NOT NULL,       -- v | h
  lang TEXT NOT NULL,         -- en | es | fr
  session_id TEXT,            -- Stripe Checkout Session
  status TEXT NOT NULL,       -- new | paid | ordered | shipped | delivered | problem
  printkk TEXT,               -- PrintKK order number
  tracking TEXT,
  files_deleted INTEGER NOT NULL DEFAULT 0,
  updated TEXT
);
