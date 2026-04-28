-- Category rules: pattern -> category mapping (auto-learned + manual)
CREATE TABLE IF NOT EXISTS category_rules (
    id VARCHAR(36) PRIMARY KEY,
    pattern VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    is_manual BOOLEAN DEFAULT FALSE,
    UNIQUE KEY uniq_pattern (pattern)
);

-- Credit payments: history of paid installments per credit
CREATE TABLE IF NOT EXISTS credit_payments (
    id VARCHAR(36) PRIMARY KEY,
    credit_id VARCHAR(36) NOT NULL,
    amount FLOAT NOT NULL,
    date VARCHAR(20) NOT NULL,
    note VARCHAR(255),
    FOREIGN KEY (credit_id) REFERENCES credits(id) ON DELETE CASCADE
);
