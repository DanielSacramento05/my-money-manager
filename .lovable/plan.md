# Mostrar versões do frontend e backend

## Objetivo
Adicionar no canto inferior esquerdo um indicador discreto com as versões atuais do frontend e do backend.

## Alterações
- Definir uma versão inicial semântica para o frontend e expô-la à aplicação durante a compilação.
- Definir uma versão inicial para o backend e criar um endpoint público da API que devolve essa versão.
- Consultar a versão do backend no frontend e apresentar ambas no canto inferior esquerdo, com estado indisponível se a API não responder.
- Registar a regra do projeto: alterações futuras devem atualizar a versão relevante conforme o impacto.

## Regra de versionamento
- **Patch** (`1.0.x`): correções e pequenos ajustes sem novas funcionalidades.
- **Minor** (`1.x.0`): novas funcionalidades compatíveis.
- **Major** (`x.0.0`): alterações incompatíveis ou reestruturações profundas.
- Atualizar apenas frontend, apenas backend, ou ambos consoante os ficheiros e o comportamento alterados.

## Verificação
- Confirmar que a API devolve a versão esperada.
- Confirmar que as duas versões aparecem corretamente em ecrãs desktop e mobile.
- Confirmar que a aplicação continua sem erros de compilação.
