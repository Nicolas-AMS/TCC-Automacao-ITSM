# Endpoints da API

## Autenticação
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/auth/login | Autentica o usuário e retorna um token JWT |
| POST | /api/auth/register | Cadastra um usuário; não exige autenticação |

## Contato
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/contatos | Registra uma mensagem de contato (não exige autenticação) |

## Usuários
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/usuarios | Cria um novo usuário |
| GET | /api/usuarios | Lista usuários (autenticado) |
| GET | /api/usuarios/me | Consulta o perfil do usuário autenticado |
| PATCH | /api/usuarios/me | Atualiza nome e e-mail do usuário autenticado e retorna um novo token JWT |
| GET | /api/usuarios/me/preferencias | Consulta o tema do usuário autenticado |
| PATCH | /api/usuarios/me/preferencias | Salva o tema do usuário autenticado |
| POST | /api/usuarios/me/senha | Altera a senha do usuário autenticado após validar a senha atual |

## Chamados
| Método | Rota | Descrição |
|---|---|---|
| GET | /api/chamados | Lista os chamados do usuário logado (requer token JWT) |
| GET | /api/chamados/:id | Busca um chamado do usuário logado (requer token JWT) |
| GET | /api/chamados/:id/historico | Consulta o histórico de status de um chamado do usuário logado |
| GET | /api/chamados/:id/coleta-hardware | Consulta a coleta associada a um chamado do usuário logado |
| PATCH | /api/chamados/:id/status | Atualiza o status e registra a alteração no histórico |
| POST | /api/chamados | Cria um novo chamado (requer token JWT e envia para o ITSM externo) |

O PATCH de status aceita `Aberto`, `Em andamento` ou `Concluido` no campo `status`.
Chamados de outros usuários não podem ser consultados nem atualizados.

Ao criar um chamado, o backend registra uma coleta de hardware pendente para o
agente vinculado à conta. Quando o agente está em execução, ele coleta CPU,
RAM, disco, rede, sistema operacional e processos. A análise inicial sinaliza
CPU a partir de 90% e RAM/disco a partir de 80%; esses limites servem apenas
para triagem e não substituem um diagnóstico profissional. Sem agente ativo,
a coleta permanece pendente.

O backend também envia os campos para a Table API de incidentes do ServiceNow
quando `ITSM_API_URL` e `ITSM_API_TOKEN` estão configurados.
O `sys_id` externo fica associado ao chamado local e o número do incidente é
devolvido na resposta. Sem URL, a integração continua em modo simulado para
desenvolvimento. Atualizações de status ainda afetam apenas o sistema local.

## Diagnóstico
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/diagnostico | Envia uma mensagem autenticada e recebe a próxima pergunta ou o diagnóstico final da IA |

O corpo de `/api/diagnostico` pode informar `chamadoId`, o número visível do
chamado criado pela conta. Nesse caso, o backend consulta os dados técnicos
mais recentes associados ao chamado, inclui a triagem inicial no contexto da
IA e persiste conversa, diagnóstico e relatório ao finalizar.

## Agente
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/agente/parear | Gera código temporário de pareamento (requer token JWT) |
| POST | /api/agente/vincular | Vincula o agente pelo código temporário de uso único |
| GET | /api/agente/dispositivos | Lista os dispositivos vinculados (requer token JWT) |
| GET | /api/agente/proxima | Agente autenticado busca uma coleta pendente |
| POST | /api/agente/coletas/:id | Agente autenticado envia dados ou erro da coleta |

Para parear, a experiência final do usuário deve ocorrer por meio de um
cliente instalado no Windows, sem exigir Bash ou execução manual no terminal.
No fluxo ideal, o usuário baixa o instalador do agente, instala o cliente no
computador e, na primeira execução, realiza o vínculo com a conta em
**Configurações > Análise automática do computador**.

Em ambiente de desenvolvimento, ainda é possível testar manualmente:

```powershell
pip install -r agente/requirements.txt
python agente\monitor.py --vincular <codigo> --backend http://localhost:3000/api
python agente\monitor.py
```

O código expira em 10 minutos e só pode ser usado uma vez. A credencial do
dispositivo fica no perfil local do Windows; não compartilhe o arquivo de
configuração. O cliente deve permanecer ativo em segundo plano para atender
novas coletas, sem depender de um terminal aberto pelo usuário.
