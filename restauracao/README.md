# Acervo recuperado do Básico Bem Feito

Interface estática para importar metadados, vincular mídias obtidas com autorização e praticar questões por aula. O projeto Vercel usa esta pasta como raiz. O catálogo e os arquivos locais são armazenados no IndexedDB do dispositivo.

## Uso

1. Abra Importar e escolha acervo-bbf.json do pacote de recuperação. Os arquivos individuais modulos.json, aulas-por-modulo.json, apostilas.json e referencias-media.json também são aceitos.
2. Abra o módulo e a aula. Quando existir referência verificada, o player pode abrir o vídeo no Google Drive com as permissões da conta. Para substituir a referência por um arquivo local, escolha MP4 ou WebM em Vincular vídeo desta aula.
3. Na tela Importar, Vincular vários vídeos aceita os arquivos nomeados como no catálogo recuperado. É possível ligar individualmente arquivos com nomes diferentes.
4. Cadastre uma questão dentro da aula ou importe um JSON que siga o modelo. Use Exportar IDs das aulas para obter a chave exata de cada aula. O gabarito no JSON usa índice a partir de zero. No formulário, informe o número da alternativa a partir de um.

O navegador guarda os vídeos importados e o estado para este domínio. Mantenha uma cópia dos arquivos em disco e exporte as questões antes de limpar os dados do site. Os arquivos originais e os dados do estudante ficam fora do GitHub e do build.

## Área de estudo

A Visão geral reúne o plano de hoje, indicadores, atividade da semana e atalhos para as próximas aulas ou revisões. No Cronograma, selecione um dia, crie uma atividade, ajuste a duração e marque a conclusão. O horário do calendário usa America/Sao_Paulo.

Ao concluir uma atividade ou aula, o app agenda revisões D+1, D+7 e D+30 a partir da data de conclusão. A aba Revisões permite consultar as listas pendentes, futuras e concluídas. Marcações de aula existentes são preservadas. A agenda usa a data das novas conclusões.

A aba Questões lista as questões importadas e permite filtrar por módulo. O desempenho semanal usa a última resposta registrada para cada questão, as atividades agendadas e os registros recentes de conclusão. Os dados são locais ao navegador e ao endereço do deploy.
