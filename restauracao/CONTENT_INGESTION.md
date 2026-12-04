# Biblioteca privada do BBF · ingestão local 1.0

O importador lê exportações oficiais do Telegram Desktop, arquivos e pastas locais. O acervo em disco fica sob o controle do estudante. O deploy público da Vercel contém os recursos da aplicação e o acervo autorizado que já fazia parte do BBF. Os dados, objetos de mídia e estados de importação da biblioteca privada ficam no computador.

## Como executar

Instale Node com suporte a ES modules e FFprobe no PATH. FFmpeg é necessário para rodar o teste de integração que cria um vídeo próprio. Os comandos a seguir partem da raiz do repositório. A pasta padrão dos objetos e do inventário fica em `~/.bbf-private-library`. Use `--store /pasta/privada` para escolher outro disco. Mantenha essa pasta fora de repositórios e diretórios sincronizados que possam ser compartilhados.

1. Exporte apenas a conversa autorizada no Telegram Desktop, incluindo os arquivos permitidos. O adaptador lê o `result.json` individual, JSON geral filtrando com `--channel`, páginas `messages.html`, uma pasta de arquivos, um arquivo individual ou um manifesto previamente preparado. [Exportação oficial do Telegram](https://core.telegram.org/import-export)
2. Faça um inventário de leitura. `node restauracao/scripts/content-library.mjs inspect --input /export/result.json --source "Meu curso"`
3. Importe o primeiro lote após conferir a permissão. `node restauracao/scripts/content-library.mjs import --input /export/result.json --source "Meu curso" --permission titular --limit 10`. Use `proprio` ou `licenca-livre` quando for o caso. A opção expressa a autorização já obtida. Para PDFs, acrescente `--kind pdf`. Arquivos ausentes ou incompatíveis ficam com erro ou aguardando revisão.
4. Revise a associação. `node restauracao/scripts/content-library.mjs approve --id IDENTIFICADOR --node mat.geo.trigonometria`. Use `--course`, `--teacher` e `--module` para registrar dados confirmados. Para reaproveitar questões existentes do BBF, `--lesson ID` aceita uma lista separada por vírgula com as chaves das aulas relacionadas.
5. Abra a biblioteca. `node restauracao/scripts/content-library.mjs serve`. O terminal exibe o endereço no loopback e um código aleatório para aquela execução. Abra **Aulas** para procurar por título, curso, professor, assunto ou objetivo. Também é possível abrir as aulas pelo assunto no currículo. Os blocos aprovados passam a estar disponíveis ao planejador local e ao estudo guiado. A revisão espaçada da aula segue o histórico do BBF.
6. Para retomar, pressione Ctrl+C uma vez para parar após o arquivo corrente. Repita a importação com a mesma fonte. `list` exporta o estado detalhado e `status` soma objetos físicos, bytes, horas disponíveis e duplicidades.

Um manifesto local editável pode ter `{"format":"bbf-content-manifest-v1","items":[{"ref":"videos/aula.mp4","originId":"aula-01","title":"Título"}]}`. O caminho deve ser relativo à pasta do manifesto. O importador rejeita referências externas, incluindo links simbólicos que resolvam fora da pasta. O código de acesso e o cookie do servidor local não são persistidos no inventário.

## Validação e reprodução

O sistema mantém estados distintos durante inventário, entrada, falha, duplicidade, revisão e disponibilidade. Identidade de origem e metadados do arquivo permitem retomar sem recopiá-lo. SHA-256 confirma igualdade de conteúdo, inclusive com nomes diferentes. O arquivo fica em uma única cópia por hash. A classificação sugere assunto e numeração com regras, exibe confiança e exige aprovação explícita. Versões parecidas podem ser sinalizadas sem mesclar os arquivos.

FFprobe inspeciona formato, duração, resolução e codecs. MP4 H.264/AAC e WebM com codecs compatíveis podem ser promovidos. A análise não decodifica todas as faixas até o fim. O importador não recomprime nem extrai arquivos RAR. PDFs passam por assinatura e podem ser vinculados como material. A conversão de listas em itens ativos, com diagramas e gabaritos verificados, é uma etapa editorial separada.

O servidor atende apenas o loopback e não oferece rotas de escrita administrativa. O catálogo e as mídias exigem cookie temporário. A mídia usa HTTP Range e respostas privadas sem cache. O player nativo oferece velocidade, salto, tela cheia e Picture-in-picture quando apoiados pelo navegador. O BBF registra posição, anotações, marcadores e estado de conclusão no dispositivo. O progresso do BBF em localhost é separado do armazenamento do domínio público. Use o backup JSON do BBF para transferir os dados entre origens. O servidor local não concede acesso por Wi‑Fi a outro dispositivo.

## Armazenamento

| Opção | Uso nesta fase |
|---|---|
| Disco local ou HD externo | Implementado. Sem nova assinatura. Capacidade depende do espaço disponível. Para backup, copie o diretório inteiro com o importador fechado. |
| Supabase Storage | Avaliado. Projetos Free limitam cada arquivo a 50 MB. [Limites oficiais do Supabase](https://supabase.com/docs/guides/storage/uploads/file-limits) |
| Cloudflare R2 | Alternativa para acesso remoto privado. O nível Standard tem franquia de 10 GB-mês e operações gratuitas limitadas. URLs assinadas podem dar acesso temporário a objetos. Requer decisão sobre hospedagem, identidade e custos fora da franquia. [Preços do R2](https://developers.cloudflare.com/r2/pricing/) |
| Google Drive | Alternativa existente para reprodução conforme permissão. A cota pessoal de até 15 GB é compartilhada com Gmail e Fotos. [Cota do Google](https://support.google.com/drive/answer/9312312) |

`node --test` cobre exportadores, deduplicação, integridade inicial, isolamento e requisições parciais. `scripts/private-library-smoke.mjs` usa mídia própria criada no teste e verifica o fluxo em Chromium desktop e mobile emulado. O piloto real do Telegram depende da permissão para copiar o lote encaminhado e dos arquivos correspondentes. Nenhum serviço externo de armazenamento foi ativado.
