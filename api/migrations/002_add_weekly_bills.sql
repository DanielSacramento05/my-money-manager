-- Migration: Add weekly bill support (weekly_amount, day_of_week, balance)
-- Run this against the existing database

ALTER TABLE bills ADD COLUMN weekly_amount FLOAT;
ALTER TABLE bills ADD COLUMN day_of_week INTEGER;
ALTER TABLE bills ADD COLUMN balance FLOAT DEFAULT 0;

-- Make payment_day nullable (for weekly bills that don't use it)
-- SQLite doesn't support ALTER COLUMN, so this is only needed for PostgreSQL:
-- ALTER TABLE bills ALTER COLUMN payment_day DROP NOT NULL;
