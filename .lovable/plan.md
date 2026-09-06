# Corrigir importação de contas fixas e créditos

## Alterações
- Ao escolher **Conta Fixa** ou **Crédito** na importação, deixar o destino específico vazio e exigir a escolha no respetivo dropdown; nunca selecionar automaticamente a primeira opção.
- Mostrar o dropdown mesmo quando o movimento foi inicialmente identificado como duplicado, para permitir corrigir o destino antes da importação.
- Memorizar a descrição juntamente com a conta fixa ou crédito escolhido, para que futuras importações associem automaticamente ao destino correto.
- Importar contas fixas e créditos apenas como pagamentos nos respetivos registos, sem os criar também como despesas variáveis.
- Excluir das listas, totais e gráficos de despesas quaisquer transações antigas categorizadas como **Contas Fixas** ou **Créditos**, evitando dupla contagem.

## Verificação
- Confirmar que a escolha de Conta Fixa mostra uma lista sem valor predefinido.
- Confirmar que uma regra aprendida recupera a conta/crédito correto, sem cair na primeira conta.
- Confirmar que contas fixas e créditos não aparecem na página de Despesas.
- Executar os testes disponíveis e validar a interface no navegador.
