# Integração futura com Studium

A aplicação histórica ENEMLab se chama Studium. Foram conferidos package.json, README, src/app/layout.tsx, src/components/AppShell.tsx e os contratos NativePack na branch main de macielhgustavo/enemlab. O Studium usa Next.js 16, React 19, TypeScript, Zustand, Zod, histórico local e sincronização opcional com Supabase. Também já oferece Banco (/bank), Revisões (/srs), Plano (/plano), Domínio (/mastery), Histórico (/history), Simulado (/simulado) e Conta (/account). A decisão mais recente mantém o ITA Prep em macielhgustavo/itaprep como aplicação separada. Nenhuma mudança foi aplicada ao Studium.

1. Extrair aulas e resumos em um pacote de domínio ou serviço privado. Versionar o manifesto e hospedar mídias somente após autorização. Manter a proveniência e a identificação da versão de cada item.
2. Caso se deseje uma área integrada, registrar uma entrada de navegação no AppShell do Studium e criar um segmento próprio para o conteúdo ITA. Reutilizar o estado, login e tema do shell. Encaminhar links de prática e revisão para os pontos de entrada atuais.
3. Usar a sessão Supabase do Studium para vincular progresso ao sub, com políticas de acesso por usuário e a configuração oficial do projeto. Definir conflitos de sincronização, data de atualização e deduplicação por aluno, item e versão.
4. Integrar provas ao NativePack com providerId, ano, edição, fase e número. Validar origem, gabarito e completude. Usar uma tabela de correspondência para itens importados que realmente tenham a mesma identidade de origem.
5. Testar em homologação a retomada em dois dispositivos, isolamento entre contas, desconexão, preservação dos dados locais, reconciliação e reversão da integração.

Fontes do projeto em https://github.com/macielhgustavo/enemlab, principalmente README.md, package.json, src/components/AppShell.tsx e src/lib/native/contracts.ts.
