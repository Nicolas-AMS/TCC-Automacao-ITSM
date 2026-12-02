import os
import unittest
from pathlib import PureWindowsPath
from unittest import mock

from agente.monitor import caminho_configuracao, caminho_startup


class TestAgenteWindows(unittest.TestCase):
    def test_caminho_configuracao_usa_localappdata(self):
        original = os.environ.get("LOCALAPPDATA")
        os.environ["LOCALAPPDATA"] = r"C:\Users\Teste\AppData\Local"
        try:
            self.assertEqual(
                caminho_configuracao(),
                PureWindowsPath(r"C:\Users\Teste\AppData\Local") / "TCC-Automacao-ITSM" / "agente.json",
            )
        finally:
            if original is None:
                os.environ.pop("LOCALAPPDATA", None)
            else:
                os.environ["LOCALAPPDATA"] = original

    def test_caminho_startup_esta_disponivel_no_windows(self):
        original_appdata = os.environ.get("APPDATA")
        os.environ["APPDATA"] = r"C:\Users\Teste\AppData\Roaming"
        with mock.patch("agente.monitor.os.name", "nt"):
            self.assertEqual(
                caminho_startup(),
                PureWindowsPath(r"C:\Users\Teste\AppData\Roaming")
                / "Microsoft"
                / "Windows"
                / "Start Menu"
                / "Programs"
                / "Startup"
                / "TCC-Automacao-ITSM.cmd",
            )
        if original_appdata is None:
            os.environ.pop("APPDATA", None)
        else:
            os.environ["APPDATA"] = original_appdata


if __name__ == "__main__":
    unittest.main()
