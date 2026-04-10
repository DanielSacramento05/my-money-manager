-- Salaries table
CREATE TABLE IF NOT EXISTS salaries (
    id VARCHAR(36) PRIMARY KEY,
    source VARCHAR(255) NOT NULL,
    amount FLOAT NOT NULL,
    net_amount FLOAT,
    date VARCHAR(20) NOT NULL
);

-- Extra income table
CREATE TABLE IF NOT EXISTS extra_income (
    id VARCHAR(36) PRIMARY KEY,
    description VARCHAR(255) NOT NULL,
    amount FLOAT NOT NULL,
    category VARCHAR(100) NOT NULL,
    date VARCHAR(20) NOT NULL
);
