"""Coleta informacoes de uso do armazenamento."""
from pathlib import Path

import psutil


def coletar() -> dict:
    uso = psutil.disk_usage(Path.home().anchor or "/")
    return {
        "total_gb": round(uso.total / (1024 ** 3), 2),
        "livre_gb": round(uso.free / (1024 ** 3), 2),
        "uso_percentual": uso.percent,
    }
