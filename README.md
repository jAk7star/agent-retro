# agent-retro

> **Local-first AI Coding Agent Retrospective Engine** — Audit token economics, prompt cache efficiency, bilingual prompt vocabulary (EN / PT-BR), request intent taxonomy, and rework patterns across **Google Antigravity**, **OpenAI Codex CLI**, **Gemini CLI**, and **Claude Code**.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg)](https://nodejs.org/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6.svg)](https://www.typescriptlang.org/)
[![Local-First](https://img.shields.io/badge/Privacy-100%25%20Local--First-10b981.svg)](#privacy-by-design)

---

## Why `agent-retro`?

Modern AI-assisted engineering generates hundreds of agent sessions and hundreds of millions of tokens, yet developers rarely have visibility into **how** they prompt, **where** context bloats, or **why** certain sessions spiral into rework.

`agent-retro` solves this with a **hybrid architecture**:

1. **Deterministic Local Engine (Zero API Cost)**: Parses local transcripts from multiple coding agents in <2 seconds, computing exact token economics, cache hit savings, lexical diversity, intent taxonomy, and rework rates.
2. **Agent Skill Integration (Zero Context Bloat)**: Instead of dumping raw `transcript.jsonl` files into an LLM context window, the bundled `skill/SKILL.md` runs the CLI locally and reads only the compact, redacted summary to deliver constructive coaching.
3. **Zero-CDN Interactive Dashboard**: Generates a standalone single-file HTML dashboard (`index.html`) that works offline via `file://` or deploys directly to GitHub Pages.

---

## Architecture

```mermaid
flowchart LR
  subgraph Sources["Local Agent Transcripts"]
    A1["Antigravity\n(~/.gemini/antigravity/brain)"]
    A2["Codex CLI\n(~/.codex/sessions)"]
    A3["Gemini CLI\n(~/.gemini/tmp)"]
    A4["Claude Code\n(~/.claude/projects)"]
    A5["Seeded Demo\n(--demo)"]
  end

  subgraph Engine["agent-retro Deterministic Core"]
    AD["Pluggable AgentAdapter Registry"]
    RD["PII & Secret Redactor"]
    AN["Analyzers:\nTokens • Vocabulary • Requests • Coaching"]
  end

  subgraph Outputs["Artifacts"]
    O1["retro-report.json"]
    O2["retro-report.md"]
    O3["index.html\n(Interactive Dashboard)"]
    O4["Agent Skill\n(SKILL.md Coaching)"]
  end

  Sources --> AD --> RD --> AN
  AN --> O1
  AN --> O2
  AN --> O3
  O1 --> O4
```

---

## Key Capabilities

| Pillar | What It Measures | Why It Matters |
| :--- | :--- | :--- |
| **Token Economics** | Fresh input, `cache_read_tokens`, output tokens, cache hit ratio, estimated API cost & cache savings by model, daily activity, and outlier sessions | Spot marathon sessions and context bloat before they degrade model focus or inflate spend |
| **Vocabulary & Clarity** | Lexical richness (Guiraud's Root-TTR), Specificity Score (0–100), prompt length distribution, EN / PT-BR code-switching balance, technical vs. vague/filler terms | Turn vague micro-prompts into crisp, high-signal engineering specifications |
| **Request Taxonomy** | 8-category intent classifier (`feature-build`, `debugging`, `refactor-architecture`, `ui-design`, `planning-review`, `testing-qa`, `devops-deploy`, `exploration-docs`), rework/correction rate, tool & slash-command usage | See where your engineering hours actually go and detect correction loops |
| **Constructive Coaching** | Evidence-backed scorecard (Composite, Token Efficiency, Prompt Clarity, Workflow Discipline) + prioritized action plan | Actionable habits instead of vanity metrics |

---

## Quick Start

```bash
# 1. Install & build
npm install
npm run build

# 2. Run on your real local agent transcripts (redacted by default, saved to ./reports)
node dist/cli.js --out ./reports

# 3. Filter to the last 30 days or specific agents
node dist/cli.js --days 30 --agent antigravity,codex --out ./reports

# 4. Generate a 100% synthetic showcase (ideal for screenshots & GitHub Pages)
node dist/cli.js --demo --out ./docs
```

### CLI Options

| Flag | Description |
| :--- | :--- |
| `--days <n>` | Analyze only sessions from the last `N` days |
| `--agent <list>` | Comma-separated list: `antigravity,codex,gemini-cli,claude-code` |
| `--out, -o <dir>` | Output directory (default: `./reports`) |
| `--demo` | Use the seeded synthetic dataset (reads zero local logs) |
| `--no-redact` | Disable automatic PII/secret redaction in local prompt previews |
| `--json-only` | Emit only `retro-report.json` (useful for CI or agent skills) |

---

## Installing as an Agent Skill

Copy `skill/SKILL.md` into your agent's global skills folder (e.g., `~/.gemini/config/skills/agent-retro/SKILL.md` for Antigravity):

```powershell
New-Item -ItemType Directory -Force "$HOME\.gemini\config\skills\agent-retro"
Copy-Item ".\skill\SKILL.md" "$HOME\.gemini\config\skills\agent-retro\SKILL.md"
```

Then ask your agent: *"Run a retrospective on my token usage, vocabulary, and prompt habits."*

---

## Privacy by Design

- **100% Local-First**: Zero network calls, zero telemetry, zero third-party analytics.
- **Automatic Redaction**: Enabled by default (`src/redactor.ts`), stripping API keys (`sk-*`, `AIza*`, `ghp_*`), JWTs, Bearer tokens, emails, IPv4 addresses, and local OS user paths before writing previews.
- **Safe Public Demos**: `reports/` is gitignored; `--demo` generates a deterministic synthetic dataset in `docs/` safe for GitHub Pages and public portfolios.

---

## Development & Testing

```bash
npm run typecheck   # Strict TypeScript check
npm run test        # Vitest unit test suite (adapters, redactor, analyzers, reporters)
npm run build       # Compile ESM + type declarations to dist/
```

---

## License

[MIT](./LICENSE)
