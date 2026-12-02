# Requisitos do Sistema

## Requisitos funcionais
- RF01: O usuário deve conseguir se autenticar no sistema.
- RF02: O usuário deve conseguir abrir um novo chamado descrevendo o problema.
- RF03: O sistema deve conduzir uma conversa de diagnóstico assistida por IA.
- RF04: O agente Python deve coletar dados técnicos da máquina do usuário.
- RF05: O sistema deve gerar um relatório de diagnóstico (categoria, prioridade, causas, soluções).
- RF06: O sistema deve integrar com uma plataforma ITSM externa para criação do ticket final.
- RF07: O usuário deve conseguir consultar seus chamados e o status de cada um.
- RF08: Visitantes devem acessar uma página pública demonstrativa com informações sobre o projeto, sem acesso às telas da área autenticada.
- RF09: Após o login, o usuário deve iniciar no dashboard e poder consultar seus chamados.
- RF10: Ao criar um chamado, o sistema deve solicitar a coleta automática de hardware pelo agente pareado do usuário e apresentar o estado e a análise inicial.

## Requisitos não funcionais
- RNF01: A comunicação entre frontend e backend deve ser via API REST.
- RNF02: As senhas devem ser armazenadas com hash (bcrypt).
- RNF03: A autenticação deve usar JWT.
- RNF04: O sistema deve funcionar em ambiente local para fins de demonstração do TCC.
- RNF05: A coleta deve ser vinculada à conta por código temporário, e os dados só podem ser associados aos chamados dessa conta.

## Cobertura demonstrativa do escopo de Service Desk

A página `frontend/central.html` oferece um protótipo interativo para demonstrar parcialmente os oito grupos de funcionalidades descritos no escopo:

| Grupo | Demonstração disponível | Limite atual |
|---|---|---|
| Coleta de hardware | Agente pareado consulta a fila, coleta CPU, RAM, disco, rede, sistema e processos; o backend sinaliza níveis de uso definidos | O agente Windows precisa estar instalado e ativo; a análise é uma triagem por limiares, não um diagnóstico de falha física |
| Recebimento e triagem | Formulário, canal de origem e classificação ilustrativa por impacto e urgência | Somente o portal existente recebe dados reais; canais alternativos são exemplos |
| Gestão de tickets | Fila de exemplos, mudança local de status e histórico em memória | Não altera chamados reais, não persiste e não envia notificações |
| Suporte técnico | Busca em artigos de orientação segura | Conteúdo é estático e não é atualizado por resolução de chamados |
| Automação e integração | Regras de triagem simuladas e apresentação dos conectores previstos | Nenhuma automação externa ou conector é executado |
| Multicanal | Seleção visual de portal, e-mail, chat e telefone | E-mail, chat e telefone não estão conectados |
| Monitoramento e métricas | Exibição de indicadores e metas de SLA de exemplo | Valores não são calculados com dados reais e não representam SLA ativo |
| Catálogo de serviços | Itens de exemplo que preenchem a categoria no formulário local | Catálogo não é persistido nem administrável |
| Gestão de mudanças | Registro local e demonstração das etapas de controle | Não há aprovação, calendário ou execução real de mudanças |

Todos os dados criados nessa central existem apenas na memória da página e são descartados ao recarregá-la. A página identifica explicitamente os conteúdos simulados. Integrações, armazenamento, notificações, cálculos operacionais e processos de aprovação ficam para a implementação posterior das APIs e regras do ambiente.
