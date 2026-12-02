"""Interface desktop mínima do agente ITSM para Windows."""

import platform
import threading
import tkinter as tk
from tkinter import messagebox

import requests

try:
    from .monitor import (
        INTERVALO_CONSULTA_SEGUNDOS,
        carregar_configuracao,
        coletar_tudo,
        configurar_autostart,
        salvar_configuracao,
        vincular,
    )
    from .envio import enviar_coleta, obter_proxima_coleta
except ImportError:  # execução direta no instalador
    from monitor import (
        INTERVALO_CONSULTA_SEGUNDOS,
        carregar_configuracao,
        coletar_tudo,
        configurar_autostart,
        salvar_configuracao,
        vincular,
    )
    from envio import enviar_coleta, obter_proxima_coleta


class ClienteITSM:
    def __init__(self, root: tk.Tk, backend_padrao: str) -> None:
        self.root = root
        self.backend_padrao = backend_padrao.rstrip("/")
        self.executando = False
        self.thread = None

        root.title("ITSM - Agente do computador")
        root.geometry("460x300")
        root.resizable(False, False)

        tk.Label(root, text="Análise automática do computador", font=("Segoe UI", 16, "bold")).pack(pady=(18, 8))
        tk.Label(root, text="Informe o código exibido em Configurações > Análise automática.").pack()

        formulario = tk.Frame(root)
        formulario.pack(pady=12)
        tk.Label(formulario, text="Código:").grid(row=0, column=0, padx=5)
        self.codigo = tk.Entry(formulario, width=34)
        self.codigo.grid(row=0, column=1)

        tk.Label(formulario, text="Servidor:").grid(row=1, column=0, padx=5, pady=8)
        self.backend = tk.Entry(formulario, width=34)
        self.backend.insert(0, backend_padrao)
        self.backend.grid(row=1, column=1)

        self.botao_vincular = tk.Button(root, text="Vincular computador", command=self.parear)
        self.botao_vincular.pack(pady=4)

        self.status = tk.Label(root, text="Verificando vinculação...", wraplength=420)
        self.status.pack(pady=12)

        root.protocol("WM_DELETE_WINDOW", self.fechar_para_segundo_plano)
        root.after(100, self.iniciar_se_vinculado)

    def fechar_para_segundo_plano(self) -> None:
        self.root.withdraw()

    def iniciar_se_vinculado(self) -> None:
        try:
            configuracao = carregar_configuracao()
            self.backend.delete(0, tk.END)
            self.backend.insert(0, configuracao["url_api"])
            self.status.configure(text="Computador vinculado. Agente ativo em segundo plano.")
            self.botao_vincular.configure(text="Alterar vinculação")
            self.iniciar_monitor(configuracao)
        except (RuntimeError, OSError, ValueError):
            self.status.configure(text="Computador ainda não vinculado.")

    def parear(self) -> None:
        codigo = self.codigo.get().strip()
        backend = self.backend.get().strip().rstrip("/")
        if len(codigo) != 64:
            messagebox.showwarning("Código inválido", "Cole o código completo exibido nas configurações.")
            return

        self.botao_vincular.configure(state="disabled")
        self.status.configure(text="Confirmando vinculação...")

        def tarefa():
            try:
                vincular(codigo, backend)
                configuracao = carregar_configuracao()
                self.root.after(0, lambda: self.status.configure(text="Computador vinculado. Agente ativo em segundo plano."))
                self.iniciar_monitor(configuracao)
            except (OSError, RuntimeError, ValueError, requests.RequestException, KeyError) as erro:
                self.root.after(0, lambda: messagebox.showerror("Não foi possível vincular", str(erro)))
                self.root.after(0, lambda: self.status.configure(text="Falha no pareamento."))
            finally:
                self.root.after(0, lambda: self.botao_vincular.configure(state="normal"))

        threading.Thread(target=tarefa, daemon=True).start()

    def iniciar_monitor(self, configuracao: dict) -> None:
        if self.executando:
            return
        self.executando = True

        def monitorar():
            url_api = configuracao["url_api"].rstrip("/")
            token = configuracao["token"]
            while self.executando:
                try:
                    coleta = obter_proxima_coleta(url_api, token)
                    if coleta is None:
                        threading.Event().wait(INTERVALO_CONSULTA_SEGUNDOS)
                        continue
                    dados = coletar_tudo()
                    enviar_coleta(url_api, token, coleta["id"], dados)
                    self.root.after(0, lambda: self.status.configure(
                        text=f"Análise do chamado #{coleta['chamadoId']} enviada."
                    ))
                except (requests.RequestException, OSError, RuntimeError, ValueError) as erro:
                    self.root.after(0, lambda: self.status.configure(text=f"Aguardando servidor: {erro}"))
                    threading.Event().wait(INTERVALO_CONSULTA_SEGUNDOS)

        self.thread = threading.Thread(target=monitorar, daemon=True)
        self.thread.start()


def main() -> None:
    import os
    backend = os.environ.get("ITSM_BACKEND_URL", "http://localhost:3000/api")
    root = tk.Tk()
    ClienteITSM(root, backend)
    root.mainloop()


if __name__ == "__main__":
    main()
