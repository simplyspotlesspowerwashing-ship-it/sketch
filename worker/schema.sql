-- One row per pack, week, card and answer: how many mayors chose it.
CREATE TABLE IF NOT EXISTS votes (
  pack TEXT NOT NULL,
  week TEXT NOT NULL,
  card TEXT NOT NULL,
  dir  TEXT NOT NULL CHECK (dir IN ('left', 'right')),
  n    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (pack, week, card, dir)
);

-- Daily visitor counts: one row per date, counter and key. No IDs: 'cohort' rows are keyed by the date of a visitor's
-- first visit, so next-day return = visitors today whose first visit was yesterday / new visitors yesterday.
CREATE TABLE IF NOT EXISTS daily (
  day  TEXT NOT NULL,
  name TEXT NOT NULL,
  k    TEXT NOT NULL,
  n    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name, k)
);
