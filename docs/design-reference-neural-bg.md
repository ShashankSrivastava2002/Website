# Reference: neural-network background

Source read: `main:script.js` lines 247–373 (the `NEURAL NETWORK BACKGROUND`
IIFE). Read on 2026-12-25 before writing `src/components/neural-bg.tsx`.

## What the reference does

- One fixed, full-viewport `<canvas>`, `pointer-events: none`, behind the content.
- **Nodes:** `min(60, floor(w·h / 18000))`. Each has a random position, a
  velocity of ±0.175 px/frame per axis, a radius of 1–3 px and a random phase.
  It bounces off the viewport edges, and its radius breathes:
  `r + sin(t·0.002 + phase)·0.5`.
- **Cursor:** nodes within 200 px move toward the cursor by 0.2% of the
  distance per frame. Nodes within 160 px get a 0.7 px line to the cursor at
  alpha `(1 − d/160)·0.3`.
- **Links:** a 0.6 px line joins nodes closer than 130 px, at alpha
  `(1 − d/130)·0.2`. Nodes are drawn on top of the lines, at alpha 0.5.
- **Pulses:** every 350 ms, two random nodes are tried. If they are closer
  than 140 px, a pulse travels between them with `t += 0.02` per frame. Each
  pulse is a halo (radius 4, alpha `0.12·(1−t)`) under a core (radius 2,
  alpha `0.7·(1−t)`).
- **Colour:** `--accent` is parsed from hex, read every frame. Only the alpha
  values differ between elements.

## Gaps in the reference, and how ours handles them

| Gap | Ours |
|---|---|
| No `devicePixelRatio` | The backing store is sized at dpr (capped at 2), then `setTransform(dpr…)` |
| Ignores reduced motion | Draws one static frame (nodes and links, no drift, pulses or cursor), redrawn on resize |
| Runs in hidden tabs | The loop stops on `visibilitychange` and resumes when visible |
| `getComputedStyle` every frame | Colour is cached and re-read when the section changes |
| No teardown | Lives in a React `useEffect` whose cleanup cancels the rAF and removes every listener |
| Pulses store indices | Pulses store node references; a resize clears them |

## Adapted for this site

- **Colour:** `--accent` changes per section (`[data-section]`), so the colour
  is read from the canvas's own computed style. On a section change it eases
  to the new accent over about half a second instead of cutting.
- **Layering:** the canvas sits under the 3D figure (`--z-figure: 1`) and the
  page (`--z-stage: 10`), at `z-index: 0`.
