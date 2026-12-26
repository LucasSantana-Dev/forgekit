# kit/rag: moved to sqlrecall

This module is a frozen snapshot of an earlier retrieval engine. The maintained, standalone project is **[sqlrecall (formerly Shelfmark)](https://github.com/LucasSantana-Dev/sqlrecall)**.

sqlrecall provides hybrid BM25 and embedding retrieval in SQLite, an MCP server, incremental reindexing, and a public evaluation harness. Follow its quickstart: install `sqlrecall`, run `sqlrecall-build` to create `sources.yaml`, configure your own sources, and rebuild. The first model download requires a network connection; retrieval can run offline afterwards.

ForgeKit keeps the existing [rag-index catalog entry](https://forgekit.lucassantana.tech/servers/rag-index/) for discovery, now pointing to `sqlrecall-mcp`. Configure that executable in your MCP client using the sqlrecall documentation. If you use ForgeKit's gateway registration, install the executable and index in the gateway runtime, not only on your host.

The files here remain available for existing consumers, but no fixes or features land in this snapshot. Do not copy its scripts into a new installation.
