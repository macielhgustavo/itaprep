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
