# ⚽ Football Match Notifier — Notificador de Jogos via WhatsApp

Automação que consulta diariamente as principais ligas de futebol do mundo e posta um resumo formatado dos jogos do dia direto num grupo do WhatsApp, sem custo, rodando numa VM Always Free da Oracle Cloud.

```
⚽ Jogos de hoje (21/07/2026)

🏆 Brasileirão Série A
19:30 - Atlético-MG x Bahia

🏆 Sul-Americana
19:00 - Club Nacional x Tigre
21:30 - UCV x Santos

🏆 Champions League
16:00 - Real Madrid x Manchester City
```

## 🎯 Sobre o projeto

Acompanhar os horários de jogos espalhados por várias competições diferentes — nacionais, sul-americanas e europeias — normalmente exige checar múltiplos sites ou apps, todos os dias. Este projeto resolve isso na raiz: uma automação que roda sozinha, todos os dias, e entrega a informação já pronta e organizada onde o usuário já está — o WhatsApp.

O foco do projeto foi construir uma solução **enxuta e gratuita**: sem banco de dados e sem custo de infraestrutura, usando apenas serviços com tier gratuito.

## 🧠 Arquitetura

```mermaid
flowchart LR
    A[cron na VM Oracle<br/>diário 08:00 BRT] --> B[Script Python]
    B --> C[API-Football<br/>busca jogos do dia]
    C --> D[Filtro por competição]
    D --> E[Formatação da mensagem]
    E --> F[Baileys Node.js<br/>aparelho conectado]
    F --> G[Grupo do WhatsApp]
```

## 🏆 Competições monitoradas

| Competição | País/Região |
|---|---|
| Brasileirão Série A | 🇧🇷 Brasil |
| Copa do Brasil | 🇧🇷 Brasil |
| Campeonato Paulista | 🇧🇷 Brasil |
| Copa Libertadores | 🌎 América do Sul |
| Copa Sul-Americana | 🌎 América do Sul |
| Premier League | 🏴󠁧󠁢󠁥󠁮󠁧󠁿 Inglaterra |
| La Liga | 🇪🇸 Espanha |
| Bundesliga | 🇩🇪 Alemanha |
| Ligue 1 | 🇫🇷 França |
| Serie A | 🇮🇹 Itália |
| UEFA Champions League | 🏆 Europa |

Apenas competições com jogo no dia aparecem na mensagem — o script não gera seções vazias.

## 🛠️ Stack técnica

| Camada | Tecnologia | Por quê |
|---|---|---|
| Linguagem | Python 3.12 | Simplicidade e legibilidade para scripts de integração de APIs |
| Fonte de dados | [API-Football](https://www.api-football.com/) | Cobertura ampla de competições em uma única API, com tier gratuito |
| Entrega | [Baileys](https://github.com/WhiskeySockets/Baileys) (Node.js) | Conecta como aparelho do próprio WhatsApp do usuário, sem navegador, e posta direto no grupo |
| Execução | VM Oracle Cloud Always Free + cron | IP fixo (evita bloqueio na API-Football) e custo zero |
| Segredos | `.env.sh` e `whatsapp/auth/` só na VM | Credenciais e sessão do WhatsApp nunca vão para o repositório |

## 📁 Estrutura do repositório

```
.
├── notificar_jogos.py     # Busca, filtro e formatação; chama o envio pelo WhatsApp
└── whatsapp/
    ├── conexao.mjs        # Conexão Baileys com a sessão salva em whatsapp/auth/
    ├── enviar.mjs         # Envia o texto da entrada padrão para os destinos
    ├── parear.mjs         # Pareamento por código (uma vez) e listagem dos grupos
    └── package.json
```

## ⚙️ Como rodar / configurar

1. Crie uma conta gratuita na [API-Football](https://www.api-football.com/) e gere sua API Key.
2. No servidor (Python 3.12 e Node.js 20+):
   ```bash
   python3 -m venv venv && venv/bin/pip install requests
   cd whatsapp && npm install --omit=dev && cd ..
   ```
3. Pareie o WhatsApp (uma vez): `node whatsapp/parear.mjs 5511999999999`. Digite o código exibido em *WhatsApp → Aparelhos conectados → Conectar com número de telefone*. Depois de conectar, o script lista seus grupos com os IDs (`...@g.us`).
4. Crie um `.env.sh` (fora do git):
   ```bash
   export API_FOOTBALL_KEY="..."
   export WHATSAPP_DESTINOS="120363...@g.us"   # um ou mais, separados por vírgula
   ```
5. Agende no cron:
   ```
   0 8 * * * cd ~/football-api && . ./.env.sh && venv/bin/python3 notificar_jogos.py >> cron.log 2>&1
   ```

> A conexão pelo Baileys não é oficial do WhatsApp. Com uma mensagem por dia o risco de bloqueio é baixo, mas existe.

## 👤 Autor

Projeto desenvolvido como automação pessoal, combinando APIs públicas gratuitas, boas práticas de segurança de credenciais e CI/CD para resolver um problema real do dia a dia.
