---
name: toolkit-version-check
description: Detect and fix version drift between ai-dev-toolkit (canonical) and ai-dev-toolkit-setup (installer) repos
triggers:
  - check toolkit version drift
  - is setup version stale
  - sync toolkit-setup version
---

Para comparar a versão fixada com as versões publicadas, consulte o [script de sincronização](../../../../../packages/setup/scripts/sync-toolkit-version.py).
