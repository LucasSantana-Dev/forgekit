#!/usr/bin/env python3
"""Opt-in offline smoke test of ForgeKit discovery, ShareKit, Profile and sqlrecall."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHAREKIT = "a0d7004eccfdc9c5f81914fcb62fbd35f18edd87"
PROFILE = "3ad6354d5dbee003b470b14a6c6a815118ae6c82"
SQLRECALL = "9c5b02858c4e5dfb8cfea05a8197c07be453c216"
OWNER = "LucasSantana-Dev"
SETTINGS = b'{"customSetting":"keep-me","hooks":{"SessionStart":[{"matcher":"local","hooks":[{"type":"command","command":"printf local"}]}]}}\n'


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(args, env, cwd, *, input=None, expected=0, timeout=120):
    result = subprocess.run(
        [str(a) for a in args], env=env, cwd=cwd, input=input,
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout,
    )
    require(result.returncode == expected, f"{Path(str(args[0])).name} exit {result.returncode}, expected {expected}:\n{result.stderr[-1600:]}\n{result.stdout[-1000:]}")
    return result


def archive(repo, sha, dest, env):
    dest.mkdir()
    raw = subprocess.check_output(["git", "-C", str(repo), "archive", "--format=tar", sha], env=env)
    with tarfile.open(fileobj=io.BytesIO(raw)) as tar:
        for member in tar:
            path = dest / member.name
            require(path.resolve().is_relative_to(dest.resolve()), "unsafe archive path")
            if member.isdir():
                path.mkdir(parents=True, exist_ok=True)
            else:
                require(member.isfile(), "snapshot contains an unsupported link or special file")
                path.parent.mkdir(parents=True, exist_ok=True)
                with tar.extractfile(member) as source, path.open("xb") as target:
                    shutil.copyfileobj(source, target)


def manifest(home):
    """Compare actual files outside ShareKit's own cache/backup bookkeeping."""
    return {
        p.relative_to(home).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in home.rglob("*")
        if p.is_file() and ".sharekit" not in p.relative_to(home).parts
    }


def tool_call(python, source, cwd, other, env, expected_marker, forbidden_markers):
    requests = [
        {"jsonrpc": "2.0", "id": 1, "method": "initialize",
         "params": {"protocolVersion": "2025-06-18", "clientInfo": {"name": "ecosystem-smoke"}}},
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
        {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {
            "name": "rag_query", "arguments": {"query": "What is the deployment approval marker?",
            "scope_types": ["memory"], "cwd": str(other), "rerank": False}}},
    ]
    result = run([python, source / "mcp_server.py"], env, cwd,
                 input="\n".join(map(json.dumps, requests)) + "\n")
    replies = {}
    for line in result.stdout.splitlines():
        if line.startswith("{"):
            response = json.loads(line)
            if "id" in response:
                replies[response["id"]] = response
    require(replies[1]["result"]["serverInfo"]["name"] == "sqlrecall", "unexpected MCP server")
    require(any(tool["name"] == "rag_query" for tool in replies[2]["result"]["tools"]), "rag_query missing")
    text = replies[3]["result"]["content"][0]["text"]
    require(expected_marker in text and "runbook.md:" in text, "missing own marker or source citation")
    require(all(marker not in text for marker in forbidden_markers), "cross-client or stale marker leaked")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for key in ("sharekit", "profile", "sqlrecall", "python", "model"):
        ap.add_argument(f"--{key}", type=Path, required=True)
    args = ap.parse_args()
    # Keep the venv launcher path, not its symlink target (which loses the venv).
    python = args.python.expanduser().absolute()
    model = args.model.expanduser().resolve()
    repos = {key: getattr(args, key).expanduser().resolve() for key in ("sharekit", "profile", "sqlrecall")}
    dependencies = repos["sharekit"] / "node_modules"
    require(python.is_file(), "provide the sqlrecall dependency environment's Python")
    require(model.is_dir() and (model / "modules.json").is_file(), "provide an existing local sentence-transformers model snapshot")
    require((dependencies / "tsx").is_dir(), "prepare ShareKit node_modules at its pinned revision first")
    for cmd in ("node", "git", "bash", "jq"):
        require(shutil.which(cmd), f"missing prerequisite: {cmd}")

    catalog = json.loads((ROOT / "packages/catalog/catalog/index.json").read_text())
    entry = next(e for e in catalog["entries"] if e["id"] == "rag-index" and e["kind"] == "server")
    require("sqlrecall" in entry["name"] and "context-rag-launchpad" in entry["collectionMembership"],
            "ForgeKit discovery lost the maintained server")
    print("PASS ForgeKit catalog: stable rag-index ID discovers sqlrecall")
    print(f"Pinned source commits: ShareKit {SHAREKIT}, Profile {PROFILE}, sqlrecall {SQLRECALL}")

    with tempfile.TemporaryDirectory(prefix="forgekit-ecosystem-") as tmp:
        root = Path(tmp).resolve()
        home, rag, sharekit, sqlrecall = [root / name for name in ("home", "rag", "sharekit", "sqlrecall")]
        settings = home / ".claude/settings.json"
        settings.parent.mkdir(parents=True)
        settings.write_bytes(SETTINGS)
        before = manifest(home)
        rag.mkdir()
        template = root / "git-template"
        template.mkdir()
        env = {
            "PATH": os.environ["PATH"], "HOME": str(home), "USERPROFILE": str(home),
            "XDG_CONFIG_HOME": str(root / "xdg-config"), "XDG_CACHE_HOME": str(root / "xdg-cache"),
            "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_TEMPLATE_DIR": str(template), "GIT_ALLOW_PROTOCOL": "file", "GIT_TERMINAL_PROMPT": "0",
            "RAG_HOME": str(rag), "RAG_DB": str(rag / "index.sqlite"), "RAG_SOURCES": str(rag / "sources.yaml"),
            "RAG_MODEL": str(model), "HF_HOME": str(root / "hf"), "HF_HUB_OFFLINE": "1",
            "TRANSFORMERS_OFFLINE": "1", "HF_HUB_DISABLE_TELEMETRY": "1",
            "PYTHONDONTWRITEBYTECODE": "1", "TSX_DISABLE_CACHE": "1",
        }
        archive(repos["sharekit"], SHAREKIT, sharekit, env)
        archive(repos["sqlrecall"], SQLRECALL, sqlrecall, env)
        (sharekit / "node_modules").symlink_to(dependencies, target_is_directory=True)
        # Seed a detached, no-remote cache with the exact profile commit;
        # ShareKit's offline fallback will use it without contacting GitHub.
        cache = home / ".sharekit/profiles" / OWNER
        cache.mkdir(parents=True)
        run(["git", "init", "--quiet", cache], env, root)
        run(["git", "fetch", "--depth=1", "--no-tags", repos["profile"], PROFILE], env, cache)
        run(["git", "checkout", "--detach", "FETCH_HEAD"], env, cache)
        require(run(["git", "rev-parse", "HEAD"], env, cache).stdout.strip() == PROFILE, "profile pin mismatch")
        version = run([python, "-c", "import sys,importlib.metadata as m; print(sys.version.split()[0], m.version('sentence-transformers'))"], env, root)
        print("Runtime: Python + sentence-transformers", version.stdout.strip(),
              "; Node", run(["node", "--version"], env, root).stdout.strip())

        def cli(*command):
            return run(["node", "--import", "tsx", "src/index.ts", *command], env, sharekit)

        cli("preview", OWNER)
        require(manifest(home) == before, "preview mutated HOME files")
        print("PASS ShareKit preview preserved all fixture files")
        cli("install", OWNER, "--yes")
        require(settings.read_bytes() == SETTINGS, "hooks were not opt-in")
        cli("rollback", OWNER, "--yes")
        require(manifest(home) == before, "default install did not roll back")
        print("PASS default install preserved settings; rollback restored fixture")
        opted_in = cli("install", OWNER, "--include-hooks", "--yes").stdout
        require("merged (hooks)" in opted_in, "opted-in plan did not report merged hooks")
        require("skipped without --include-hooks" not in opted_in
                and "Hook configuration files (settings.json / hooks.json) can run shell commands; skipped" not in opted_in,
                "opted-in plan incorrectly reported skipped hooks")
        config = json.loads(settings.read_text())
        require(config["customSetting"] == "keep-me", "existing setting lost")
        require(config["hooks"]["SessionStart"][0] == json.loads(SETTINGS)["hooks"]["SessionStart"][0],
                "existing hook lost")
        require("memory-scope-gate.sh" in json.dumps(config["hooks"]), "requested Profile hook not registered")
        print("PASS explicit hooks opt-in reported merged hooks, preserved settings and registered memory gate")

        a, b, general = root / "proj-a", root / "proj-b", root / "general"
        for project, marker in ((a, "AMBER-ALPHA-739"), (b, "COBALT-BETA-842")):
            memory = project / "memory"
            memory.mkdir(parents=True)
            (memory / "runbook.md").write_text(f"# Synthetic runbook\n\nThe deployment approval marker is {marker}.\n")
        general.mkdir()
        (general / "standards.md").write_text("# Synthetic standards\n\nUse explicit citations.\n")
        # Explicit globs: the stable revision does not correctly expand a
        # directory-prefix wildcard such as proj-*/memory/*.md.
        sources = {
            "repos": [],
            "sources": [{"type": "memory", "glob": str(p / "memory/*.md")} for p in (a, b)]
                       + [{"type": "standards", "glob": str(general / "*.md")}],
            "clients": {"alpha": {"roots": [str(a)]}, "beta": {"roots": [str(b)]}},
        }
        (rag / "sources.yaml").write_text(json.dumps(sources))
        run([python, sqlrecall / "indexer.py"], env, root)
        tool_call(python, sqlrecall, a, b, env, "AMBER-ALPHA-739", ["COBALT-BETA-842"])
        tool_call(python, sqlrecall, b, a, env, "COBALT-BETA-842", ["AMBER-ALPHA-739"])
        print("PASS MCP: both clients received cited own markers, not foreign markers (even with foreign cwd argument)")

        hook = home / ".claude/hooks/memory-scope-gate.sh"
        for dest, code in ((a / "memory/new.md", 0), (b / "memory/new.md", 2)):
            payload = json.dumps({"tool_name": "Write", "tool_input": {"file_path": str(dest), "content": "# Synthetic note"}})
            run(["bash", hook], env, a, input=payload, expected=code)
            require(not dest.exists(), "hook unexpectedly performed a write")
        print("PASS installed Profile hook: own write allowed, cross-client write blocked; no actual write")

        note = a / "memory/runbook.md"
        note.write_text(note.read_text().replace("AMBER-ALPHA-739", "AMBER-ALPHA-901"))
        run([python, sqlrecall / "indexer.py", "--incremental", note], env, root)
        tool_call(python, sqlrecall, a, b, env, "AMBER-ALPHA-901", ["AMBER-ALPHA-739", "COBALT-BETA-842"])
        print("PASS incremental reindex replaced the old marker")
        cli("rollback", OWNER, "--yes")
        require(manifest(home) == before, "rollback did not restore fixture byte-for-byte")
        print("PASS final rollback restored all fixture file bytes; ShareKit bookkeeping excluded")
    print("PASS temporary HOME and RAG databases removed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
