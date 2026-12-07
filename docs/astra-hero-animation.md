# Astra Hero Animation: Spec and Integration Guide

The Astra homepage hero has an animated binary landscape. An autonomous pentest agent moves across it in four stages: **DISCOVER → EXPLOIT → VALIDATE → FIX**. The animation loops automatically and runs on one `<canvas>` behind the existing hero content. It does not change the nav, headline, CTAs or typography.

- **Module:** `astra-hero-animation.js` (no dependencies, about 25 KB unminified)
- **Rendering:** Canvas 2D, about 4,000 glyphs per frame drawn from a pre-rendered glyph atlas
- **Loop length:** about 20.7 s at `speed: 1`
- **Performance:** a steady 60 fps on desktop. The animation pauses when the hero is off screen or the tab is hidden.

---

## 1. The landscape

The landscape is a horizontal ribbon of small `0` and `1` characters. The ribbon twists like a band seen in perspective:

- **Left:** a wide, flat block in the upper-left of the hero.
- **Middle:** the band turns edge-on and descends diagonally behind the right side of the headline.
- **Crossing:** at about 62% of the width, the band's two edges cross and form an X.
- **Right:** the band opens up again into a wide, rising section in the lower right.

| Property | Value |
|---|---|
| Character colour | `#c3c7d4`, base opacity 0.62, with random brightness per character |
| Character size | 7.4 px at desktop (scales down to 80% on small screens) |
| Spacing along the ribbon | 6.3 px |
| Rows across the ribbon | 22 (fewer on short layouts) |
| Edges | Ragged, with random gaps, like the reference frames |
| Motion | Slow breathing wave, and about 0.35% of characters flip 0↔1 each frame |
| Readability | Characters fade to 18% opacity behind the headline and CTA row |

The shape comes from three curves over `u`, which runs from 0 to 1 along the width:

```js
center: [[0,100],[0.16,104],[0.33,126],[0.47,166],[0.6,228],[0.78,224],[1,212]], // vertical centre, in a 330px-tall reference space
width:  [[0,82],[0.28,74],[0.5,66],[0.72,96],[1,124]],                          // half-thickness of the band
twist:  [[0,0],[0.14,0.03],[0.34,0.34],[0.5,0.5],[0.6,0.6],[0.8,0.84],[1,1]],   // rotation of the band, × π
skew: 0.3,  // sideways lean when the band is edge-on
tilt: 0.26  // viewing angle from above, which keeps the edge-on part visibly thick
```

Every position in the animation (chips, targets, the validation box, the fix markers) is set in landscape coordinates:
- `u`: 0 to 1 along the ribbon
- `v`: −1 to 1 across it
- `dx`, `dy`: optional pixel nudges

Because of this, every element stays attached to the landscape at any screen size.

---

## 2. Stage sequence

A single **agent chip** carries the story. It is a small rounded label with a white marker square at its top-left and a coloured glow. The same chip travels from stage to stage, changing colour and label as it goes, so the four stages read as one continuous sequence rather than four separate cards.

### Stage 1: DISCOVER (blue `#3b7bff`)
| Time | What happens |
|---|---|
| 0.0 – 0.6 s | The plain grey landscape, with nothing else on screen. |
| 0.6 – 3.4 s | A blue vertical scan beam (a bright core line plus a soft glow) sweeps left to right across the left block (u 0 → 0.25), with eased motion. Characters right next to the beam flash white-blue, and the characters behind it keep a blue trail that fades over about 1 s. |
| about 1.95 s | The beam reaches the vulnerable spot (u 0.118). The **DISCOVER** chip appears with a scale pop and an expanding pulse outline, and the characters around it glow blue. |
| 3.4 – 4.3 s | Hold. |

### Stage 2: EXPLOIT (orange `#ff6a1f`)
| Time | What happens |
|---|---|
| 4.3 – 5.6 s | The chip glides forward along the landscape in a small arc to u 0.30, above the band. Its colour blends from blue to orange, its label crossfades from DISCOVER to **EXPLOIT**, and it gives an activation pulse when it arrives. |
| 5.75 – 8.0 s | Nine thin orange lines fire from the chip one after another, 0.18 s apart, each taking 0.34 s to reach its target. Each target (u 0.37–0.53, along the descending strand) gets a small square outline, a flash and a ring, and the characters inside it turn orange. |
| live | Small bright pulses run along each connection, and faint links join neighbouring targets into a network. The motion is precise and controlled, never explosive. |
| 8.0 – 9.0 s | Hold. |

### Stage 3: VALIDATE (gold `#f2c12e`)
| Time | What happens |
|---|---|
| 9.0 – 10.3 s | The other attack lines and targets fade out. The focus target (the last one) grows into the validation zone, which is 190 × 184 px at desktop and centred at u 0.632 over the crossing. At the same time, the chip glides to the zone's upper-right edge, turns gold and becomes **VALIDATE**. |
| zone style | Dark, slightly gold-tinted transparent fill, a 1 px gold border, and four small square corner markers. |
| 10.1 – 12.5 s | The characters inside the zone light up from the bottom upward: warm orange in the lower part, gold above. A horizontal scan line sweeps the zone again and again. |
| 10.55 s onward | Four result rows appear, two at the top and two at the bottom, 0.6 s apart. Each shows a spinner and then resolves: **valid** rows get a white circle with a check, and **invalid** rows get a dim ✕, a strikethrough and lower opacity. |
| 13.7 – 14.4 s | Hold. |

### Stage 4: FIX (green `#2fd35c`)
| Time | What happens |
|---|---|
| 14.4 s onward | Each valid finding leaves its row as a small glowing square with a short trail, 0.45 s apart. The squares travel along a curve over the landscape to the right-hand section (u 0.77 / 0.85 / 0.90), turning from gold to green on the way, and each takes 1.4 s. The zone fades out behind them. |
| on arrival | A green rectangle marker blinks, settles with an expanding ring, and turns the characters around it green, one marker at a time. |
| 14.7 – 16.7 s | The chip follows the findings, still gold. |
| 17.05 s | The last marker is secured. The chip turns green, changes to **FIX** and gives a final activation pulse. A soft green wash spreads over the secured area. |
| 17.05 – 19.25 s | Hold the final secured state. |
| 19.25 – 20.65 s | **Reset:** the chip, markers and green tints fade out smoothly, and the landscape returns to plain grey. The next scan then begins, with no jumps or flicker. |

---

## 3. Visual styling

| Token | Value |
|---|---|
| Background | `#080811` |
| DISCOVER | `#3b7bff` |
| EXPLOIT | `#ff6a1f` |
| VALIDATE | `#f2c12e` (warm lower zone `#ff7a1a`) |
| FIX | `#2fd35c` |
| Chip | Height 22 px, radius 3 px, Inter 600, 10.5 px, uppercase with 0.9 px letter spacing. Vertical gradient fill (from the stage colour to a darker shade), a lighter 1 px border, an outer glow and a soft glow on the ground beneath it. |
| Chip marker | A 5 px white square just outside the chip's top-left corner |
| Pulse | A rounded outline that expands by about 11 px and fades over 0.9 s |
| Glow | Every blur is multiplied by the `glow` setting |

The overall aesthetic is minimal, premium and technical, with no random particles or explosions.

---

## 4. Responsive behaviour

The CSS decides where the landscape sits through the `[data-astra-area]` box. The script maps the ribbon into that box and measures it again on resize.

| Breakpoint | Landscape box | Headline relationship |
|---|---|---|
| > 1024 px | Full frame width, `aspect-ratio: 1200/340` | The headline overlaps the lower-left of the box (`margin-top: -13.6%`) |
| 721–1024 px | `aspect-ratio: 1200/500` | Slight overlap (`margin-top: -5%`) |
| ≤ 720 px | `aspect-ratio: 1200/640` | The headline sits below the landscape |

On small screens, the chip text never drops below 9 px, and the validation rows switch to short labels (for example `SQLi`) when the full label doesn't fit.

---

## 5. Integration

### Markup: add two elements to the existing hero

```html
<section class="hero">                                   <!-- existing hero -->
  <canvas class="hero-canvas" aria-hidden="true"></canvas>    <!-- NEW: first child -->
  ...existing nav...
  <div class="astra-area" data-astra-area></div>         <!-- NEW: the box the landscape fills -->
  ...existing headline + CTAs (unchanged)...
</section>
```

```css
.hero{position:relative;isolation:isolate}
.hero-canvas{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
.hero > *:not(.hero-canvas){position:relative;z-index:1}
.astra-area{aspect-ratio:1200/340;pointer-events:none}
@media (max-width:1024px){.astra-area{aspect-ratio:1200/500}}
@media (max-width:720px){.astra-area{aspect-ratio:1200/640}}
```

If the headline already sits where it should, give `.astra-area` a negative bottom margin (or position it absolutely) so that the layout doesn't move.

### Mount

```html
<script src="/js/astra-hero-animation.js" defer></script>
<script defer>
  addEventListener('DOMContentLoaded', () => {
    const hero = document.querySelector('.hero');
    window.astraHero = AstraHero.mount({
      canvas: hero.querySelector('.hero-canvas'),
      host: hero,
      area: hero.querySelector('[data-astra-area]'),
      avoid: [hero.querySelector('h1'), hero.querySelector('.hero-ctas')], // the binary dims behind these
      config: {}                                                          // overrides, see section 6
    });
  });
</script>
```

In React or Next.js, call `mount` in `useEffect` and return `() => astraHero.destroy()`.

### Syncing the DISCOVER / EXPLOIT / VALID / FIX tab bar

```js
const tabs = [...document.querySelectorAll('.tab')];
const astra = AstraHero.mount({
  /* ...as above... */
  onStage(index, progress, changed) {       // index 0–3, progress 0–1 within the stage
    if (changed) tabs.forEach((t, k) => t.classList.toggle('on', k === index));
    tabs[index].style.setProperty('--p', progress);   // e.g. drives a progress underline
  }
});
tabs.forEach((t, i) => t.addEventListener('click', () => astra.goto(astra.stageStart(i))));
```

Each stage begins at the moment the chip's label changes: about 4.95 s for EXPLOIT, 9.65 s for VALIDATE and 14.4 s for FIX.

---

## 6. Configuration

Every key below is optional. Your overrides are deep-merged into `AstraHero.DEFAULTS`.

```js
{
  speed: 1,              // global pace (0.85 = slower)
  glow: 1,               // glow strength (0.6 subtle … 1.4 strong)
  timeline: {            // seconds
    intro: 0.6, scan: 2.8, discoverHold: 0.9,
    toExploit: 1.3, attack: 2.4, exploitHold: 1.0,
    toValidate: 1.3, verify: 3.4, validateHold: 0.7,
    findingStagger: 0.45, findingTravel: 1.4, fixHold: 2.2,
    reset: 1.4
  },
  colors: { char:'#c3c7d4', discover:'#3b7bff', exploit:'#ff6a1f', validate:'#f2c12e', hot:'#ff7a1a', fix:'#2fd35c', text:'#ffffff' },
  fonts:  { ui:'Inter, sans-serif', mono:'"JetBrains Mono", monospace' },
  landscape: { charSize:7.4, cell:6.3, rows:22, alpha:0.62, flicker:0.0035, breathe:1, avoidDim:0.18, center:[…], width:[…], twist:[…], skew:0.3, tilt:0.26, seed:7 },
  anchors: {
    scanFrom: 0, scanTo: 0.25,
    discover: { u:0.118, v:0.5,  dx:14, dy:0 },
    exploit:  { u:0.30,  v:-1.3, dx:0,  dy:-6 },
    targets:  [ /* 9 × {u,v,dx,dy} along u 0.37–0.53 */ ],
    focus: 8,                                          // the target that becomes the VALIDATE zone
    box: { u:0.632, v:0, dx:0, dy:6, w:190, h:184 },
    fixTargets: [ {u:0.765,v:0.5}, {u:0.845,v:-0.45}, {u:0.9,v:0.2} ],
    fixChip: { dx:34, dy:-16 }
  },
  findings: [                                          // rows in the VALIDATE zone (2 top, 2 bottom)
    { label:'SQLi · /auth/login', short:'SQLi', ok:true },
    { label:'IDOR · /api/users',  short:'IDOR', ok:true },
    { label:'XSS · /search',      short:'XSS',  ok:false },
    { label:'SSRF · /webhooks',   short:'SSRF', ok:true }
  ],
  labels: { discover:'DISCOVER', exploit:'EXPLOIT', validate:'VALIDATE', fix:'FIX' },
  reducedMotionTime: null    // still frame to show under prefers-reduced-motion (null = end of validation)
}
```

Example: `config: { speed: 0.85, glow: 1.2, timeline: { verify: 4 }, colors: { discover: '#4d7cff' } }`

The finding labels above are placeholder copy. Replace them with your own.

---

## 7. API

| Method | Purpose |
|---|---|
| `AstraHero.mount(opts)` | Starts the animation and returns a controller object |
| `.play()` / `.pause()` | Resume or pause the loop |
| `.seek(seconds)` | Freezes on one moment, which helps when tuning positions |
| `.goto(seconds)` | Jumps to a moment and keeps looping from there |
| `.stageStart(i)` | Start time of stage `i` (0–3) |
| `.update(config)` | Applies new settings live |
| `.timeline` | Computed keyframe times |
| `.destroy()` | Stops the animation and removes its observers |

---

## 8. Accessibility and performance

- The canvas has `aria-hidden="true"` and `pointer-events: none`, so it never blocks clicks or screen readers.
- With `prefers-reduced-motion: reduce`, the page shows one still frame instead of the loop. Clicking a tab still shows that stage's still frame.
- The device pixel ratio is capped at 2. Glyphs are drawn from a pre-rendered atlas, and tints are added in a second pass with additive blending.
- `IntersectionObserver` pauses the animation off screen, and `requestAnimationFrame` stops when the tab is hidden.
- `ResizeObserver` watches the hero, the landscape box and the elements the binary dims behind, so the layout recalculates when fonts load or the viewport changes.
