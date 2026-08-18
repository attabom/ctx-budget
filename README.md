# ctx-budget

Splits a fixed context window across the sections of a prompt so nothing silently overflows the model limit. Input is an INI-style plan file; output is a token table or JSON.

## Quick start

```sh
node --experimental-strip-types src/cli.ts plan.ini --window 8192
```

No dependencies: Node 22 built-ins only.

## Plan file

```ini
[meta]
window = 8192
reserve = 512

[system]
weight = 1
min = 200
max = 1200
pin = true

[retrieval]
weight = 4
min = 0
max = 6000
```

`pin = true` sections are filled to `max` before anything else. The remaining room is spread by `weight` and clamped to each section's `min`/`max`.

## Flags

| flag | value | meaning |
| --- | --- | --- |
| `--window` | tokens | overrides `window` from the file |
| `--json` | none | print the plan object instead of a table |
| `--check` | none | exit 1 when minimums exceed the budget |
| `-h`, `--help` | none | print usage |

## Output

```
section              tokens share  usage
system                 1200  14.6% ###.............
retrieval              4831  59.0% ##########......
history                1649  20.1% ###.............
window 8192  reserve 512  used 7680  free 0
```

## Exit codes

| code | meaning |
| --- | --- |
| 0 | plan fits |
| 1 | `--check` found an overflow |
| 2 | bad arguments or a malformed plan file |

## Tests

```sh
node --experimental-strip-types --test tests/
```
