---
name: agent-retro
description: Local-first AI coding agent retrospective skill. Runs the deterministic agent-retro engine over Antigravity, Codex, Gemini CLI, and Claude Code transcripts to audit token economics, prompt vocabulary (PT/EN), request taxonomy, and rework patterns, then delivers constructive engineering coaching without wasting tokens reading raw logs.
---

# Agent Retrospective (`agent-retro`)

Use this skill whenever the user asks for a retrospective, token spend audit, prompt vocabulary analysis, or coaching on how they interact with AI coding agents.

## Core Architecture Principle (Zero Context Bloat)

**NEVER read raw `transcript.jsonl` files directly into the LLM context window.**
Instead, execute the local deterministic `agent-retro` engine first, which reduces hundreds of sessions into a compact, redacted JSON summary (`retro-report.json`), a Markdown report (`retro-report.md`), and a standalone interactive HTML dashboard (`index.html`).

## Step-by-Step Workflow

1. **Run the local retrospective engine**:
   ```bash
   node "C:\Users\Vaio\Documents\agent-retro\dist\cli.js" --out "C:\Users\Vaio\Documents\agent-retro\reports"
   ```
   Optional flags:
   - `--days 30` (focus on the last 30 days)
   - `--agent antigravity,codex,gemini-cli,claude-code`
   - `--demo --out ./docs` (generate a synthetic showcase with zero personal data)

2. **Read ONLY the compact summary**:
   Read `retro-report.md` (or `retro-report.json`) from the output directory.

3. **Deliver Constructive Coaching**:
   Synthesize the metrics into an encouraging, high-signal engineering retrospective in the user's language covering:
   - **Token Economics & Cache Health**: total tokens, cache hit ratio, estimated savings, and top outlier sessions.
   - **Vocabulary & Communication Profile**: lexical richness (Root-TTR), specificity score, PT-BR / EN code-switching balance, strongest technical terms vs. vague/filler patterns.
   - **Request Taxonomy & Rework**: what the user asks for most, marathon sessions, and correction/rework rate.
   - **Top 3 Actionable Next Steps**: concrete habits (e.g., `/plan`, `/compact`, 3-anchor prompting, custom skills) with expected impact.
   - Link the user to the generated interactive HTML dashboard (`index.html`).

4. **Privacy Guardrail**:
   Never commit `reports/` or unredacted local transcripts to a public repository. Always use `--demo` when generating screenshots or GitHub Pages demos.
