# Arquitetura

## Serviço auditado

Os recursos client-side sob /_next/static/chunks e um nome de chunk com Turbopack são evidências de Next.js e do empacotamento Turbopack. React é coerente com a plataforma Next.js. Versões, bibliotecas internas, datastore e métodos de autenticação do servidor não foram confirmados. Navegação autenticada pela aba original, formulário de e-mail/senha, embed do Google Drive e link de WhatsApp foram observados. A nomenclatura das rotas sugere entidades separadas para aula, módulo, questão, apostila e relatório. Os identificadores visíveis em links dinâmicos tinham formatos UUID e slug.

## ITA Prep

| Camada | Implementação |
|---|---|
| Navegação e UI | HTML semântico, componentes renderizados em JavaScript, CSS responsivo, navegação por URLs e diálogo nativo. |
| API | Servidor HTTP Node.js no mesmo origin, ligado a 127.0.0.1. |
| Domínio | Filtros, seleção de questões, alocação em blocos, semana civil e estatísticas em módulos isolados. |
| Persistência | SQLite WAL para perfil, progresso, avaliações, comentários e tentativas. |
| Conteúdo | Catálogo demonstrativo e manifesto JSON importável, com arquivos MP4/WebM/PDF locais opcionais. |
| Integração | Contratos HTTP versionados como referência. Para produção multiusuário, mover identidade e persistência compartilhada para uma camada autenticada. |

Estilos da referência em desktop de aproximadamente 1363 × 936. A navegação é horizontal com contorno arredondado. O fundo visível é escuro, com painéis azul-marinho, CTAs azuis e superfícies verdes em filtros, apostilas e diálogos. Estilos computados mostram texto RGB(244,247,246), cabeçalho RGBA(3,9,35,0.91), raio 34 px no cabeçalho, Inter no corpo da interface e Manrope no H1 do cronograma a 30 px. Capturas documentam grades, barras, modal e a lateral de módulos. A versão ITA Prep usa marinho, verde-água, os mesmos tipos de hierarquia funcional e painel de uma coluna em telas estreitas.
