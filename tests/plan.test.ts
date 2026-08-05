import test from "node:test";
import assert from "node:assert/strict";
import { parseConfig } from "../src/parse.ts";
import { planBudget } from "../src/plan.ts";

const SAMPLE = `
[meta]
window = 4096
reserve = 96

[system]
weight = 1
min = 200
max = 1200
pin = true

[retrieval]
weight = 4
min = 0
max = 2000

[history]
weight = 2
min = 128
max = 1500
`;

test("reads meta and section keys", () => {
  const config = parseConfig(SAMPLE);
  assert.equal(config.window, 4096);
  assert.equal(config.reserve, 96);
  assert.deepEqual(config.sections.map((s) => s.name), ["system", "retrieval", "history"]);
  assert.equal(config.sections[0].pinned, true);
});

test("window override replaces the file value", () => {
  const plan = planBudget(parseConfig(SAMPLE), 2048);
  assert.equal(plan.window, 2048);
  assert.equal(plan.available, 2048 - 96);
});

test("pinned sections take their max first", () => {
  const plan = planBudget(parseConfig(SAMPLE), 4096);
  const system = plan.allocations.find((item) => item.name === "system");
  assert.equal(system?.tokens, 1200);
});

test("heavier sections receive more tokens", () => {
  const plan = planBudget(parseConfig(SAMPLE), 4096);
  const retrieval = plan.allocations.find((item) => item.name === "retrieval");
  const history = plan.allocations.find((item) => item.name === "history");
  assert.ok((retrieval?.tokens ?? 0) > (history?.tokens ?? 0));
});

test("no section exceeds its max", () => {
  const config = parseConfig(SAMPLE);
  const plan = planBudget(config, 65536);
  config.sections.forEach((section, index) => {
    assert.ok(plan.allocations[index].tokens <= section.max);
  });
  assert.ok(plan.used <= plan.available);
});

test("overflow is reported when minimums do not fit", () => {
  const plan = planBudget(parseConfig(SAMPLE), 256);
  assert.ok(plan.overflow > 0);
  assert.ok(plan.used <= plan.available);
});

test("rejects a section whose min beats its max", () => {
  assert.throws(() => parseConfig("[a]\nmin = 10\nmax = 5\n"), /exceeds max/);
});
