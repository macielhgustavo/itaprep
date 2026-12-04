# Básico Bem Feito

Aplicação de estudos independente com aulas, apostilas, questões nativas, cronograma, revisões e simulados. O deployment usa esta pasta como raiz.

## Executar

1. Extraia `acervo/` do pacote de conteúdo autorizado para esta pasta. A Vercel recebe os mesmos quatro JSONs na publicação. O repositório contém a implementação e permanece utilizável para importar um catálogo local.
2. Execute `python3 -m http.server 8080` nesta pasta e abra `http://localhost:8080`.
3. Execute `node --test test/*.mjs` para testar as regras e o catálogo. Execute `node scripts/audit-catalog.mjs` para obter as contagens e `node scripts/audit-catalog.mjs --media` para inventariar as referências individuais.
4. A validação de navegador usa Playwright. Com Chromium e Playwright disponíveis, use `node scripts/browser-smoke.mjs`. `BBF_CHROMIUM` aceita o executável e `BBF_TEST_VIDEO` aceita um WebM de teste de pelo menos seis segundos. Para verificar a política de isolamento do SQL em PostgreSQL local, instale PGlite e execute `node scripts/check-rls.mjs`.

## Operação

- Abra uma aula para reproduzir a referência concedida pelo Drive ou vincular um MP4/WebM autorizado. É possível vincular vários arquivos com os nomes exatos do catálogo pela aba Meu acervo. A retomada automática pelo tempo salvo cobre vídeos em `video`.
- Para hospedar arquivos próprios, coloque o vídeo em `/media/` e use `file` na referência da aula. O mesmo campo aceita um PDF em `/materials/` na entrada da apostila.
- No Cronograma, selecione Montar meu plano, informe a meta semanal e ajuste as horas de cada dia. Escolha a semana e gere aulas e listas de questões do acervo. Cada bloco abre sua aula ou lista. Use as vistas Hoje, Semana, Mês, Agenda e Roadmap para alternar o nível de detalhe. Ctrl/Cmd + K abre a busca. Ao ajustar o plano, as atividades manuais, editadas e concluídas são preservadas.
- Corrija questões na própria tela. Um erro entra na fila de revisão; favoritos e filtros ficam no banco de questões. Avalie o cartão em Revisões para agendar a próxima tentativa.
- Simulados salvam cada escolha, mantêm o prazo ao recarregar e registram a entrega no histórico.
- Use Meu acervo para exportar ou mesclar progresso. Arquivos de mídia e simulados em andamento permanecem no navegador de origem. O importador de questões continua aceitando `versao: 1`, com gabarito indexado a partir de zero. `nivel` é opcional e aceita valores de 1 a 6. Fórmulas marcadas com `\( ... \)` aceitam frações, raízes, subscritos e expoentes.

Veja [a arquitetura](ARCHITECTURE.md) e [o plano de integração](INTEGRATION_PLAN.md).

Consulte o [design system](DESIGN.md) para detalhes de interface e planejamento.

## Intelligence Engine

Veja [arquitetura, algoritmos e validação](intelligence/README.md).

## Estudo guiado 1.1

Abra **Estudo guiado** a partir da Visão geral. Escolha 15, 25, 40 ou 60 minutos e deixe o BBF usar o cronograma e o progresso, ou selecione uma trilha. O roteiro abre teoria e questões na mesma tela, registra a correção e preserva o ponto de retomada no IndexedDB. O backup JSON inclui a sessão. Seguir um resumo curto registra a etapa de estudo, enquanto a conclusão de uma aula do cronograma exige a ação explícita da pessoa.

As três trilhas iniciais têm nove habilidades definidas editorialmente e 24 questões com vínculo verificado, incluindo oito autorais. Após uma questão de prática, quando existe um item inédito disponível da mesma habilidade, o BBF reserva um só por habilidade para revisão. O primeiro erro antecipa a revisão para o dia seguinte. O primeiro acerto sem erro deixa a revisão em três dias. Esses prazos inicializam a fila. O cartão usa FSRS a partir da primeira revisão avaliada. O acesso aos vídeos do Drive segue a permissão existente.

O ensaio automático de sete dias verifica a disponibilidade reduzida de um dia, a preservação de um compromisso e de uma aula concluída, e a ausência de sobreposição dos novos blocos. O piloto de uso com estudantes deve anotar por sessão quantas etapas foram concluídas, se houve retomada, se uma recomendação repetiu conteúdo e qual lacuna ficou sem tratamento. Os testes usam dados sintéticos.

### Empacotar uma revisão para publicação

Com os quatro arquivos autorizados em `restauracao/acervo/`, execute `node --test` e `node restauracao/scripts/package-release.mjs /caminho/para/uma-pasta-nova`. O script lista arquivos de execução definidos pelo service worker, valida os fragmentos e produz o pacote para a API Vercel com um manifesto SHA-1 e SHA-256. A saída contém o acervo e fica fora do Git. Gere primeiro um preview e compare os checksums antes de promover em produção. Preserve o alias anterior como referência de rollback. O comando de proteção da Vercel continua cancelando builds Git sem acervo.

Currículo 2.0 — [esquema, inventário, algoritmos e backlog](intelligence/CURRICULUM.md).

[Ingestão de conteúdo e biblioteca privada](CONTENT_INGESTION.md)
