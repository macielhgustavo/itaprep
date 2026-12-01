# APIs e rotas

## Observado no aplicativo original

| Evidência | Parâmetros ou estrutura | Limite |
|---|---|---|
| Navegação /aulas/[id] | module como query param, dois identificadores de formato UUID | A API de metadados e a forma de autenticação da mídia ficaram sem confirmação. |
| Navegação /questoes | subject, subtopic em links do cronograma | Filtros adicionais na UI. URL e payload das requisições de dados ficaram sem confirmação. |
| Navegação /explorar/apostilas | area e, em alguns links, subject | Filtros de matéria e assunto. |
| Navegação /apostilas/[slug] e /relatorios/[id] | Slug de publicação e identificador de relatório | Rotas HTML distintas de um contrato JSON. |
| Embed | https://drive.google.com | O endereço completo do conteúdo ficou fora da coleta. |

A superfície de inspeção não expôs Performance Resource Timing ou captura de rede para registrar os métodos, endpoints e esquemas originais. Não se atribuem ao original os endpoints abaixo.

## API do ITA Prep

Prefixo /api/v1. As rotas trabalham com perfil local. Corpos de escrita usam application/json. Erros retornam um objeto com campo error.

| Método | Caminho | Entrada e efeito |
|---|---|---|
| GET | /catalog | Lições, resumos, taxonomia e total de questões. Sem gabarito. |
| GET | /plan?days=7 | Janelas de 7, 14 ou 30 dias e até sete dias retrospectivos. Retorna today e slots. |
| GET, PUT | /progress | Leitura por tipo; gravação idempotente com kind, id e done. |
| GET, PUT | /settings | Perfil e disponibilidade. Edição parcial e até 5 provas-alvo. |
| GET | /stats?period=30 | Janelas 7/30/90/year/all; totais, séries, áreas, conquistas e semana civil. |
| GET, POST | /lessons/[id]/comments | Lista comentários locais; recebe text de até 1.000 caracteres. |
| GET, PUT | /lessons/[id]/rating | Retorna ou recebe stars de 1 a 5. |
| GET, POST | /attempts | Lista ou cria tentativa. Recebe title, mode, count e filters. |
| GET | /attempts/[id] | Obtém a tentativa, seleção, respostas e feedback liberado. |
| PUT | /attempts/[id]/answer | Recebe questionId e choice, índice a partir de zero. |
| PUT | /attempts/[id]/finish | Finaliza idempotentemente. Libera gabarito. |
| GET | /media/[arquivo] | Conteúdo local listado no catálogo, com suporte a Range para seek. |

Sem questões para o filtro retorna 422. Uma resposta após finalização retorna 409. Em modo prova, a alternativa pode mudar até entregar e o gabarito fica indisponível até finalizar. Nos outros modos, a primeira resposta fica fixa e recebe correção imediata.
