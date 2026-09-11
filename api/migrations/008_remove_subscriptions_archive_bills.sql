-- 008: remover subscrições e arquivar contas fixas em vez de eliminar
DROP TABLE IF EXISTS subscriptions;

ALTER TABLE bills ADD COLUMN archived BOOLEAN NOT NULL DEFAULT 0;
