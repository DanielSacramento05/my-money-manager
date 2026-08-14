-- Migration: category rules learn the import destination (MySQL)
-- Run: mysql -u root -p financas_pt < api/migrations/007_category_rule_targets.sql

ALTER TABLE category_rules ADD COLUMN target_type VARCHAR(20) NOT NULL DEFAULT 'expense';
ALTER TABLE category_rules ADD COLUMN target_id VARCHAR(100) NULL;

-- Existing rules stay as variable expenses
UPDATE category_rules SET target_type = 'expense' WHERE target_type IS NULL OR target_type = '';
