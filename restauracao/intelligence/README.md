# Studium Intelligence Engine 1.0 no BBF

A aba **Inteligência** usa o mesmo acervo e os mesmos registros locais do BBF. O aplicativo continua estático. IndexedDB armazena o estado, o service worker conserva os módulos e o acervo para uso offline após a primeira carga completa e a exportação JSON continua na aba **Meu acervo**. Vídeos do Google Drive dependem de conexão e da permissão no Drive. Os vídeos locais já vinculados continuam no IndexedDB e seguem fora do backup JSON.

## Preservação e publicação

A base da entrega é o commit `8d0f40dde61b242f902071b2ac46d05831abdec8`. Os 29 arquivos do último deployment estável, `dpl_E6oCeyGhbsHaH3TcMG5VbsASJsF7`, coincidiram por SHA-1 com o código da base e os quatro arquivos autorizados. Esse deployment é a referência de rollback.

O deployment Git `dpl_BMTywxRgwbhfBPcLbTt1L9nC1JB2` parou no `ignoreCommand`: o checkout público não continha os quatro JSON de acervo, que ficam fora do Git. O retorno zero do comando significa que ao menos um estava ausente ou vazio. A proteção permanece ativa. O deploy autorizado usa a árvore de execução da revisão Git mais os quatro arquivos originais. Nenhum vídeo foi copiado do Drive.

## Contratos e algoritmos

| Domínio | Entrada | Saída e garantias |
|---|---|---|
| Conhecimento | Catálogo, questões e metadados | IDs prefixados e estáveis, topologia, caminhos e relações motivadas. `validateGraph` rejeita ciclos nas dependências obrigatórias e referências ausentes. |
| Domínio | Eventos normalizados, catálogo e tempo de avaliação | Beta(2,2) com evidência fracionária por acerto, dificuldade, repetição, assistência e classificação inferida. A série conserva os últimos 12 pontos por nó. A confiança é função saturante do mínimo entre a massa adquirida e as famílias independentes. |
| Diagnóstico | Grafo, domínio e respostas desta sessão | Até 10 famílias. O escore usa variância de Bernoulli como aproximação da informação, novidade, risco de dificuldade e pré-requisitos depois de erro. |
| Progressão | Domínio, confiança indireta por evidência, nível e catálogo | Seis níveis definidos em `core/config.mjs`. Cada avanço exige probabilidade, quantidade de famílias e dificuldade observada mínimas. O estudante pode ajustar a dificuldade. |
| Recomendações | Evidências, objetivo, prioridades, tempo, revisões | Lista com tipo, duração, referência real, justificativa e evidência. Uma lacuna observada supera a mera falta de evidência. A urgência da revisão conta primeiro. |
| Memória | Cartão, data da avaliação, retenção, Again/Hard/Good/Easy | FSRS-6 via `ts-fsrs@6.0.1`, MIT, empacotado localmente. Datas antigas permanecem válidas. Um cartão legado ganha parâmetros na primeira revisão real sem preencher medições passadas. |
| Plano | Estado e catálogo, janelas e compromissos, progresso e revisões | Heurística determinística de ocupação de janelas seguida pelo calendário existente. Justificativas seguem os blocos, com prévia, proteção de edições e desfazer/refazer. Cenários estimam cobertura condicional ao ritmo atual. |
| Eventos | ID, timestamp em ms, esquema 1, tipo e referência | JSON normalizado, ordenado por data/ID e deduplicado. Tentativas históricas reconstituem evidência sem criar eventos de revisão ou inventar hora de resposta. |

Domínio, confiança e recuperabilidade são medidas distintas. Assistir a aulas registra progresso. Tempo observado aparece como dado descritivo e não reduz domínio. A taxa de retenção de habilidades é uma heurística com decaimento temporal. Cartões FSRS têm sua própria recuperabilidade. As estimativas do motor ainda não têm calibração psicométrica ou validação de eficácia pedagógica.

As 11 relações herdadas do planejador tornam-se recomendadas porque cobrem tópicos largos. A relação obrigatória liga a identificação do termo linear à aplicação explícita de −b/(2a) na trilha de vértice. Cada aresta tem justificativa no grafo. A associação de questões existentes usa o vínculo com a aula e requer revisão editorial quando for necessário distinguir microcompetências. A aba de objetivo mostra cobertura do catálogo. Os links para ENEM e ITA orientam a edição futura. Ainda faltam o vínculo item a item, os pesos oficiais e a validação de versões de edital.

## Inventário procedural e verificação

| Família | Disciplina | Nível | Verificação independente |
|---|---|---:|---|
| Coeficiente linear | Matemática | 1 | Diferença entre f(1) e f(−1) |
| Vértice | Matemática | 3 | Derivada nula e substituição das coordenadas |
| Posição em MRU | Física | 2 | Quociente do deslocamento pelo tempo |
| Encontro em MRU | Física | 4 | Encontro das trajetórias no tempo calculado |
| Massa a partir de mol | Química | 2 | Reconstrução da quantidade de matéria |
| Quantidade de matéria a partir de massa | Química | 3 | Reconstrução da massa original |

Cada família tem faixa de parâmetros, opções e quatro dicas. A geração rejeita alternativas repetidas e exige que exatamente uma satisfaça o verificador. As opções têm explicações para hipóteses de erro. Templates são autorais e possuem ID e versão. O teste reproduz 1.024 seeds por família.

## Dados, sincronização e integração

Eventos locais existem no documento IndexedDB já usado pelo BBF. `persistence/sync.mjs` define o envio incremental por IDs reconhecidos e revisão esperada. A integração futura precisa de confirmação do servidor, backoff e persistência do cursor de envio. `../db/001_learning_state.sql` mantém snapshots por conta com RLS e revisão otimista. `../db/002_learning_events.sql` acrescenta eventos imutáveis por conta, sem permissão de edição ou exclusão pelo cliente. A sincronização remota e a autenticação compartilhada aguardam infraestrutura autorizada.

O adaptador `integration/studium.mjs` mantém os IDs existentes como referências de origem, com namespace na fronteira. Foi confrontado com `src/lib/native/contracts.ts`, o serviço de estudo e as migrações do Studium no commit `7c088f1d9873a3f98b17da9e0f89e765916d71d1`. NativePack mantém `providerId`, `documentId`, `questionKey` e `editionId`; recortes e representação visual pertencem ao renderizador de origem. A ingestão exige um mapeamento explícito de alternativas e habilidades. Progresso, agenda e perfil ainda precisam de instrumentos de autorização e reconciliação antes de qualquer sincronização. Os design tokens de disciplina ficam em `design.mjs` e `studio.css`.

`core/provider.mjs` oferece um contrato desativado por padrão, com consentimento, limite de chamada e revisão humana. O caminho padrão tem zero chamadas e zero custo de tokens. Uma futura integração deve verificar idade, consentimento, retenção, termos do provedor e orçamento antes da habilitação.

## Validação e próximas etapas

Na raiz do repositório, execute `node --test`. Com o acervo autorizado na árvore local, execute `node restauracao/scripts/audit-intelligence.mjs 2026-12-03` e `node restauracao/scripts/audit-catalog.mjs`. Para navegador, o script `restauracao/scripts/browser-smoke.mjs` usa Playwright e aceita `BBF_CHROMIUM`, `BBF_TEST_VIDEO` e `BBF_SCREENSHOTS`. `restauracao/scripts/check-rls.mjs` testa as duas migrações em PostgreSQL local via PGlite.

A próxima etapa editorial é cadastrar e validar microcompetências, referências oficiais e distractores para questões legadas. A validação pedagógica exige acompanhamento com estudantes e comparação longitudinal. As metas de expansão de 300/200/200 famílias, o diagnóstico de causa de erro com evidência robusta, a seleção contínua de vários tipos de atividade e a sincronização de ponta a ponta são etapas posteriores.
