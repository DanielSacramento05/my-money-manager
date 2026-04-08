-- Migration: Add missing columns to bills table (MySQL)
-- Run: mysql -u root -p your_database < api/migrations/002_add_weekly_bills.sql

ALTER TABLE bills ADD COLUMN payment_month INTEGER NULL;
ALTER TABLE bills ADD COLUMN annual_amount FLOAT NULL;
ALTER TABLE bills ADD COLUMN weekly_amount FLOAT NULL;
ALTER TABLE bills ADD COLUMN day_of_week INTEGER NULL;
ALTER TABLE bills ADD COLUMN balance FLOAT NULL DEFAULT 0;
ALTER TABLE bills MODIFY COLUMN payment_day INTEGER NULL;
