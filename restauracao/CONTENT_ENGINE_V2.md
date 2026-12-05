# Studium Content Engine 2.0

A versão web do BBF oferece a central em **Meu acervo → Central de importação**. O catálogo principal, o importador de JSON, os vídeos locais e os backups de progresso continuam disponíveis. A central usa a biblioteca privada do projeto BBF. O ambiente do Studium e o banco do ENEM Lab são independentes.

## Operação

1. Entre na central com a chave privada da biblioteca.
2. Selecione vídeos MP4/WebM ou PDFs autorizados. Para o Telegram, selecione a pasta de uma exportação JSON individual feita pelo Telegram Desktop. A central seleciona a mídia referenciada no manifesto.
3. Confira a permissão e ajuste os metadados do lote. O BBF identifica assuntos reconhecidos no currículo, detecta descritores de curso, professor e módulo quando aparecem no nome e usa o título da exportação como sugestão de curso.
4. Envie os materiais. Após fechar a aba, selecione os mesmos arquivos para retomar. A central confere o SHA-256 e continua pelas partes ainda pendentes. Uma parte interrompida durante o envio é repetida.
5. Materiais verificados com assunto reconhecido entram na biblioteca. Nos demais, escolha **Vincular ao currículo**. Abra uma aula no assunto correspondente ou priorize seu curso pelo cronograma. Para retirar um material do catálogo, abra **Editar classificação** e selecione **Ocultar da biblioteca**. O arquivo continua na fila para revisão.

O Telegram Web pode oferecer downloads individuais no visualizador. A central usa arquivos disponibilizados pelos controles oficiais ou pelo produtor. Uma exportação de conversa precisa incluir seu manifesto JSON e a mídia.

## Arquitetura

| Elemento | Implementação |
|---|---|
| Interface | Página integrada ao BBF, seleção local, revisão de vínculos e fila persistida. |
| Upload | Multipart direto ao Vercel Blob privado. Autorizações temporárias limitadas ao objeto. Partes de 8 MiB registradas pelo servidor. |
| Inventário | JSON privado com atualizações condicionadas por ETag. IDs deduplicados por SHA-256. |
| Validação | O navegador mede a duração. O servidor verifica tamanho, assinatura do contêiner e SHA-256 em fluxo. PDFs são servidos como anexos. |
| Autenticação | Uma chave de biblioteca no ambiente servidor e sessão de 12 horas em cookie seguro. O piloto possui um perfil administrativo único. |
| Reprodução | Endpoint que exige sessão, usa HTTP Range em vídeos e desativa cache compartilhado. O catálogo utiliza apenas URLs restritas à aplicação. |
| Currículo | Materiais usam IDs do grafo atual. O catálogo privado entra no cronograma e nos eventos de estudo existentes. Questões são relacionadas quando há vínculo curricular editorial. |

O progresso permanece no perfil local do navegador, inclusive o histórico das aulas privadas. Use um perfil de navegador separado em computadores compartilhados. O servidor verifica a integridade da transferência, e a validação de cada quadro e a triagem de PDFs continuam sendo atribuições editoriais.

### Configuração do operador

A Vercel deve usar a pasta restauracao como raiz. O build usa npm run build e exige os quatro fragmentos autorizados do acervo anterior. Esses fragmentos ficam fora do Git e são fornecidos no pacote de deploy.

Conecte um **Vercel Blob privado** ao projeto. Disponibilize BLOB_READ_WRITE_TOKEN apenas no ambiente servidor. Defina BBF_CONTENT_ACCESS_KEY com uma chave de alta entropia, preferencialmente 32 bytes aleatórios ou mais, no ambiente servidor. Enquanto essas variáveis estiverem ausentes, a central fica desativada e o BBF continua a funcionar.

### Limites e custos

| Opção | Avaliação |
|---|---|
| Vercel Blob privado | Adaptador implementado. No Hobby, a franquia publicada inclui 1 GB-mês de armazenamento e 10 GB de transferência Blob, além de limites de operações e infraestrutura. A central reserva até 750 MiB e 100 registros para o piloto. Turmas, tráfego e cotas compartilhadas seguem os limites do plano. [Preços](https://vercel.com/docs/vercel-blob/usage-and-pricing) |
| Supabase Storage Free | Oferece upload retomável. O teto de 50 MB por arquivo limita o uso com aulas longas. [Limites](https://supabase.com/docs/guides/storage/uploads/file-limits) |
| Cloudflare R2 Standard | A franquia publicada inclui 10 GB-mês, com limites para operações. Ativar exige configurar faturamento e permissões do bucket. [Preços](https://developers.cloudflare.com/r2/pricing/) |

A capacidade do lote real depende do tamanho dos arquivos. A cota local da central inclui reservas em andamento. O piloto ainda não tem liberação automática de reservas antigas ou permissões por estudante.

## Validação

O comando npm test na raiz executa as regressões e os testes da central. Os testes novos criam MP4 com FFmpeg, usam um armazenamento controlado e verificam autenticação e expiração, bloqueio de origem divergente, retomada após reiniciar a API, deduplicação, classificação, leitura por intervalo, associação de PDF e inclusão no cronograma. O comando npm run build em restauracao valida os fragmentos e compila o painel. A validação com o armazenamento da Vercel depende de um bucket privado ativo.

Na homologação, os 61 testes automatizados passaram. Um teste em Chromium com viewport móvel e a mesma política CSP da produção enviou um MP4 próprio em duas partes. O teste pausou a transferência, recarregou a página, selecionou o mesmo arquivo e confirmou que só a parte pendente foi enviada. O player reproduziu a aula pelo vínculo curricular. Após sair da biblioteca, o endpoint de mídia devolveu 401. No Chromium, as operações do provedor usaram armazenamento controlado para o teste.

### Validação de produção em 5 de dezembro de 2026

- [Central publicada](https://bbf-recuperacao.vercel.app/content-admin.html), build `3d2e337`, deploy `dpl_AgjBrMRRD4KPGzPui7g6VtGXd2G6`. A versão estável anterior `dpl_22ykbViqnwmRgkR14YPwn9uj3jHt` está disponível para rollback.
- Transferência real de um MP4 próprio de 3.121 bytes para o Vercel Blob privado, com token de upload restrito ao objeto. O servidor conferiu o SHA-256, disponibilizou a aula no assunto Trigonometria, devolveu os bytes completos e o intervalo solicitado com HTTP 206. Sem sessão, o mesmo vídeo devolveu 401. A demonstração foi ocultada do catálogo após a validação.
- Armazenamento criado no plano Hobby da conta existente. As credenciais da biblioteca estão no ambiente de produção. A chave de acesso está no painel de variáveis do projeto, sob BBF_CONTENT_ACCESS_KEY.
- Na primeira validação, o botão do visualizador do Telegram Web não disponibilizou um arquivo concluído à sessão de trabalho.

### Primeira importação real do Full EsPCEx

O comando **Download** no menu da miniatura da mensagem do Telegram Web disponibilizou os arquivos integrais das aulas 66, 67 e 68. Os três vídeos foram importados em produção no acervo privado, sob **Full EsPCEx · Teorema Militar**, com vínculo ao assunto de Trigonometria. São 208.736.773 bytes e aproximadamente 52 minutos e 35 segundos de vídeo. A aplicação conferiu SHA-256, duração e entrega por intervalo para os três materiais.

O índice da fila ultrapassou o limiar de compressão durante a primeira reserva. A leitura comprimida retornava um ETag diferente do objeto armazenado, impedindo gravações condicionais. A correção `012385c` lê o índice com `Accept-Encoding: identity` e mantém a proteção contra sobrescritas concorrentes. O deploy de produção dessa versão é `dpl_HCr2fxKi3GwKNQGqQVeiNG1cFJfm`.
