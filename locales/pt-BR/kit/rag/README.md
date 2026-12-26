# kit/rag: migrado para sqlrecall

Este módulo é um snapshot congelado de uma versão anterior do motor de busca. O projeto independente e mantido é o **[sqlrecall (antes Shelfmark)](https://github.com/LucasSantana-Dev/sqlrecall)**.

O sqlrecall oferece busca híbrida BM25 e embeddings no SQLite, um servidor MCP, reindexação incremental e um harness público de avaliação. Siga o início rápido: instale `sqlrecall`, execute `sqlrecall-build` para criar `sources.yaml`, configure suas próprias fontes e reconstrua o índice. O primeiro download do modelo exige rede; a busca pode rodar offline depois.

O ForgeKit mantém a [entrada rag-index no catálogo](https://forgekit.lucassantana.tech/servers/rag-index/) para descoberta, agora apontando para `sqlrecall-mcp`. Configure o executável no cliente MCP seguindo a documentação do sqlrecall. Se utilizar o registro no gateway do ForgeKit, instale o executável e o índice no runtime do gateway, não apenas no host.

Os arquivos deste snapshot continuam disponíveis para consumidores existentes, mas não recebem correções ou novas funcionalidades. Não copie seus scripts em uma nova instalação.
