# ITA Prep

Reconstrução independente de uma plataforma de preparação para o ITA. Inclui cronograma, catálogo de aulas, apostilas, banco de questões, simulados, relatórios, conquistas, configurações e armazenamento SQLite.

## Executar

Requer Node.js 22.13 ou superior. No ZIP, entre na pasta `reconstructed`. No repositório GitHub, execute na raiz.

```bash
npm start
npm test
```

Abra http://127.0.0.1:4317. Nenhuma instalação de dependências é necessária. O servidor usa o perfil local de uma pessoa, em `data/study.sqlite`. `PORT` e `STUDY_DB` permitem usar outra porta ou arquivo. A configuração de rede restringe a escuta ao próprio computador.

O catálogo de demonstração inclui seis aulas textuais, seis resumos e doze questões autorais. Progresso, notas, comentários e respostas persistem no SQLite. Para reproduzir um fluxo completo, abra uma aula pelo cronograma, marque como concluída, inicie uma prática, responda e finalize para atualizar as métricas.

## Importar conteúdo autorizado

Use `STUDY_CATALOG=/caminho/catalogo.json` e `STUDY_MEDIA=/caminho/para/midias`. Defina também um `STUDY_DB` separado ao trocar o corpus. Veja `catalog.example.json`. O manifesto substitui todos os dados de demonstração. Arquivos de mídia ficam fora do repositório. Nomes de arquivos aceitam minúsculas, dígitos e hífens, mais a extensão mp4, webm ou pdf. Matérias aceitas são Matemática, Física e Química. Questões usam índice de resposta a partir de zero.

## Documentação

- INVENTORY.md detalha rotas, fluxos e grau de reconstrução.
- ARCHITECTURE.md, API_MAP.md e DATA_MODEL.md descrevem arquitetura e contratos.
- REVERSE_ENGINEERING.md registra evidências e limitações.
- INTEGRATION_PLAN.md descreve uma futura conexão opcional com Studium.

Separação dos artefatos no ZIP: `reconstructed/` é o código novo, `recovered/` contém o inventário de evidências do browser e `screenshots/` contém as referências visuais. Login multiusuário, migração do acervo original, cobrança e dados históricos exigem implementação ou fontes adicionais.
