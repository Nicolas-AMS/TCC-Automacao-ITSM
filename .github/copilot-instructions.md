# Instruções para agentes neste repositório

Este projeto é um TCC de Service Desk/ITSM em português. Preserve o objetivo acadêmico e faça mudanças pequenas, completas e compatíveis com o estado atual da aplicação.

## Visão geral

- `frontend/`: páginas HTML, CSS e JavaScript puro. A interface é servida pelo Express a partir da raiz do projeto.
- `backend/`: API REST em Node.js/Express.
  - `routes/`: declara endpoints e middleware.
  - `controllers/`: valida entrada e coordena chamadas ao banco/serviços.
  - `services/`: integrações e lógica de negócio.
  - `middleware/`: autenticação JWT e tratamento de erros.
  - `database/`: pool MySQL, schema, seed e migrações.
- `agente/`: coletor local em Python para Windows.
- `ia/`: prompt e base de conhecimento usados pelo `backend/services/iaService.js`.
- `docs/`: arquitetura, API, banco de dados, requisitos e testes.
- `instalador/`: construção do instalador/cliente do agente no Windows.

Leia `README.md`, `docs/arquitetura.md` e `docs/api.md` antes de alterar fluxos existentes.

## Regras gerais

- Mantenha texto e identificadores voltados ao domínio em português, seguindo o estilo já usado.
- Não use nomes de novos frameworks ou substitua a implementação atual sem necessidade: frontend é HTML/CSS/JavaScript puro, backend é Express com CommonJS e banco é MySQL.
- Prefira editar os arquivos diretamente relacionados à mudança. Não reorganize a estrutura nem faça refatorações amplas não solicitadas.
- O diretório pode conter alterações locais não confirmadas. Antes de editar, examine o arquivo e preserve mudanças existentes não relacionadas.
- Nunca registre `.env`, tokens, senhas, hashes de credenciais ou arquivos de configuração do agente.
- Use `.env.example` como referência para variáveis. Não coloque valores reais em código ou testes.
- Preserve o comportamento demonstrativo e os modos simulados: sem `IA_API_KEY` a IA deve continuar simulada; sem `ITSM_API_URL` o ITSM deve continuar devolvendo um resultado simulado.

## Backend

- Use CommonJS (`require`, `module.exports`) em `backend/`, exceto quando uma biblioteca exigir outra forma.
- Preserve o fluxo por camadas: rota → controller → service/pool MySQL.
- Rotas autenticadas usam `authMiddleware`; o usuário autenticado fica em `req.usuario.id`.
- A API responde JSON e usa mensagens de erro em português no formato `{ mensagem }`.
- Passe parâmetros SQL com placeholders `?`; nunca concatene entrada do usuário em SQL.
- Use transações via `db.getConnection()` para operações que alteram mais de uma tabela.
- Ao criar ou atualizar entidades, libere a conexão em `finally` e registre rollback apenas quando uma transação estiver ativa.
- Respeite a propriedade dos dados: chamados são consultados pelo `numero_usuario` e pelo `usuario_id`, nunca apenas pelo número mostrado ao usuário.
- A numeração visível dos chamados é independente por usuário (`numero_usuario`). O ID interno autoincrementado do banco não deve ser exposto como número do chamado.
- Não confie em IDs enviados pelo agente. A coleta é associada ao chamado da fila pelo `coleta_id` e validada pelo usuário/dispositivo vinculado.
- Proteja credenciais do agente: armazene somente hashes SHA-256 no banco e aceite o token em `Authorization: Bearer ...`.
- Mantenha migrations compatíveis com bancos existentes. Quando o schema mudar, atualize `backend/database/schema.sql`, adicione uma migration em `backend/database/migrations/` quando necessário e documente a aplicação em `docs/banco-de-dados.md`/`README.md`.

## Frontend

- Mantenha JavaScript compatível com navegador e sem etapa de build.
- Centralize chamadas HTTP em `frontend/js/api.js`.
- Use `api.get`, `api.post` e `api.patch` e preserve o tratamento de 401/jwt e as mensagens vindas de `mensagem`.
- Páginas relacionadas devem usar os seletores e convenções já existentes, incluindo feedback acessível com `role="status"`/`aria-live` quando apropriado.
- Não introduza persistência real onde a documentação define dados simulados ou apenas em memória.
- Atualize português e inglês somente nas partes já existentes; não traduza automaticamente textos fora do fluxo solicitado.

## IA e integrações

- Mantenha chamadas externas encapsuladas em `backend/services/iaService.js` e `backend/services/itsmService.js`.
- Não execute chamadas externas reais em testes unitários. Use mocks dos métodos do service.
- Use timeouts e tratamento de resposta previsível em integrações HTTP.
- A análise de hardware é triagem por limites já documentados (CPU 90%, RAM/disco 80%). Não a apresente como diagnóstico definitivo.
- Procedimentos da IA devem ser seguros e compatíveis com suporte técnico; mantenha a base de conhecimento em `ia/base_conhecimento.json`.

## Agente Python

- O agente roda no Windows, mas os testes locais podem executá-lo em Linux; preserve compatibilidade com Windows e execução direta como script.
- Use `psutil` e `requests` já declarados em `agente/requirements.txt`.
- Mantenha a separação entre coleta (`agente/coleta/`) e envio/polling (`agente/envio.py`).
- Preserve os formatos JSON esperados por `dadosTecnicosValidos`: `cpu`, `ram`, `disco`, `rede` e `sistema` são objetos; `processos` é um array.
- Não registre ou envie o token de vínculo em logs ou arquivos versionados.
- Caminhos locais devem considerar `LOCALAPPDATA`/`APPDATA` no Windows e continuar com o fallback atual em outros sistemas.

## Banco de dados

- Schema principal: `backend/database/schema.sql`.
- Migrações existentes ficam em `backend/database/migrations/`.
- `docker-compose.yml` inicia MySQL 8.0 e aplica o schema na criação inicial do volume.
- Para validar migração em banco existente, use o banco e os comandos documentados em `docs/banco-de-dados.md`.

## Testes

- Os testes JavaScript usam `node:test` e `node:assert/strict`; não adicione Jest/Supertest nem outro runner sem necessidade.
- Os testes mockam o pool MySQL e as integrações para não exigir banco ou rede.
- Os testes do frontend usam `node:test` com `vm`/`fs` para executar scripts estáticos.
- Os testes Python usam `unittest`/`pytest` no módulo `agente`.

Execute o menor conjunto relevante:

```bash
# Todos os testes JavaScript
node --test backend/tests/*.test.js frontend/tests/*.test.js

# Teste específico
node --test backend/tests/chamadoController.test.js

# Testes Python
python -m unittest agente/tests/test_monitor.py
```

Se o pacote estiver disponível, `python -m pytest` também pode executar os testes Python.

Antes de concluir uma alteração de backend/frontend, execute pelo menos o teste relacionado e o comando completo de testes JavaScript quando viável. Para coleta/Windows, execute o teste Python relevante.

## Execução local

```bash
docker compose up -d
npm install
npm run dev
```

- Configure `.env` a partir de `.env.example`; não use o arquivo `.env` versionado em produção.
- Crie o banco pelo schema ou pelo volume Docker na primeira inicialização.
- Backend e frontend local são servidos em `http://localhost:3000`.

## Finalização

- Resuma o que mudou e os arquivos principais afetados.
- Informe os testes executados e o resultado.
- Informe limitações ou integrações não configuradas, como MySQL, IA ou ServiceNow.
- Não afirme que validou um fluxo externo se ele não foi executado.
