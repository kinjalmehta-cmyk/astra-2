# Astra — homepage

Static, dependency-free build of the Astra homepage: navigation, the animated
binary-landscape hero (DISCOVER → EXPLOIT → VALIDATE → FIX), the live product
dashboard and the trust section.

## Run locally

Any static file server works, for example:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | Page markup |
| `css/styles.css` | All styles: tokens, layout, responsive rules, intro and scroll motion |
| `js/astra-hero-animation.js` | The hero animation module (`AstraHero.mount`), implemented from `docs/astra-hero-animation.md` |
| `js/main.js` | Intro sequence, hero mount, dashboard and stage-tab sync, navigation, scroll reveals |
| `assets/` | Self-hosted fonts, icons and images exported from the design |

## Hero animation

`AstraHero.mount({ canvas, host, area, avoid, observe, config, onStage })` returns a
controller with `play`, `pause`, `seek`, `goto`, `stageStart`, `update`,
`relayout` and `destroy`. See `docs/astra-hero-animation.md` for the full spec and
configuration. Tuning tip: in the browser console, `astraHero.seek(12.9)` freezes on a moment.

## Notes

- The design uses **Season Mix** (a commercial typeface) for display text. It is
  referenced first in `--font-display`; if you have a web licence, add its
  `@font-face` and it will be picked up. Until then, Switzer Light is used.
- `prefers-reduced-motion` shows a still frame and disables the intro and reveal motion.
