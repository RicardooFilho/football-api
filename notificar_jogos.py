import os
import subprocess
import sys
import requests
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

TIMEZONE = "America/Sao_Paulo"

LIGAS = {
    71:  "Brasileirão Série A",
    13:  "Libertadores",
    11:  "Sul-Americana",
    73:  "Copa do Brasil",
    475: "Paulistão",
    39:  "Premier League",
    140: "La Liga",
    78:  "Bundesliga",
    61:  "Ligue 1",
    135: "Serie A (Itália)",
    2:   "Champions League",
}

API_FOOTBALL_URL = "https://v3.football.api-sports.io/fixtures"
PASTA_WHATSAPP = Path(__file__).resolve().parent / "whatsapp"

def buscar_jogos_do_dia(api_key: str) -> list[dict]:


    hoje = datetime.now(ZoneInfo(TIMEZONE)).strftime("%Y-%m-%d")

    headers = {"x-apisports-key": api_key}
    params = {"date": hoje, "timezone": TIMEZONE}

    resp = requests.get(API_FOOTBALL_URL, headers=headers, params=params, timeout=30)
    resp.raise_for_status()
    dados = resp.json()

    if dados.get("errors"):
        raise RuntimeError(f"API retornou erro: {dados['errors']}")

    todos_os_jogos = dados.get("response", [])

    jogos_filtrados = [
        jogo for jogo in todos_os_jogos
        if jogo["league"]["id"] in LIGAS
    ]

    return jogos_filtrados


def formatar_mensagem(jogos: list[dict]) -> str:
    """Monta uma única mensagem com o cabeçalho da data e todas as ligas do dia."""

    hoje_formatado = datetime.now(ZoneInfo(TIMEZONE)).strftime("%d/%m/%Y")

    if not jogos:
        return "Nenhum jogo das ligas acompanhadas hoje."

    jogos_por_liga: dict[int, list[dict]] = {}
    for jogo in jogos:
        liga_id = jogo["league"]["id"]
        jogos_por_liga.setdefault(liga_id, []).append(jogo)

    linhas = [f"⚽ *Jogos de hoje ({hoje_formatado})*"]

    for liga_id, nome_liga in LIGAS.items():
        if liga_id not in jogos_por_liga:
            continue

        linhas += ["", f"🏆 *{nome_liga}*"]

        jogos_da_liga = sorted(
            jogos_por_liga[liga_id],
            key=lambda j: j["fixture"]["timestamp"]
        )

        for jogo in jogos_da_liga:
            horario = datetime.fromtimestamp(
                jogo["fixture"]["timestamp"], tz=ZoneInfo(TIMEZONE)
            ).strftime("%H:%M")
            time_casa = jogo["teams"]["home"]["name"]
            time_fora = jogo["teams"]["away"]["name"]
            linhas.append(f"{horario} - {time_casa} x {time_fora}")

    return "\n".join(linhas)


def enviar_whatsapp(mensagem: str, destinos: list[str]) -> None:
    """Envia pelo WhatsApp conectado (whatsapp/enviar.mjs). Levanta erro se falhar."""

    resultado = subprocess.run(
        ["node", str(PASTA_WHATSAPP / "enviar.mjs"), *destinos],
        input=mensagem,
        text=True,
        encoding="utf-8",
        timeout=180,
    )
    if resultado.returncode != 0:
        raise RuntimeError(f"Falha no envio pelo WhatsApp (código {resultado.returncode})")


def main():
    api_key = os.environ.get("API_FOOTBALL_KEY")
    destinos = [d.strip() for d in os.environ.get("WHATSAPP_DESTINOS", "").split(",") if d.strip()]

    faltando = [
        nome for nome, valor in [
            ("API_FOOTBALL_KEY", api_key),
            ("WHATSAPP_DESTINOS", destinos),
        ] if not valor
    ]
    if faltando:
        print(f"ERRO: variáveis de ambiente faltando: {', '.join(faltando)}")
        sys.exit(1)

    print(f"[{datetime.now(ZoneInfo(TIMEZONE)):%d/%m/%Y %H:%M}] Buscando jogos do dia...")
    jogos = buscar_jogos_do_dia(api_key)
    print(f"{len(jogos)} jogo(s) encontrado(s) nas ligas acompanhadas.")

    mensagem = formatar_mensagem(jogos)
    print("----------------------------------")
    print(mensagem)
    print("----------------------------------")

    enviar_whatsapp(mensagem, destinos)
    print("Mensagem enviada pelo WhatsApp.")


if __name__ == "__main__":
    main()
