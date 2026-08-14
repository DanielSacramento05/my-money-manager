# Importação inteligente: contas fixas e rendimentos automáticos

Hoje o extrato importado só cria despesas variáveis (linhas negativas). Tudo o resto — ordenados, extras, e o valor mensal de cada conta fixa — é escrito à mão. A ideia é o extrato passar a alimentar as três áreas.

## 1. Um só importador para tudo

O diálogo de importação deixa de ignorar linhas positivas e passa a classificar cada movimento em quatro destinos:

- **Despesa variável** (como hoje)
- **Conta fixa** — cria o pagamento do mês na conta correspondente (EDP, água, internet...)
- **Ordenado** — valor positivo associado a uma pessoa (Daniel / Iara)
- **Rendimento extra** — reembolso IRS, prendas, subsídios
- **Ignorar** — transferências internas, movimentos entre contas próprias

Cada linha mostra o destino sugerido num seletor, editável antes de confirmar.

## 2. Aprendizagem por descrição (alargada)

O sistema de regras que já memoriza categorias passa a memorizar também o **destino**. Depois de dizer uma vez que "EDP COMERCIAL" é a conta fixa "Luz" e que "VENC. EMPRESA X" é o ordenado da Iara, as importações seguintes preenchem sozinhas.

## 3. Contas fixas com valor real

- Ao importar, o pagamento entra na conta fixa com o valor real do banco e o mês correto — sem digitar.
- Deteta se já existe pagamento desse mês (não duplica).
- Alerta visual quando uma conta fixa não teve pagamento detetado no mês, ou quando o valor se desvia muito da média (ex.: +30%).

## 4. Outras melhorias de entrada de dados

- **Duplicados**: já existe para despesas, alargar a ordenados/extras/contas fixas.
- **Subscrições**: sugerir a partir de débitos recorrentes com valor igual todos os meses (Netflix, Spotify) — botão "criar subscrição".
- **Créditos**: reconhecer a prestação mensal no extrato e registar o pagamento automaticamente.
- **Formulários**: valor e data pré-preenchidos, categoria sugerida pela descrição enquanto se escreve.

## Detalhes técnicos

- `category_rules` ganha colunas `target_type` (`expense` | `bill` | `salary` | `extra` | `ignore`) e `target_id` (id da conta fixa / pessoa) — migração `007_*.sql`, retrocompatível (regras atuais ficam `expense`).
- `CSVImportDialog.tsx` deixa de filtrar `amount < 0`; ganha uma coluna "Destino" por linha e envia cada grupo para o endpoint certo (`/transactions`, `/bills/:id/payments`, `/income/salaries`, `/income/extras`).
- Novo endpoint `POST /api/import/preview` opcional para classificação no servidor; alternativa é manter tudo no cliente usando `categoryRules.match` alargado.
- Deteção de duplicados por (data, descrição, montante) reutilizada nos novos destinos.
- Recorrências e desvios calculados no cliente a partir dos dados já carregados em `useFinanceData`.

## Sugestão de faseamento

1. Regras com destino + importação para contas fixas e rendimentos (maior ganho).
2. Alertas de conta fixa em falta / valor anómalo.
3. Sugestões de subscrições e prestações de crédito.
