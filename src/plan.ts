import type { Config } from "./parse.ts";

export type Allocation = {
  name: string;
  weight: number;
  pinned: boolean;
  tokens: number;
  share: number;
};

export type Plan = {
  window: number;
  reserve: number;
  available: number;
  used: number;
  overflow: number;
  allocations: Allocation[];
};

const MAX_PASSES = 8;

export function planBudget(config: Config, windowOverride?: number): Plan {
  const window = windowOverride ?? config.window;
  const available = Math.max(0, window - config.reserve);
  const tokens = new Map<string, number>();
  for (const section of config.sections) tokens.set(section.name, 0);

  let pool = available;
  for (const section of config.sections) {
    if (!section.pinned) continue;
    const want = Math.min(section.max, pool);
    tokens.set(section.name, want);
    pool -= want;
  }

  const open = config.sections.filter((section) => !section.pinned);
  const floors = open.map((section) => Math.min(section.min, section.max));
  const floorTotal = floors.reduce((sum, value) => sum + value, 0);

  if (floorTotal > pool) {
    open.forEach((section, index) => {
      const floor = floors[index];
      const share = floorTotal === 0 ? 0 : Math.floor((pool * floor) / floorTotal);
      tokens.set(section.name, Math.min(share, section.max));
    });
    pool = 0;
  } else {
    open.forEach((section, index) => {
      tokens.set(section.name, floors[index]);
    });
    pool -= floorTotal;
  }

  let active = open.filter((section) => (tokens.get(section.name) ?? 0) < section.max);
  for (let pass = 0; pass < MAX_PASSES && pool > 0 && active.length > 0; pass += 1) {
    const weightSum = active.reduce((sum, section) => sum + Math.max(1, section.weight), 0) || 1;
    let spent = 0;
    for (const section of active) {
      const current = tokens.get(section.name) ?? 0;
      const weight = Math.max(1, section.weight);
      const share = Math.floor((pool * weight) / weightSum);
      const give = Math.min(share, section.max - current, pool - spent);
      if (give <= 0) continue;
      tokens.set(section.name, current + give);
      spent += give;
    }
    pool -= spent;
    if (spent === 0) break;
    active = active.filter((section) => (tokens.get(section.name) ?? 0) < section.max);
  }

  if (pool > 0) {
    const room = open
      .filter((section) => (tokens.get(section.name) ?? 0) < section.max)
      .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
    if (room.length > 0) {
      const target = room[0];
      const current = tokens.get(target.name) ?? 0;
      const extra = Math.min(pool, target.max - current);
      tokens.set(target.name, current + extra);
      pool -= extra;
    }
  }

  const allocations: Allocation[] = config.sections.map((section) => {
    const value = tokens.get(section.name) ?? 0;
    return {
      name: section.name,
      weight: section.weight,
      pinned: section.pinned,
      tokens: value,
      share: window === 0 ? 0 : value / window
    };
  });

  const used = allocations.reduce((sum, item) => sum + item.tokens, 0);
  const demand = config.sections.reduce((sum, section) => sum + Math.min(section.min, section.max), 0);

  return {
    window,
    reserve: config.reserve,
    available,
    used,
    overflow: Math.max(0, demand - available),
    allocations
  };
}
