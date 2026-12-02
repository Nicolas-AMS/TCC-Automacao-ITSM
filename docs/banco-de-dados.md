# Banco de Dados

```
usuarios
   │
   └── chamados
          ├── conversas_ia
          ├── dados_tecnicos
          ├── coletas_hardware
          ├── diagnosticos
          ├── relatorios
          └── historico_chamado

categorias (tabela auxiliar)

solicitacoes_contato (mensagens enviadas pela página Fale conosco)

agente_vinculos ── agentes_dispositivos ── coletas_hardware
```

Ver o schema completo em `backend/database/schema.sql`.

## Tabelas
- **usuarios** — dados de login.
- **Preferências do usuário** — idioma e tema visual, armazenados na tabela `usuarios`.
- **categorias** — categorias de chamado (Hardware, Software, Rede, etc).
- **chamados** — o chamado em si, com status e prioridade.
- **conversas_ia** — histórico de mensagens trocadas com a IA.
- **dados_tecnicos** — dados coletados pelo agente Python (JSON).
- **agente_vinculos / agentes_dispositivos** — pareamento temporário e credenciais protegidas dos computadores vinculados.
- **coletas_hardware** — fila e estado das análises automáticas associadas aos chamados.
- **diagnosticos** — resultado estruturado do diagnóstico da IA.
- **relatorios** — relatório final gerado para o chamado.
- **historico_chamado** — log persistido de mudanças de status e usuário responsável.
- **solicitacoes_contato** — mensagens públicas recebidas pelo formulário Fale conosco.

Para aplicar a tabela em um banco já existente, execute
`backend/database/migrations/001_solicitacoes_contato.sql`.
Para adicionar idioma e tema a uma instalação existente, execute
`backend/database/migrations/002_preferencias_usuario.sql`.
Para registrar quem alterou o status em uma instalação existente, execute
`backend/database/migrations/003_historico_status_chamado.sql`.
Para atribuir numeração independente aos chamados de cada usuário, execute
`backend/database/migrations/004_numero_chamado_por_usuario.sql`.
Para habilitar o pareamento do agente e a fila automática de análises, execute
`backend/database/migrations/005_coleta_hardware_automatica.sql`.

O ID exibido pela API é local ao usuário: cada conta pode ter seu chamado `1`,
seu chamado `2` e assim por diante. O banco mantém um ID interno global para
relacionar histórico, diagnósticos e demais registros, sem expô-lo na API de
chamados. A migração numera os chamados existentes de cada usuário em ordem de
criação e preserva as relações atuais.

Por exemplo, com o cliente MySQL instalado e o banco `tcc_itsm` configurado:

```sh
mysql -u <usuario> -p tcc_itsm < backend/database/migrations/002_preferencias_usuario.sql
```

Para habilitar o histórico de status em um banco existente:

```sh
mysql -u <usuario> -p tcc_itsm < backend/database/migrations/003_historico_status_chamado.sql
```

Para numerar os chamados de cada usuário em uma instalação existente:

```sh
mysql -u <usuario> -p tcc_itsm < backend/database/migrations/004_numero_chamado_por_usuario.sql
```

Para habilitar o agente automático em uma instalação existente:

```sh
mysql -u <usuario> -p tcc_itsm < backend/database/migrations/005_coleta_hardware_automatica.sql
```

Informe a senha quando solicitado. Se estiver usando uma interface gráfica,
selecione o banco configurado em `DB_NAME` e execute o conteúdo do arquivo de
migração. Essa migração deve ser executada uma única vez em cada banco existente;
ela adiciona as colunas sem apagar os dados dos usuários.

O `schema.sql` inclui essas colunas para instalações novas, mas o MySQL do
`docker-compose.yml` executa o schema apenas quando cria o volume de dados pela
primeira vez. Em volumes já existentes, aplique a migração manualmente.
