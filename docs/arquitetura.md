# Arquitetura do Sistema

```
Usuário → Frontend (HTML/CSS/JS) → Backend (Node.js/Express)
                                        ├── IA (diagnóstico)
                                        ├── MySQL (persistência)
                                        └── Fila de coleta de hardware
                                                 ↓ agente autenticado
                                      Agente Python no computador do usuário
                                                 ↓
                                    Análise técnica → Relatório → API ITSM
```

## Camadas do backend
- **routes/** — define os endpoints da API.
- **controllers/** — recebem a requisição, validam e delegam para os services.
- **services/** — contêm a lógica de negócio (IA, diagnóstico, integração ITSM).
- **middleware/** — autenticação (JWT) e tratamento de erros.
- **database/** — conexão MySQL e scripts SQL (schema e seed).

## Coleta automática de hardware
Ao criar um chamado, o backend registra uma coleta pendente associada ao ID
interno do chamado e ao usuário. Um agente Windows pareado consulta a fila com
uma credencial de dispositivo, coleta CPU, RAM, disco, rede, sistema e
processos e envia o resultado. O backend valida o vínculo do agente e associa
os dados ao chamado da fila, sem aceitar um ID de chamado indicado pelo
agente. A interface mostra o estado da coleta e a análise inicial de uso.

## Módulo de IA (`ia/`)
Fica separado do backend para isolar prompts, regras e base de conhecimento
da lógica de comunicação HTTP. `backend/services/iaService.js` é quem
efetivamente chama a API de IA usando o que está definido aqui.

## Agente Python (`agente/`)
Roda na máquina do usuário, coleta CPU, RAM, disco, rede, dados do sistema
e processos, e envia para o backend via `envio.py`.
