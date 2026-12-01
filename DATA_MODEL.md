# Modelo de dados

| Entidade | Identidade e relações |
|---|---|
| Perfil | learners.id, com configurações serializadas. Disponibilidade em vetor de segunda a domingo. |
| Conteúdo | Assunto hierárquico por matéria/tópico/subtópico. Aula possui id e resumo possui slug. O vínculo para aula é opcional no resumo. Questões possuem lessonId. |
| Atividade diária | Derivada do plano. Chave data:posição:id-da-aula. Bloco de 30 min e vínculo com aula. |
| Progresso | Chave aluno + tipo + alvo. Tipos activity e lesson, gravados separadamente. |
| Tentativa | UUID, aluno, título, modo, lista ordenada de IDs, criada em e finalizada em. |
| Resposta | Chave tentativa + questão. Contém índice escolhido, acerto e data da resposta no calendário de São Paulo. |
| Avaliação | Chave aluno + aula. Uma avaliação editável de 1 a 5. |
| Comentário | ID local e vínculos de aluno/aula, texto e data. |
| Relatório e conquista | Projeções de tentativas finalizadas e do cronograma, calculadas sob demanda. |

No manifesto, IDs estáveis preservam relações. Trocar o conteúdo com uma base antiga pode tornar IDs irrecuperáveis e alterar gabaritos associados. Use uma base separada por importação inicial. Para produção, versionar os itens e relacionar a tentativa à versão publicada. Para sincronizar, mapear o ID local para o sub autenticado e vincular as questões por chave de origem auditada.
