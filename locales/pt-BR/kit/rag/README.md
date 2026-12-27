# kit/rag: migrado para LoreKite

Este módulo é um snapshot congelado de uma versão anterior do motor de busca. O projeto independente e mantido é o **[LoreKite (antes SQLRecall)](https://github.com/LucasSantana-Dev/lorekite)**.

O LoreKite oferece busca híbrida BM25 e embeddings no SQLite, um servidor MCP, reindexação incremental e um harness público de avaliação. Clone o repositório indicado. Na raiz do clone, com um ambiente virtual Python 3.10+ ativo, execute `python -m pip install -e .` e `lorekite-build --help`. Edite `~/.sqlrecall/sources.yaml` (ou `$RAG_HOME/sources.yaml`) e execute `lorekite-build`. O primeiro download do modelo exige rede; a busca pode rodar offline depois.

O ForgeKit mantém a [entrada rag-index no catálogo](https://forgekit.lucassantana.tech/servers/rag-index/) para descoberta, com o comando compatível `sqlrecall-mcp`. Configure o executável no cliente MCP seguindo a documentação do LoreKite. Se utilizar o registro no gateway do ForgeKit, instale o executável e o índice no runtime do gateway, não apenas no host.

Os arquivos deste snapshot continuam disponíveis para consumidores existentes, mas não recebem correções ou novas funcionalidades. Não copie seus scripts em uma nova instalação.
