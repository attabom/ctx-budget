import test from "node:test";
import assert from "node:assert/strict";
import { parseConfig } from "../src/parse.ts";
import { planBudget } from "../src/plan.ts";

const TIGHT = `
[meta]
window = 512
reserve = 0

[a]
weight = 1
min = 400
max = 900

[b]
weight = 3
min = 300
max = 900
`;

test("minimums are scaled down when the window is too small", () => {
  const plan = planBudget(parseConfig(TIGHT), 512);
  assert.ok(plan.overflow > 0);
  assert.ok(plan.used <= plan.available);
});

test("scaled shares follow the requested minimums", () => {
  const plan = planBudget(parseConfig(TIGHT), 512);
  const a = plan.allocations[0];
  const b = plan.allocations[1];
  assert.ok(a.tokens >= b.tokens);
  assert.ok(a.tokens > 0 && b.tokens > 0);
});
