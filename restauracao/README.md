# Acervo recuperado do Básico Bem Feito

Aplicação de estudo com aulas, cronograma, revisões e banco de questões. O deploy usa esta pasta como raiz. Para rodar localmente, execute `python3 -m http.server 8080` nesta pasta e acesse `http://localhost:8080`.

## Uso

1. Abra Aulas ou Questões para acessar o catálogo publicado. Em Meu acervo, você também pode importar `acervo-bbf.json` do pacote de recuperação. Os arquivos individuais `modulos.json`, `aulas-por-modulo.json`, `apostilas.json` e `referencias-media.json` também são aceitos.
2. Abra o módulo e a aula. Quando existir referência verificada, o player pode abrir o vídeo no Google Drive com as permissões da conta. Para substituir a referência por um arquivo local, escolha MP4 ou WebM em Vincular vídeo desta aula.
3. Na tela Importar, Vincular vários vídeos aceita os arquivos nomeados como no catálogo recuperado. É possível ligar individualmente arquivos com nomes diferentes.
4. Cadastre uma questão dentro da aula ou importe um JSON que siga o modelo. Use Exportar IDs das aulas para obter a chave exata de cada aula. O gabarito no JSON usa índice a partir de zero. No formulário, informe o número da alternativa a partir de um.

O navegador guarda os vídeos importados e o estado para este domínio. Mantenha uma cópia dos arquivos em disco e exporte as questões antes de limpar os dados do site. Os arquivos originais e os dados do estudante ficam fora do GitHub e do build.

## Área de estudo

A Visão geral reúne o plano de hoje, indicadores, atividade da semana e atalhos para as próximas aulas ou revisões. No Cronograma, selecione um dia, crie uma atividade, ajuste a duração e marque a conclusão. O horário do calendário usa America/Sao_Paulo.

Ao concluir uma atividade ou aula, o app agenda revisões D+1, D+7 e D+30 a partir da data de conclusão. A aba Revisões permite consultar as listas pendentes, futuras e concluídas. Marcações de aula existentes são preservadas. A agenda usa a data das novas conclusões.

A aba Questões abre o enunciado, as alternativas, o gabarito e a resolução diretamente na página. Filtre por matéria, módulo, andamento e origem. O banco publicado contém 1.158 questões em 49 módulos. São 990 exercícios autorais, incluindo variações de exercícios por tema, e 168 adaptações, das quais 163 foram identificadas na interface do BBF original. A página mostra essas 163 questões primeiro e informa a origem de cada uma.

Na sessão de coleta, foram registradas as 100 respostas e publicadas 86 adaptações com resolução independente, 43 de cada metade da sessão. As 14 restantes ficaram fora da publicação por inconsistências entre enunciado, figura, alternativas ou correção do original. Questões que dependiam de figuras válidas foram adaptadas com descrições no próprio enunciado. No segundo lote, seis itens receberam a indicação de gabarito revisado e um recebeu a de enunciado revisado.

O terceiro lote reúne 40 adaptações de duas sessões concluídas no BBF original. São 22 questões de Física, 14 de Matemática e quatro de Química. Cinco gabaritos divergentes foram revisados e dois enunciados foram reformulados, com indicação na origem da questão.

O quarto lote reúne 26 adaptações de uma sessão de 30 questões. São 11 de Matemática, seis de Física e nove de Química. Quatro itens ficaram de fora por repetição, figuras incompatíveis ou informações insuficientes. Cinco questões foram marcadas com gabarito revisado e duas com enunciado revisado.

O quinto lote acrescenta 500 questões autorais distribuídas em 100 tipos de exercício, com cinco variações por tipo. São 180 de Matemática, 200 de Física e 120 de Química. Use o filtro Origem → Treino ampliado para acessá-las. O lote também inclui nove adaptações de uma sessão de dez questões do BBF original. Um enunciado estava sem a matriz necessária.

As questões escritas individualmente estão em `acervo/`. Os arquivos `treino.mjs` e `treino-ampliado.mjs` geram as variações publicadas e calculam os gabaritos. As questões novas ou importadas pelo estudante são salvas localmente. O desempenho semanal usa a última resposta registrada para cada questão, as atividades agendadas e os registros recentes de conclusão. Esses registros ficam no navegador, associados ao endereço do deploy.
