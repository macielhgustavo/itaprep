# Arquitetura do Básico Bem Feito

## Preservação

A auditoria comparou o deployment de produção `dpl_5cRSY2YKbEVsYxLNU5wuYGs48Auu` com o checkout de `macielhgustavo/itaprep` no commit `7ba7e86`. Os SHA-1 de todos os 16 arquivos publicados coincidiam com a fonte local e com os membros do ZIP do lote 05. O GitHub ainda continha o protótipo Node/SQLite e parte da aplicação estática. O catálogo em quatro partes e os geradores dos lotes mais recentes estavam na Vercel.

O backup `BBF_Backup_2026-12-02.zip` reúne o pacote da fonte publicada, o histórico Git integral em um bundle e o manifesto com os hashes verificados. Os testes de integridade do ZIP e do bundle passaram. O estado pessoal de cada estudante pertence ao IndexedDB de seu navegador. A recuperação desse estado usa exportação no próprio dispositivo.

## Aplicação atual

| Domínio | Implementação |
| --- | --- |
| Catálogo | `acervo.mjs` carrega quatro JSONs, consolida importações e preserva IDs; `model.mjs` valida referências e formatos |
| Questões | `treino*.mjs` geram questões autorais; o banco mantém filtros, resoluções em HTML e expressões delimitadas em MathML |
| Estudo e adaptação | `study.mjs` e `learning.mjs` registram tentativas, agenda, revisão e estimativa de domínio; regras puras executáveis sem DOM |
| Interface | `app.mjs`, `desk.mjs`, `extras.mjs` e `styles.css` coordenam a navegação, os fluxos e os temas |
| Estado | IndexedDB mantém as chaves existentes. Novos campos têm valores padrão; tentativas e simulados são gravados em transações |
| Portabilidade | `portable.mjs` valida o envelope de progresso e mescla atividades e eventos identificados |
| Implantação | Vercel estática com política de conteúdo, fontes de mídia permitidas e registros operacionais separados do repositório público |

O projeto utiliza módulos JavaScript, CSS nativo e APIs Web. React, Next.js, TypeScript, Tailwind e Zod foram avaliados. A migração em massa adicionaria acoplamento de build e risco ao estado local sem resolver a permissão de vídeos ou a necessidade imediata de preservação. A separação de domínios permite portar o motor pedagógico para TypeScript e adaptar a interface ao design system quando a integração exigir. A validação atual permanece no ponto de entrada do catálogo e das importações. MathML cobre as expressões delimitadas e o acervo legado mantém a notação Unicode.

A versão publicada persiste dados por navegador e origem. A exportação e a importação transferem o progresso manualmente entre dispositivos. A migração proposta em `db/001_learning_state.sql` usa PostgreSQL, RLS e controle de revisão. Foi testada em PostgreSQL local via PGlite com duas identidades de teste. O ambiente Supabase disponível não continha um projeto BBF ativo. Autenticação hospedada e sincronização automática exigem provisionamento e validação real do provedor.

## Conteúdo e permissões

O GitHub público carrega código e validação. Os quatro JSONs de acervo resolvem referências de conteúdo autorizadas e são fornecidos no pacote da aplicação, sem incorporar vídeos externos no GitHub. A publicação conserva o modo de acesso do deployment de referência. As apostilas listadas mantêm seus links e o visualizador nativo aceita PDFs autorizados no mesmo domínio. Vídeos locais ou hospedados no mesmo domínio usam o elemento `video` e salvam o ponto de reprodução. Os vídeos referenciados pelo Drive são incorporados com as permissões do provedor. O iframe de outro domínio não expõe o relógio de reprodução ao BBF.

O cliente restringe URLs de origem, vídeo e arquivo local, escapa campos importados, limita a entrada local e evita scripts externos. O acesso individual para mídia não deve ser deduzido da existência de um link. As cargas de teste foram isoladas dos dados reais do estudante.
