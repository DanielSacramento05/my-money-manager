-- Migration: Add weekly bill support + topup history (MySQL)
-- Run: mysql -u root -p your_database < api/migrations/002_add_weekly_bills.sql

ALTER TABLE bills ADD COLUMN payment_month INTEGER NULL;
ALTER TABLE bills ADD COLUMN annual_amount FLOAT NULL;
ALTER TABLE bills ADD COLUMN weekly_amount FLOAT NULL;
ALTER TABLE bills ADD COLUMN day_of_week INTEGER NULL;
ALTER TABLE bills ADD COLUMN balance FLOAT NULL DEFAULT 0;
ALTER TABLE bills MODIFY COLUMN payment_day INTEGER NULL;

CREATE TABLE IF NOT EXISTS bill_topups (
    id VARCHAR(36) PRIMARY KEY,
    bill_id VARCHAR(36) NOT NULL,
    amount FLOAT NOT NULL,
    date VARCHAR(20) NOT NULL,
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
);
