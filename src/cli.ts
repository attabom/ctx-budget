#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseConfig } from "./parse.ts";
import { planBudget } from "./plan.ts";
import type { Plan } from "./plan.ts";

type Options = {
  file: string;
  window?: number;
  json: boolean;
  check: boolean;
};

const USAGE = "usage: budget <plan.ini> [--window N] [--json] [--check]";

function parseArgs(argv: string[]): Options {
  const opts: Options = { file: "", json: false, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--check") {
      opts.check = true;
    } else if (arg === "--window") {
      const raw = argv[++i];
      if (raw === undefined) throw new Error("--window needs a value");
      const n = Number(raw);
      if (!Number.isInteger(n) || n <= 0) throw new Error(`--window: bad value "${raw}"`);
      opts.window = n;
    } else if (arg === "-h" || arg === "--help") {
      process.stdout.write(USAGE + "\n");
      process.exit(0);
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag "${arg}"`);
    } else if (opts.file === "") {
      opts.file = arg;
    } else {
      throw new Error(`unexpected argument "${arg}"`);
    }
  }
  if (opts.file === "") throw new Error("missing plan file");
  return opts;
}

function bar(tokens: number, total: number): string {
  const width = 16;
  const filled = total === 0 ? 0 : Math.round((tokens / total) * width);
  return "#".repeat(Math.min(width, filled)).padEnd(width, ".");
}

function render(plan: Plan): string {
  const header = `${"section".padEnd(18)} ${"tokens".padStart(6)} share  usage`;
  const rows = plan.allocations.map((item) => {
    const pct = ((item.tokens / (plan.window || 1)) * 100).toFixed(1).padStart(5);
    return `${item.name.padEnd(18)} ${String(item.tokens).padStart(6)} ${pct}% ${bar(item.tokens, plan.window)}`;
  });
  const footer = `window ${plan.window}  reserve ${plan.reserve}  used ${plan.used}  free ${Math.max(0, plan.available - plan.used)}`;
  return [header, ...rows, footer].join("\n");
}

function main(argv: string[]): number {
  const opts = parseArgs(argv);
  const config = parseConfig(readFileSync(opts.file, "utf8"));
  const plan = planBudget(config, opts.window);
  if (opts.json) {
    process.stdout.write(JSON.stringify(plan, null, 2) + "\n");
  } else {
    process.stdout.write(render(plan) + "\n");
  }
  if (opts.check && plan.overflow > 0) {
    process.stderr.write(`over budget: ${plan.overflow} tokens above ${plan.available}\n`);
    return 1;
  }
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${(error as Error).message}\n`);
  process.exitCode = 2;
}
