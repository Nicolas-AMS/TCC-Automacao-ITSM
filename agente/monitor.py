"""
Agente local que coleta informacoes tecnicas quando ha um chamado pendente.

Vincule uma vez com --vincular e mantenha o processo rodando para atender
automaticamente as solicitacoes da conta vinculada.
"""

import argparse
import json
import os
import platform
import sys
import time
from pathlib import Path, PureWindowsPath

import requests
import psutil

try:
    from .coleta import cpu, disco, processos, ram, rede, sistema
    from .envio import enviar_coleta, obter_proxima_coleta, vincular_agente
except ImportError:  # pragma: no cover - suporte para execucao direta como script
    from coleta import cpu, disco, processos, ram, rede, sistema
    from envio import enviar_coleta, obter_proxima_coleta, vincular_agente

INTERVALO_CONSULTA_SEGUNDOS = 5


def caminho_configuracao() -> Path | PureWindowsPath:
    pasta_local = os.environ.get("LOCALAPPDATA")
    if os.name == "nt":
        base = Path(pasta_local) if pasta_local else Path.home() / "AppData" / "Local"
    else:
        base = PureWindowsPath(pasta_local) if pasta_local else PureWindowsPath("C:/Users/Default/AppData/Local")
    return base / "TCC-Automacao-ITSM" / "agente.json"


def caminho_startup() -> Path | PureWindowsPath:
    if os.name == "nt":
        appdata = os.environ.get("APPDATA")
        if sys.platform == "win32":
            base = Path(appdata) if appdata else Path.home() / "AppData" / "Roaming"
        else:
            base = PureWindowsPath(appdata) if appdata else PureWindowsPath("C:/Users/Default/AppData/Roaming")
        return base / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup" / "TCC-Automacao-ITSM.cmd"
    appdata = os.environ.get("APPDATA")
    base = PureWindowsPath(appdata) if appdata else PureWindowsPath("C:/Users/Default/AppData/Roaming")
    return base / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup" / "TCC-Automacao-ITSM.cmd"


def configurar_autostart() -> None:
    destino = caminho_startup()
    destino.parent.mkdir(parents=True, exist_ok=True)

    if os.name == "nt":
        if getattr(sys, "frozen", False):
            executavel = Path(sys.executable).resolve()
            comando = (
                "@echo off\r\n"
                f'start "" "{executavel}"\r\n'
            )
        else:
            executavel = Path(sys.executable).resolve()
            script = Path(__file__).resolve()
            comando = (
                "@echo off\r\n"
                f'start "" "{executavel}" "{script}"\r\n'
            )
        destino.write_text(comando, encoding="utf-8")
        return

    destino.write_text(
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=TCC-Automacao-ITSM\n"
        "Exec=python3 \"{script}\"\n"
        "Terminal=false\n"
        "X-GNOME-Autostart-enabled=true\n".format(script=Path(__file__).resolve()),
        encoding="utf-8",
    )


def salvar_configuracao(configuracao: dict) -> None:
    destino = caminho_configuracao()
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporario = destino.with_suffix(".tmp")
    temporario.write_text(json.dumps(configuracao), encoding="utf-8")
    temporario.replace(destino)
    if os.name != "nt":
        destino.chmod(0o600)


def carregar_configuracao() -> dict:
    caminho = caminho_configuracao()
    if not caminho.is_file():
        raise RuntimeError(
            "Agente ainda nao vinculado. Gere um codigo em Configuracoes > "
            "Analise automatica do computador."
        )
    configuracao = json.loads(caminho.read_text(encoding="utf-8"))
    if not isinstance(configuracao, dict) or not configuracao.get("token") or not configuracao.get("url_api"):
        raise RuntimeError(f"Arquivo de configuracao invalido: {caminho}")
    return configuracao


def coletar_tudo() -> dict:
    return {
        "cpu": cpu.coletar(),
        "ram": ram.coletar(),
        "disco": disco.coletar(),
        "rede": rede.coletar(),
        "sistema": sistema.coletar(),
        "processos": processos.coletar(),
    }


def vincular(codigo: str, url_api: str) -> None:
    resposta = vincular_agente(url_api, codigo, platform.node() or "Computador Windows")
    salvar_configuracao({"url_api": url_api, "token": resposta["token"]})
    configurar_autostart()
    print(f"Agente vinculado. Credencial salva em: {caminho_configuracao()}")
    print(f"Inicializacao em segundo plano configurada em: {caminho_startup()}")
    print("O cliente agora permanece ativo sem exigir Bash ou terminal aberto.")


def executar() -> None:
    configuracao = carregar_configuracao()
    url_api = configuracao["url_api"].rstrip("/")
    token = configuracao["token"]
    print("Agente ativo. Aguardando chamados para analisar...")

    while True:
        try:
            coleta = obter_proxima_coleta(url_api, token)
            if coleta is None:
                time.sleep(INTERVALO_CONSULTA_SEGUNDOS)
                continue

            print(f"Analisando chamado #{coleta['chamadoId']}...")
            try:
                dados = coletar_tudo()
            except (psutil.Error, OSError, RuntimeError, ValueError) as erro:
                enviar_coleta(
                    url_api,
                    token,
                    coleta["id"],
                    {"erro": f"Falha ao coletar dados do computador: {erro}"},
                )
                print("A coleta falhou; o erro foi registrado no chamado.")
                continue

            enviar_coleta(url_api, token, coleta["id"], dados)
            print(f"Analise do chamado #{coleta['chamadoId']} enviada.")
        except requests.RequestException as erro:
            print(f"Falha de comunicacao com o servidor: {erro}", file=sys.stderr)
            time.sleep(INTERVALO_CONSULTA_SEGUNDOS)


def main() -> None:
    parser = argparse.ArgumentParser(description="Agente de coleta de hardware do ITSM")
    parser.add_argument("--vincular", metavar="CODIGO", help="Vincula este computador a uma conta")
    parser.add_argument(
        "--backend",
        default=os.environ.get("ITSM_BACKEND_URL", "http://localhost:3000/api"),
        help="URL base da API do ITSM (padrao: http://localhost:3000/api)",
    )
    parser.add_argument(
        "--instalar-autoexec",
        action="store_true",
        help="Registra o agente para iniciar automaticamente em segundo plano no login do sistema.",
    )
    parser.add_argument(
        "--cliente-desktop",
        action="store_true",
        help="Abre a interface desktop de pareamento e execução em segundo plano.",
    )
    argumentos = parser.parse_args()

    if argumentos.instalar_autoexec:
        configurar_autostart()
        print(f"Autoexecucao configurada em: {caminho_startup()}")
        return

    if argumentos.cliente_desktop:
        try:
            from .cliente_windows import main as iniciar_cliente
        except ImportError:
            from cliente_windows import main as iniciar_cliente
        iniciar_cliente()
        return

    try:
        if argumentos.vincular:
            vincular(argumentos.vincular, argumentos.backend.rstrip("/"))
        else:
            executar()
    except (OSError, RuntimeError, ValueError, requests.RequestException, KeyError) as erro:
        print(f"Agente nao iniciado: {erro}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
