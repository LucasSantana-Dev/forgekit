# kit/rag: moved to LoreKite

This module is a frozen snapshot of an earlier retrieval engine. The maintained, standalone project is **[LoreKite (formerly SQLRecall)](https://github.com/LucasSantana-Dev/lorekite)**.

LoreKite provides hybrid BM25 and embedding retrieval in SQLite, an MCP server, incremental reindexing, and a public evaluation harness. Clone the linked repository. In a Python 3.10+ virtual environment at the checkout root, run `python -m pip install -e .` and `lorekite-build --help`. Edit `~/.sqlrecall/sources.yaml` (or `$RAG_HOME/sources.yaml`), then run `lorekite-build`. The first model download requires a network connection; retrieval can run offline afterwards.

ForgeKit keeps the existing [rag-index catalog entry](https://forgekit.lucassantana.tech/servers/rag-index/) for discovery, using the compatible command `sqlrecall-mcp`. Configure that executable in your MCP client using the LoreKite documentation. If you use ForgeKit's gateway registration, install the executable and index in the gateway runtime, not only on your host.

The files here remain available for existing consumers, but no fixes or features land in this snapshot. Do not copy its scripts into a new installation.
