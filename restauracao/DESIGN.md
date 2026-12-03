# Design do BBF

A interface combina o papel quente do tema claro com superfícies de grafite no escuro. A marca usa oliva e verde cítrico. As disciplinas têm cor, nome e símbolo. O cronograma usa linhas horárias, preenchimentos suaves e uma borda de 3 px por disciplina. O foco permanece no título e no horário de cada atividade.

## Componentes

| Componente | Comportamento |
| --- | --- |
| Cabeçalho e navegação | Hierarquia compacta com Geist Variable, barra lateral recolhível, navegação inferior no celular e busca com Ctrl/Cmd + K |
| Superfícies | Fundo, superfície de conteúdo e áreas interativas usam os mesmos tokens em todas as páginas |
| Disciplinas | Tokens e ícones de 12 disciplinas. A seleção oferece as matérias presentes no acervo |
| Calendário | Cinco vistas com filtros compartilhados, horários BRT, prévia de geração, painel de atividade e controles de edição |
| Interação | Controles breves de 150 ms, painéis de 230 ms, transição de rota quando suportada e redução de movimento |
| Acessibilidade | Foco visível, nomes e símbolos além da cor, edição alternativa aos gestos de arrasto e rótulos para as barras e os campos |

## Planejamento e estudo

O planejador usa as regras já presentes no BBF e acrescenta janelas de horário, intervalos e reserva de compromissos. A seleção usa os vínculos reais de cada questão e aula, o histórico de acertos, o caderno de erros, as prioridades individuais e o tempo até a prova. A condição de insuficiência é mostrada antes de aplicar uma prévia. Em períodos com duração desconhecida, o bloco de aula reserva 25 minutos. O peso de cada objetivo e as estimativas de cobertura são heurísticas de planejamento.

Os dados anteriores continuam no armazenamento local. Novos campos registram horários, bloqueios, duração da sessão, dúvidas e rascunhos. Uma atividade sem horário anterior fica listada e pode ser encaixada manualmente. O histórico de edição permite desfazer e refazer mudanças de agenda sem alterar o registro de questões respondidas.

A implementação usa os módulos JavaScript e o IndexedDB existentes, com CSS e APIs nativas do navegador. A única nova dependência distribuída é a fonte Geist, servida pelo próprio site com sua licença OFL. A composição e as regras não dependem de serviços externos de IA. No celular, a agenda oferece uma alternativa ao arrasto de desktop.
