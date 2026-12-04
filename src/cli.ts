#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadSessions } from './adapters/index.js';
import { buildRetroReport } from './analyzers/index.js';
import { generateDemoSessions } from './demo/generator.js';
import { renderHtmlDashboard } from './reporters/html.js';
import { renderMarkdownReport } from './reporters/markdown.js';
import type { AgentSource } from './types.js';

interface CliArgs {
  demo: boolean;
  days?: number;
  agents?: Array<Exclude<AgentSource, 'demo'>>;
  outDir: string;
  redact: boolean;
  jsonOnly: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    demo: false,
    outDir: path.resolve(process.cwd(), 'reports'),
    redact: true,
    jsonOnly: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--demo' || token === 'demo') {
      args.demo = true;
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--no-redact') {
      args.redact = false;
    } else if (token === '--json-only') {
      args.jsonOnly = true;
    } else if (token === '--days' && argv[i + 1]) {
      args.days = Number(argv[++i]);
    } else if (token === '--agent' && argv[i + 1]) {
      args.agents = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean) as Array<Exclude<AgentSource, 'demo'>>;
    } else if ((token === '--out' || token === '-o') && argv[i + 1]) {
      args.outDir = path.resolve(argv[++i]);
    }
  }
  return args;
}

function printHelp(): void {
  console.log(`
agent-retro — Local-first AI coding agent retrospective engine

Usage:
  agent-retro [options]
  agent-retro demo --out ./docs

Options:
  --days <n>            Analyze only sessions from the last N days
  --agent <list>        Comma-separated adapters: antigravity,codex,gemini-cli,claude-code
  --out, -o <dir>       Output directory (default: ./reports)
  --demo                Generate a synthetic showcase dataset (no local logs read)
  --no-redact           Disable automatic PII/secret redaction in local previews
  --json-only           Write only retro-report.json and print compact summary
  -h, --help            Show this help message
`);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const sessions = args.demo
    ? generateDemoSessions(42)
    : await loadSessions({
        agents: args.agents,
        sinceDays: args.days,
      });

  if (sessions.length === 0) {
    console.error('No agent sessions found. Try running with --demo to preview the dashboard.');
    process.exitCode = 1;
    return;
  }

  const report = buildRetroReport(sessions, {
    mode: args.demo ? 'demo' : 'local',
    redact: args.redact,
  });

  await fs.mkdir(args.outDir, { recursive: true });
  const jsonPath = path.join(args.outDir, 'retro-report.json');
  await fs.writeFile(jsonPath, JSON.stringify(report, null, 2), 'utf8');

  if (!args.jsonOnly) {
    const mdPath = path.join(args.outDir, 'retro-report.md');
    const htmlPath = path.join(args.outDir, 'index.html');
    await fs.writeFile(mdPath, renderMarkdownReport(report), 'utf8');
    await fs.writeFile(htmlPath, renderHtmlDashboard(report), 'utf8');
    console.log(`Generated retrospective artifacts in ${args.outDir}:`);
    console.log(`  - JSON:      ${jsonPath}`);
    console.log(`  - Markdown:  ${mdPath}`);
    console.log(`  - Dashboard: ${htmlPath}`);
  } else {
    console.log(jsonPath);
  }

  console.log(
    `\nSummary: ${report.meta.totalSessions} sessions | ` +
      `${(report.tokens.totalTokens / 1_000_000).toFixed(2)}M tokens | ` +
      `Cache Hit ${(report.tokens.cacheHitRatio * 100).toFixed(1)}% | ` +
      `Score ${report.overallScore.composite}/100`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
