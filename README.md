# 🚀 Claude Status Line

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen)](https://nodejs.org/)

Uma barra de status elegante, ultraleve e informativa projetada especificamente para o **Claude CLI**. Obtenha insights em tempo real sobre seu consumo de tokens, custos acumulados, eficiência de cache e status do Git em uma única linha no seu terminal.

---

## 📸 Preview

Imagine o seu terminal assim após cada comando:

```text
MeuProjeto · Opus 4.7 ~$15/M (high) · $5/$25/M │ ███░░░░░░░ 34% 68K/200K │ $0.94 · tot 3.28M · 20m · +12 -4 · cache 95% · ef $0.79/M │ ⎇ main ★1
```

---

## ✨ Funcionalidades

*   **💰 Controle Financeiro**: Acompanha o custo estimado da sessão atual em USD.
*   **⚡ Eficiência de Cache**: Exibe a porcentagem de tokens lidos do cache e calcula o "preço efetivo" (considerando descontos da Anthropic).
*   **📊 Monitoramento de Contexto**: Barra visual de progresso para você nunca ser pego de surpresa pelo limite de contexto (200K/1M).
*   **🛠️ Inteligência de Modelo**: Identifica o modelo em uso e o nível de esforço configurado.
*   **🌿 Integração Git**: Mostra o branch atual, arquivos modificados (★), e status de sincronização (↑/↓).
*   **🪶 Zero Dependências**: Escrito em Node.js puro, extremamente rápido e leve.

---

## 🚀 Instalação e Remoção

### 1. Requisitos
*   [Node.js](https://nodejs.org/) (v14 ou superior)

### 2. Instalação
```bash
# Clone o repositório
git clone https://github.com/lucashcribeiro/ai-token-tracker.git
cd ai-token-tracker

# Instale globalmente no seu sistema
npm install -g .
```

### 3. Desinstalação (Remover do sistema)
Se desejar remover a ferramenta completamente:
```bash
# Remove o comando global
npm uninstall -g claude-statusline

# (Opcional) Remova a pasta do projeto
cd ..
rm -rf ai-token-tracker
```

---

## 📖 Como Funciona?

O `claude-statusline` consome dados via **stdin** no formato JSON. Ele foi desenhado para ser o "final de um pipeline" ou disparado por um wrapper do Claude CLI.

### Uso Básico
```bash
echo '{"model": {"id": "claude-3-5-sonnet-20240620"}, "cost": {"total_cost_usd": 0.05}}' | claude-statusline
```

### Integração Recomendada
Para extrair o máximo de poder, use-o em conjunto com um script que capture a saída do Claude CLI. O script processa campos como:
- `transcript_path`: Para analisar o histórico de tokens.
- `workspace`: Para detectar o projeto e status do Git.

---

## 🔍 Desvendando a Status Line

Cada segmento da barra foi projetado para fornecer o máximo de contexto com o mínimo de ruído visual:

`MeuProjeto · Opus 4.7 ~$15/M (high) · $5/$25/M │ ███░░░░░░░ 34% 68K/200K │ $0.94 · tot 3.28M · 20m · +12 -4 · cache 95% · ef $0.79/M │ ⎇ main ★1`

### 1. Identificação e Modelo
*   **`MeuProjeto`**: Nome da pasta raiz do seu projeto.
*   **`Opus 4.7`**: O modelo de IA ativo.
*   **`~$15/M`**: Preço médio nominal do modelo — `(input + output) / 2`, só pra referência rápida.
*   **`(high)`**: Nível de esforço/raciocínio configurado.
*   **`$5/$25/M`**: Preço de tabela do modelo — input / output por milhão de tokens.

### 2. Janela de Contexto
*   **`███░░░░░░░ 30%`**: Representação visual e percentual do uso da memória do chat.
*   **`60K/200K`**: Tokens usados vs. limite total do modelo.

### 3. Métricas e Economia
*   **`$0.15`**: Custo total acumulado da sessão (USD).
*   **`tot 55K`**: Total de tokens processados na sessão.
*   **`2m15s`**: Tempo total de interação.
*   **`+150 -20`**: Linhas de código adicionadas e removidas.
*   **`cache 85%`**: Taxa de acerto de cache (quanto maior, mais barato e rápido).
*   **`ef $0.45/M`**: **Preço Efetivo** (Custo real por milhão de tokens, considerando o desconto de cache).

### 4. Integração Git
*   **`⎇ main`**: Branch atual do repositório.
*   **`★1`**: Quantidade de arquivos com alterações não commitadas.

---

## 🛠️ Configuração Técnica

O script utiliza preços baseados na tabela oficial da Anthropic (Atualizado: **Maio/2026**) para:
- **Claude 4.x** (Opus 4.7, Sonnet 4.6, Haiku 4.5)
- **Claude 3.5** (Sonnet e Haiku)
- **Claude 3** (Opus, Sonnet e Haiku)

A "Eficiência" (`ef $/M`) é calculada comparando o custo real (com cache) versus o custo de tabela, ajudando você a otimizar seus prompts.

---

## 📄 Licença
Distribuído sob a licença MIT. Veja `LICENSE` para mais informações.

---
*Desenvolvido com ❤️ por [Lucas Ribeiro](https://github.com/lucashcribeiro)*
