"""Exercise the seed entry point against a disposable monorepo without HTTP."""
import json
import os
from pathlib import Path
import runpy
import shutil
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch


class SeedCatalogTest(unittest.TestCase):
    def test_discovers_workspace_servers(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            seeds = root / "infra/gateway/seeds"
            servers = root / "packages/catalog/catalog/servers"
            seeds.mkdir(parents=True)
            servers.mkdir(parents=True)
            script = seeds / "seed.py"
            shutil.copyfile(Path(__file__).with_name("seed.py"), script)
            (seeds / "virtual-server.yaml").write_text(
                '{"name":"library","description":"fixture"}'
            )
            (servers / "sample.yaml").write_text(
                '{"id":"sample","transport":"stdio","command":"example"}'
            )

            httpx = MagicMock()
            client = httpx.Client.return_value.__enter__.return_value
            client.get.return_value.status_code = 200
            client.get.return_value.json.return_value = []
            client.post.return_value.json.return_value = {"id": "fixture"}
            # JSON is valid YAML. Keep the fixture independent of third-party packages.
            modules = {"httpx": httpx, "yaml": MagicMock(safe_load=json.loads)}
            env = {"GATEWAY_ADMIN_TOKEN": "fixture"}
            with patch.dict(sys.modules, modules), patch.dict(os.environ, env, clear=True):
                runpy.run_path(str(script), run_name="__main__")

            endpoints = [call.args[0] for call in client.post.call_args_list]
            self.assertEqual(endpoints, ["/servers", "/gateways"])
            self.assertEqual(client.post.call_args.kwargs["json"]["name"], "sample")


if __name__ == "__main__":
    unittest.main()
