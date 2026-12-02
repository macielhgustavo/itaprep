# Integração futura com o Studium

O repositório `macielhgustavo/enemlab` identifica o ENEM Lab como nome histórico do mesmo código que hoje entrega o Studium. A revisão em `7c088f1` confirmou Next.js, React, TypeScript, Zod e sincronização Supabase opcional. Os contratos de NativePack estão em `src/lib/native/contracts.ts`. A ADR 0001 separa a identidade do produto dos vestibulares cadastrados como provedores. A integração deverá acrescentar o BBF como trilha e acervo próprios dentro do Studium. Nenhuma alteração foi aplicada a esse repositório ou ao banco do Studium.

| Área | Contrato proposto |
| --- | --- |
| Identidade | O Studium emite a identidade. O backend verifica emissor, audiência e sessão e usa `user_id` autenticado como chave de acesso |
| Catálogo | IDs de aula no formato módulo UUID + posição; IDs de questão com namespace `bbf`; edição, fase e vestibular somente quando houver evidência |
| Proveniência | Origem, tipo de conteúdo, licença, título, versão, evidência e status de aprovação. Questões autorais recebem coleção BBF sem edição fictícia |
| Histórico | Evento com `id`, `user_id`, `question_id`, alternativa, correção, tempo medido, data e sessão opcional; deduplicação pelo ID do evento |
| Agenda | Atividade com UUID, data civil em America/Sao_Paulo, duração e vínculo com aula, tópico ou revisão |
| Revisão | Cartão com ID de questão, vencimento, intervalo, facilidade, lapsos e versão do algoritmo |
| Desempenho | O agregado deriva dos eventos. A hora de estudo planejada e o tempo medido da questão permanecem métricas distintas |
| Mídia | Referência protegida ou URL assinada de curta duração; permissão verificada no servidor; sem importar arquivos de terceiros de forma automática |
| Interface | Entrada para a trilha BBF, títulos de domínio e tokens de superfície, texto, foco e estados; reaproveitar componentes depois de mapear equivalência |

## Sincronização proposta

O envelope `bbf.study` na versão 1 é portátil. O primeiro adaptador sincroniza uma linha por estudante em `bbf_learning_state`, com compare-and-set pela revisão. O chamador grava `revision = revisão anterior + 1` filtrando pela revisão esperada. Conflitos retornam para leitura, mesclagem por identidade dos eventos e nova tentativa. Quando o volume justificar, as tentativas e revisões passam para tabelas normalizadas, mantendo os IDs existentes.

O fluxo de identidade ainda depende de autoridade sobre um ambiente BBF ou de uma autorização específica para vínculo ao projeto do Studium. O teste de produção deverá verificar login, logout, sessão expirada, duas contas e sincronização em dois navegadores. A etapa de conteúdo exige revisão de licenças e compatibilidade com os gates de NativePack antes de publicar qualquer coleção compartilhada.
