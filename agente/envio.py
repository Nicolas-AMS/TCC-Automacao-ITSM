"""Comunicacao autenticada do agente Python com a API do ITSM."""

import requests


def vincular_agente(url_api: str, codigo: str, nome: str) -> dict:
    resposta = requests.post(
        f"{url_api}/agente/vincular",
        json={"codigo": codigo, "nome": nome},
        timeout=10,
    )
    resposta.raise_for_status()
    return resposta.json()


def obter_proxima_coleta(url_api: str, token: str) -> dict | None:
    resposta = requests.get(
        f"{url_api}/agente/proxima",
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    )
    if resposta.status_code == 204:
        return None
    resposta.raise_for_status()
    return resposta.json()


def enviar_coleta(url_api: str, token: str, coleta_id: int, dados: dict) -> dict:
    resposta = requests.post(
        f"{url_api}/agente/coletas/{coleta_id}",
        headers={"Authorization": f"Bearer {token}"},
        json=dados,
        timeout=30,
    )
    resposta.raise_for_status()
    return resposta.json()
