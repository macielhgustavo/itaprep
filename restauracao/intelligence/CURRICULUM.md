# Studium Curriculum Engine 2.0 · primeiro incremento

A aba **Currículo** liga o mapa, a aula, a prática numérica, a evidência de transferência, o planejamento e a fila de revisão do estudante. O BBF continua em JavaScript modular, com IndexedDB e cache offline. As quatro aulas nativas usam conteúdo de autoria BBF e funcionam sem conexão após a instalação do cache. Os vídeos antigos seguem acessíveis conforme suas permissões.

## Auditoria e compatibilidade

O ponto de partida é o commit `3afb22226ce5a5f445c621e0b8bed33454a549a5` e o deployment estável `dpl_DgtyJjdnefJ4aX4cdEymhjsba9pK`. Os 52 arquivos anteriores foram conferidos por SHA‑1, inclusive os quatro fragmentos autorizados. A aplicação mantinha Engine 1.0, FSRS‑6, três trilhas, nove habilidades editoriais, 24 vínculos verificados, seis famílias procedurais e 1.274 questões fixas. Sincronização em nuvem segue pendente.

A base em `knowledge/graph.mjs` reúne dados do acervo e curadoria. `guided/trails.mjs` e `guided/session.mjs` conservam as três trilhas do estudo guiado e os seus IDs. `assessment/templates.mjs` conserva as famílias de escolha múltipla. `mastery/model.mjs` consome as novas respostas pelo mesmo contrato de eventos. Os motores de diagnóstico, seleção adaptativa e recomendações continuam usando o acervo anterior. A ponte existente com o calendário mantém o comportamento. O compilador curricular gera uma prévia separada com prazos e revisões. O progresso e os cartões do currículo entram no backup com compatibilidade para versões antigas.

## Esquema, IDs e disponibilidade

| Objeto | Contrato |
|---|---|
| Hierarquia | Disciplina → Área → Unidade → Assunto → Subassunto → Habilidade → Microcompetência |
| IDs | Caminho hierárquico permanente para categorias e UUID/chave do catálogo para aulas antigas. As nove microcompetências mantêm os IDs publicados `guia:*`. |
| Microcompetência | Título, descrição, objetivos, dificuldade, carga, pré-requisitos, habilidades relacionadas, referências de materiais, fontes, versão, revisão e critérios de aprendizagem. |
| Matrícula local | O grafo é público e versionado em código. Tentativas, uso de dicas, observações, conclusão e cartões pertencem ao perfil local. |
| Estados | Cadastrado, associado ao acervo, revisado editorialmente e disponível como aula nativa são informações distintas. Tópicos cadastrados sem trilha aparecem com status de indisponibilidade. |

O carregamento valida ciclos, dependências, IDs, referências de aulas, família do checkpoint e ordem dos blocos. O inventário estruturado está em `curriculum/content.mjs`. As 24 ligações representam itens de acervo, não variantes geradas.

## Trilhas e laboratórios

| Recorte | Aula nativa | Investigação | Famílias numéricas |
|---|---|---|---|
| Proporcionalidade e funções | Taxa de variação e valor inicial | Alterar taxa e intercepto, comparar alterações | Encontrar parte fixa e comparar dois planos por tempo |
| Funções quadráticas | Valor mínimo de uma função quadrática | Ajustar abertura e coordenadas do mínimo | Extrair o mínimo da forma canônica e minimizar perdas quadráticas |
| Cinemática | Velocidade constante e gráfico da posição | Alterar posição inicial e sinal da velocidade | Calcular velocidade média e incluir paradas em um percurso |
| Estequiometria | Do reagente à massa de produto | Relacionar massa de reagente, mols e massa de CO₂ | Converter a massa de reagente e calcular o reagente necessário em razão 2:1 |

As aulas têm conceito, fórmula, exemplo resolvido, laboratório, verificação e resumo. Os controles funcionam com teclado. O gráfico tem rótulo e os valores atuais também ficam disponíveis em texto. As atividades de química são modelos matemáticos virtuais.

## Correção, transferência e planejamento

O avaliador converte números em razão reduzida de inteiros com BigInt. Aceita vírgula, ponto e fração, e percentuais apenas nos problemas sem unidade que aceitam esse formato. O campo informa a unidade. A entrada é limitada a 40 caracteres, não executa expressões e rejeita denominador zero. Cada família tem versão, parâmetros, seed, verificador algébrico separado e resolução. Milhares de seeds podem produzir instâncias dos mesmos oito modelos.

O perfil distingue aplicação direta e transferência. O rótulo de domínio consistente depende de acerto sem ajuda em duas famílias, última evidência correta nas duas e intervalo mínimo de sete dias até uma nova instância. Respostas sobre os mesmos parâmetros contam como a mesma instância no critério de retenção. Trata-se de uma regra experimental. Nenhuma eficácia pedagógica foi inferida dos testes. Acertos iniciais agendam revisão de uma nova variante. Após a avaliação, o FSRS assume o agendamento.

O compilador visita dependências em ordem topológica. O caminho alternativo pula apenas os pré-requisitos recomendados. Domínio consistente ou, para fundamentos, evidência suficiente do motor anterior pode dispensar uma etapa. Capacidade insuficiente aparece na previsão, com etapas sem encaixe. Preferências fornecem a janela por dia e a meta semanal limita a carga. Quando elas faltam, a prévia usa segunda a sexta. As atividades planejadas são sugestões. A aplicação preserva os compromissos e as edições do cronograma.

A associação ao ENEM é editorial e parcial. A referência é a matriz do Inep. Para ITA, IME, EsPCEx, AFA, EEAR e ESA, o workstream seguinte precisa mapear versões oficiais e profundidade por habilidade. Não há pesos atribuídos nem porcentagem de cobertura do edital.

## Execução da auditoria

- `node --test` testa a aplicação e valida todas as famílias numéricas em seeds reproduzíveis.
- `node --expose-gc restauracao/scripts/audit-curriculum.mjs` verifica os 24 vínculos e mede catálogo, grafo, busca, gerador e compilador. Também projeta oito perfis fictícios.
- `restauracao/scripts/browser-smoke.mjs` exercita o percurso completo em Chromium, incluindo mobile.
- `node restauracao/scripts/package-release.mjs /caminho/novo` prepara o deploy a partir do código e dos quatro fragmentos autorizados. Compare os checksums do preview antes de promover.

## Continuidade

1. Completar os quatro recortes ativos com mais famílias independentes, corrigir lacunas específicas e calibrar limiares em um piloto longitudinal.
2. Expandir os 62 assuntos ainda sem microcompetência com os próximos lotes editoriais. O marco de 300 microcompetências, 450 relações, 30 trilhas, 60 famílias e 300 vínculos segue como meta.
3. Ampliar os blocos nativos, os formatos de resposta, a equivalência algébrica e os laboratórios. O primeiro incremento cobre correção racional exata.
4. Adicionar sobreposição das atividades curriculares ao calendário para considerar compromissos fixos e eventos protegidos no cálculo de horários. Neste incremento há prévia por dia, sem escrita no calendário.
5. Evoluir o mapa hierárquico para um grafo visual panorâmico. Backlog inclui destaque de caminho crítico e edição curricular local/autenticada com versionamento e aprovação. Nenhuma interface administrativa nova foi publicada.
6. Medir o motor com acervos efetivamente ampliados e com uso real antes de introduzir processamento em workers ou virtualização.
