export type Section = {
  name: string;
  weight: number;
  min: number;
  max: number;
  pinned: boolean;
};

export type Config = {
  window: number;
  reserve: number;
  sections: Section[];
};

const MAX_TOKEN = 1_000_000;

export function parseConfig(text: string): Config {
  const sections: Section[] = [];
  let window = 8192;
  let reserve = 0;
  let current: Section | null = null;

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = stripComment(lines[i]).trim();
    if (line === "") continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      const name = line.slice(1, -1).trim();
      if (name === "") throw new Error(`line ${i + 1}: empty section name`);
      if (name === "meta") {
        current = null;
      } else {
        current = { name, weight: 1, min: 0, max: MAX_TOKEN, pinned: false };
        sections.push(current);
      }
      continue;
    }
    const eq = line.indexOf("=");
    if (eq === -1) throw new Error(`line ${i + 1}: expected key = value`);
    const key = line.slice(0, eq).trim().toLowerCase();
    const value = line.slice(eq + 1).trim();
    if (current === null) {
      if (key === "window") window = toInt(value, key);
      else if (key === "reserve") reserve = toInt(value, key);
      else throw new Error(`line ${i + 1}: unknown meta key "${key}"`);
      continue;
    }
    if (key === "weight") current.weight = Math.max(1, toInt(value, key));
    else if (key === "min") current.min = toInt(value, key);
    else if (key === "max") current.max = toInt(value, key);
    else if (key === "pin") current.pinned = value === "true" || value === "1";
    else throw new Error(`line ${i + 1}: unknown section key "${key}"`);
  }

  for (const section of sections) {
    if (section.min > section.max) {
      throw new Error(`section "${section.name}": min ${section.min} exceeds max ${section.max}`);
    }
  }

  return { window, reserve, sections };
}

function stripComment(line: string): string {
  const hash = line.indexOf("#");
  return hash === -1 ? line : line.slice(0, hash);
}

function toInt(value: string, key: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${key}: expected a non-negative integer, got "${value}"`);
  }
  return n;
}
