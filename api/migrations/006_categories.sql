-- Categories: user-managed list for expenses and extra income
-- Existing transactions/extras store category as string (name/slug), so this
-- table does NOT affect existing data. Deleting a category here does not
-- change historic records.

CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'expense' | 'income'
    UNIQUE KEY uniq_name_type (name, type)
);

-- Seed with current categories used in the app
INSERT IGNORE INTO categories (id, name, type) VALUES
  (UUID(), 'Casa', 'expense'),
  (UUID(), 'Contas Fixas', 'expense'),
  (UUID(), 'Subscrições', 'expense'),
  (UUID(), 'Créditos', 'expense'),
  (UUID(), 'Jantar Fora', 'expense'),
  (UUID(), 'Lazer', 'expense'),
  (UUID(), 'Supermercado', 'expense'),
  (UUID(), 'Transportes', 'expense'),
  (UUID(), 'Saúde', 'expense'),
  (UUID(), 'Roupa', 'expense'),
  (UUID(), 'Educação', 'expense'),
  (UUID(), 'Viagens', 'expense'),
  (UUID(), 'Outros', 'expense'),
  (UUID(), 'Devolução IRS', 'income'),
  (UUID(), 'Presente', 'income'),
  (UUID(), 'Subsídio', 'income'),
  (UUID(), 'Bónus', 'income'),
  (UUID(), 'Outro', 'income');
