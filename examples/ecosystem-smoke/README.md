# Offline ecosystem smoke demo

Run a small synthetic workflow that connects the four distinct projects:
ForgeKit discovers the `rag-index` catalog entry; ShareKit installs and
reverts the ShareKit Profile; sqlrecall supplies cited MCP retrieval and
client-layer isolation to the installed memory scope gate.

## Prepare once

- macOS or Linux, Git, Bash, jq, Node.js 20+, Python 3.10+.
- Trusted local Git repositories containing the pinned commits below. They
  need not be checked out at those revisions: the demo reads committed
  snapshots only and ignores untracked working files.
- ShareKit's existing `node_modules` prepared from the pinned revision's
  lockfile (e.g. `npm ci` in a separate trusted checkout before going offline).
- An existing Python environment with sqlrecall dependencies prepared from
  its requirements, and the cached multilingual-e5-small sentence-transformers
  model snapshot. Pin the model directory for comparable results. The
  previous preparation steps may require network access; the demo itself
  performs no installation from a registry or model download.

| Project | Pinned commit |
| --- | --- |
| [ShareKit](https://github.com/LucasSantana-Dev/sharekit) | `a0d7004eccfdc9c5f81914fcb62fbd35f18edd87` |
| [ShareKit Profile](https://github.com/LucasSantana-Dev/sharekit-profile) | `3ad6354d5dbee003b470b14a6c6a815118ae6c82` |
| [sqlrecall](https://github.com/LucasSantana-Dev/sqlrecall) | `9c5b02858c4e5dfb8cfea05a8197c07be453c216` |

The Profile's exact commit is fetched from the provided **local** Git
repository into a detached, no-remote cache. This deliberately tests
ShareKit's cached-profile path, not network discovery or fresh remote
installation. ShareKit and sqlrecall source are exported from local Git
archives. The installed Node dependencies are read from your provided
ShareKit checkout; nothing installs or updates them.

## Run explicitly

From the ForgeKit checkout (replace the example paths with your prepared
inputs):

```bash
python3 examples/ecosystem-smoke/demo.py \
  --sharekit /path/to/sharekit \
  --profile /path/to/sharekit-profile \
  --sqlrecall /path/to/sqlrecall \
  --python /path/to/sqlrecall/venv/bin/python \
  --model /path/to/cached/multilingual-e5-small/snapshot
```

The model directory must exist already. The fixture uses the model offline
and disables reranking to avoid a second model download. The runner prints
the source revisions and runtime versions, then checks:

1. The maintained server is discoverable under ForgeKit's stable catalog ID.
2. ShareKit preview changes no fixture files. Default install leaves the
   synthetic Claude settings file untouched; explicit hook opt-in merges an
   existing setting and hook, and the install plan reports merged hooks rather
   than a skipped-hooks warning.
3. The real sqlrecall MCP process initializes, lists its tools and returns a
   cited synthetic marker for each of two clients. Passing the other client's
   working directory in the tool argument does not switch the active layer.
4. The installed Profile's `memory-scope-gate.sh` allows an own-client write
   request and denies a cross-client request. No actual memory write is made
   by the hook.
5. Incremental reindexing retrieves the revised marker and excludes the old
   marker. Final rollback restores all fixture file contents byte-for-byte
   outside ShareKit's own cache and backup bookkeeping.

Every run creates a fresh temporary HOME, RAG_HOME, RAG_DB, source configuration
and synthetic projects. Git is limited to the file transport. Hugging Face and
Transformers run in offline mode. The subprocess environment does not inherit
personal RAG configuration or API tokens. The temporary tree is cleaned up
when the script finishes (including after ordinary errors).

The script is deliberately opt-in, not part of the regular CI: it loads a
real cached embedding model. It uses trusted local executable dependencies,
not an OS security sandbox, and tests selected behaviors rather than claiming
production security, complete client isolation against an adversary, universal
provider compatibility, or a benchmark ranking improvement. It does not
exercise hosted gateway registration or the private rag-index corpus.

The pinned stable sqlrecall revision uses explicit directory globs because
directory-prefix wildcard expansion is a known issue (see
[sqlrecall #14](https://github.com/LucasSantana-Dev/sqlrecall/pull/14)). This demo
does not depend on that unmerged fix or change the retrieval evaluation gate.

## Reference run

The complete demo passed on macOS with Node 26.15.0, Python 3.14.11,
sentence-transformers 5.4.1 (the existing local environment, not a claim of
validation against every declared dependency version), and multilingual-e5-small
snapshot `614241f622f53c4eeff9890bdc4f31cfecc418b3`. Both client queries returned
their respective source citations; the cross-client hook request exited 2
(the own-client request exited 0). No fixture files remained changed after
rollback. Other platforms and runtime versions have not been exercised by
this reference run.

## Em português

Execute o script com os clones locais confiáveis, ambiente Python e modelo
já preparados. O teste usa exclusivamente dados sintéticos e um HOME
descartável, verifica a instalação com hooks opt-in, busca MCP com citações,
isolamento de dois clientes, bloqueio do hook, reindexação e rollback. Não
instala dependências, não altera seu harness e não comprova segurança de
produção. Os limites e as revisões fixadas estão na documentação acima.
