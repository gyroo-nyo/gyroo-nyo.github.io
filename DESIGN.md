---
name: Deepanshu (gyroo) portfolio
description: Each project explained the way a friend sketches it on a napkin, with the real footage taped in.
colors:
  paper: "#fdfcf8"
  ink: "#141414"
  soft-ink: "#4a4740"
  highlighter-yellow: "#ffe84d"
  marker-teal: "#2dd4bf"
  teal-deep: "#0b6e62"
  night-navy: "#16203f"
  night-ink: "#ece9e2"
  nova-amber: "#f5b43c"
  nova-pen: "#a8650a"
  lens-blue: "#6a82ff"
  lens-pen: "#2f4fe0"
  rook-crimson: "#b3202a"
  rook-crimson-lifted: "#ff6b73"
  dusk-peach: "#f7b36b"
  dusk-coral: "#ef8f86"
  dusk-lilac: "#c39bd0"
  murmuration-pen: "#7a3d6b"
typography:
  display:
    fontFamily: "Gochi Hand, Shantell Sans, cursive"
    fontSize: "clamp(3rem, 6.1vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Gochi Hand, Shantell Sans, cursive"
    fontSize: "clamp(3.4rem, 8vw, 6rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.01em"
  title:
    fontFamily: "Gochi Hand, Shantell Sans, cursive"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.01em"
  body:
    fontFamily: "Shantell Sans, ui-rounded, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
    fontVariation: "\"INFM\" 10"
  note:
    fontFamily: "Shantell Sans, ui-rounded, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 600
    lineHeight: 1.3
    fontVariation: "\"INFM\" 100, \"BNCE\" 30"
  label:
    fontFamily: "Gochi Hand, Shantell Sans, cursive"
    fontSize: "1.35rem"
    fontWeight: 400
    lineHeight: 1
rounded:
  wobble: "7px 12px 8px 14px / 12px 7px 13px 8px"
  screen: "6px"
  card: "10px"
  pill: "99px"
spacing:
  gap: "clamp(20px, 4vw, 56px)"
  spread-y: "clamp(64px, 11vh, 130px)"
  tape-frame: "10px"
components:
  button-marker:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.wobble}"
    padding: "0.55em 1.1em 0.5em"
  button-yellow:
    backgroundColor: "{colors.highlighter-yellow}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.wobble}"
    padding: "0.55em 1.1em 0.5em"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.wobble}"
    padding: "0.55em 1.1em 0.5em"
  note-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.note}"
    rounded: "{rounded.wobble}"
    padding: "0.7em 1em"
  taped-frame:
    backgroundColor: "#ffffff"
    padding: "{spacing.tape-frame}"
  film-pause:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.35em 0.9em"
  night-panel:
    backgroundColor: "{colors.night-navy}"
    textColor: "{colors.night-ink}"
    padding: "clamp(28px, 4vw, 52px)"
---

# Design System: Deepanshu (gyroo) portfolio

## Overview

**Creative North Star: "The Napkin Zine"**

The page is a hand-made explainer zine on white napkin paper. Every project gets a spread: a marker headline sitting in a full-bleed highlighter band, the real film or art taped onto the page, and marker arrows and margin notes that say what it does and how it works. The tone is a friend sketching an idea across a table: loose and warm, but always readable. The shipped artifacts (films, Rook's art, the live flock) carry the proof. The drawing only points at them.

The marks are drawn, the text is not. Strokes wobble through one shared SVG displacement filter, highlighters smear and multiply under the ink, and tape has torn edges. The wobble only ever lands on a pseudo-element or a doodle SVG, so letterforms stay crisp. Density is generous: one idea per spread, long vertical rhythm, and asymmetric two-column boards that collapse to one column on small screens.

Each project keeps its own identity. The portfolio's yellow is the house highlighter, and inside a project's spread that highlighter and the pen switch to the project's own ink. Rook's spread drops into a navy night panel because navy is Rook's world.

**Key Characteristics:**
- White dotted napkin paper (22px dot grid at 7.5% ink) as the only ground, apart from the Rook night panel and the yellow closing band.
- Marker-caps display (Gochi Hand, uppercase) over a handwritten-but-legible body (Shantell Sans variable).
- Highlighter bands in each project's own ink, multiplied under the headline.
- Wobbled, doubled hand strokes on buttons and boxes. Taped, slightly tilted media frames.
- Motion draws marks on once as they arrive (exponential ease-out), and everything sits already drawn under reduced motion.

### Build stack

Static HTML, CSS and vanilla JS (`index.html`, `style.css`, `main.js`), with no framework and no build step. Fonts are self-hosted woff2 in `assets/fonts`, and media lives in `media/`. Why: one page and four projects, an owner who wants to edit it by hand easily, and it deploys as-is to any static host such as GitHub Pages. The earlier stack survey was lost when a previous session ran out of context, so this was the chief of staff's default pick, not the outcome of that survey. It is open to revisit.

`murmuration/index.html` is the owner's own pre-existing Murmuration page, embedded in an iframe. It is a separately branded artifact outside this design system. Its Fraunces and Inter fonts and its dusk palette are intentional, belong to Murmuration, and are not part of this type system or palette. This system styles only the taped frame around the iframe.

## Colors

Ink on paper, one house highlighter, and a swappable per-project ink pair. Every colour is either a marker or a surface.

### Primary
- **Highlighter Yellow** (`highlighter-yellow`): the house highlighter. It sits under the hero headline phrase, fills the "See all four" button, sets the text-selection colour, and floods the closing band. It is always multiplied under ink, never used as text.

### Secondary
- **Marker Teal** (`marker-teal`): the underline marker. It draws link underlines, the nav hover stroke (3px, drawn left to right), and the contents hover underline. It is a stroke colour only, because at 1.8:1 on paper it can never carry text.
- **Deep Teal** (`teal-deep`): the text-safe teal, used for the "gyroo" handle beside the wordmark.

### Tertiary: per-project inks
Each spread sets two custom properties inline on its section: `--hl` (the highlighter band, the first napkin box, and any wash) and `--pen` (margin notes, arrows, folder ticks, the napkin title). `--hl` is a wash under ink. `--pen` is the darker, text-safe partner.
- **Nova Amber** (`nova-amber`) with **Nova Pen** (`nova-pen`): Nova's black-and-amber identity. The pen sits right at the AA line on paper (4.5:1), so don't lighten it.
- **Lens Electric Blue** (`lens-blue`) with **Lens Pen** (`lens-pen`).
- **Rook Crimson** (`rook-crimson`) is both the band and the pen on paper. On the navy night panel it is lifted to **Lifted Crimson** (`rook-crimson-lifted`) for text and list markers (5.8:1 on navy).
- **Murmuration Dusk**: the band is a gradient, `linear-gradient(90deg, dusk-peach, dusk-coral 55%, dusk-lilac)`, and the pen is **Dusk Plum** (`murmuration-pen`).

### Neutral
- **Napkin Paper** (`paper`): the page ground, plus the fill behind note boxes, napkin steps and the folder tab, so strokes read as drawn on paper.
- **Marker Ink** (`ink`): all text, strokes, doodles and the ink button. It replaces the contract's #111, and the build is the reference.
- **Soft Ink** (`soft-ink`): ledes, step captions, contents descriptions and the footer.
- **Night Navy** (`night-navy`) and **Night Ink** (`night-ink`): Rook's panel ground and its text.

### Named Rules
**The Own Ink Rule.** Inside a project's spread, the highlighter and pen are that project's own colours, set through `--hl` and `--pen` on the section. House yellow never appears inside a project spread, and no project's ink appears outside its own spread, with one exception: the hero shows Nova's film, so its margin note is written in a Nova-family amber pen (#9a5a00, 5.3:1).

**The Wash Not Text Rule.** `--hl` colours, yellow and marker teal are washes or strokes under ink. Text in a project colour always uses the `--pen` partner, or the lifted variant on a dark ground.

## Typography

**Display Font:** Gochi Hand (fallback Shantell Sans, cursive), self-hosted, weight 400, always uppercase.
**Body Font:** Shantell Sans variable (300–800, fallback ui-rounded, system-ui), self-hosted. The `INFM` (informality) axis is the lever: 10 for body text, 100 for anything that should read as handwritten in the margin.

**Character:** A marker-caps shouter paired with a friendly handwriting face that stays legible over long lines. They read as two pens from the same pencil case.

### Hierarchy
- **Display** (400, clamp(3rem, 6.1vw, 6rem), 0.98): the hero headline only, with one phrase highlighted.
- **Headline** (400, clamp(3.4rem, 8vw, 6rem), 1): the project name in each spread, set in the full-bleed band. It steps down to clamp(2.4rem, 11.5vw, 3.4rem) below 560px. The About and closing headings use smaller clamps of the same face (up to 3.6rem and 5.4rem).
- **Title** (400, 1.75rem, 1): in-spread subheads such as "Things you can say". Contents entries use 1.7rem.
- **Body** (400, 1.125rem / 1.6, INFM 10): running copy. Ledes run 1.18–1.22rem at 44–58ch.
- **Note** (600, 1.15rem / 1.3, INFM 100, BNCE 30): margin notes, callouts and spoken quotes, always in ink or `--pen`.
- **Label** (400 display, 1.2–1.45rem, uppercase): buttons, nav, definition terms and napkin step names.

### Named Rules
**The Two Pens Rule.** Gochi Hand is only for uppercase marker words (headings, buttons, nav, terms). Everything a person would read as a sentence is in Shantell Sans. Margin-note voice comes from turning `INFM` up to 100, not from a third face.

## Layout

The page is a single column of spreads, each centred at 1240px (the hero at 1440px), with side padding `gap` (clamp(20px, 4vw, 56px)) and vertical padding `spread-y`. The order runs: sticky top strip (92% paper with a 6px backdrop blur), hero (a 1.08fr / 0.92fr split with the taped film on the right), a two-column "Inside this zine" contents list with dotted leaders and tiny taped thumbnails, the four project spreads, the About note, then a full-width yellow closing band.

Inside a spread, the highlighter band bleeds past the container edges by `gap` plus 200px on both sides, with `main` clipping horizontal overflow. Boards are asymmetric: content then facts (1.3fr / 1fr), film, arrows and callouts (1.9fr / 70px / 1fr), and a navy panel split 1fr / 1fr. Tilt is part of the layout: media rotate 1.1–1.4deg and notes −3 to 2deg.

Breakpoints: at 900px every board collapses to one column, the Lens arrows hide and callouts stack under the film, and the napkin flow turns vertical with its arrows rotated 90deg. At 560px the wordmark handle and contents descriptions drop, spread padding tightens to 44px 20px, and definition lists stack.

## Elevation & Depth

Depth is physical, as if things were stuck onto paper. The page itself is flat. Only real objects lift: taped media, the contents thumbnails, the Rook night panel, and the Rook card and poses inside it. Drawn things (boxes, buttons, notes) never cast shadows. Their doubled stroke is the only depth they get.

### Shadow Vocabulary
- **Taped lift** (`0 10px 24px -8px rgba(20,20,20,.28), 0 2px 4px rgba(20,20,20,.08)`): every taped media frame.
- **Thumb lift** (`0 3px 8px -2px rgba(0,0,0,.25)`): the small taped thumbnails in the contents list, with a 3px white border.
- **Night panel** (`0 18px 40px -18px rgba(20,20,20,.35)`): Rook's navy panel resting on the page.

### Named Rules
**The Stuck-On Rule.** A shadow means a physical object taped or laid on the paper. Drawn marks are flat.

## Shapes

The core form is the wobbled hand-drawn box. A 2.5px `currentColor` stroke on a pseudo-element, with an asymmetric radius (`wobble`), is run through the `#wobble` SVG filter (fractal noise at 0.035, displacement 3.2) so no two edges are straight. The text inside is never filtered.

Three SVG filters live in one hidden `<svg class="defs">` at the top of the body:
- **wobble**: marker strokes, doodles, boxes and buttons.
- **smear** (anisotropic noise 0.02 / 0.18, displacement 14): the highlighter band's ragged, streaky edges.
- **tear** (noise 0.6, displacement 6): roughens the tape strips, whose torn ends are cut by an inline SVG mask (a zig-zag polygon at 100% × 100%).

Arrows are hand-drawn SVG paths (2.6px round-capped ink) that share one open-chevron `#head` marker using `context-stroke`, so arrowheads take the pen colour. Media are rectangles in a white 10px frame, and only the Rook demo screen (6px) and card (10px) use plain radii, because they depict UI from Rook's world. The film pause control is a pill.

## Components

### Buttons
Marker words in a doubled hand stroke: the first stroke sits true, and the second is offset 4px down-right at 85% opacity, like a pen gone round twice.
- **Shape:** wobbled box (`wobble` radius, wobble filter on both strokes).
- **Marker (default):** no fill, ink text and strokes. Used for "Open the repo", GitHub, and "Open it full screen".
- **Yellow:** highlighter-yellow fill. Used once, for the hero's primary "See all four".
- **Ink:** ink fill, paper text. Used on the yellow closing band.
- **Hover / Active:** hover lifts the button (translate −1px, −2px, rotate −1deg) and opens the second stroke to 6px. Active presses it down 2px and snaps the second stroke onto the first. Both use 0.35s `ease`.
- **Icons:** inline SVG arrows at 1em, 2.6px round stroke, `currentColor`.

### Margin notes
Handwritten annotations in the `note` style, in ink or `--pen`, tilted −3 to 2deg and placed beside the thing they explain, often with a drawn arrow. A **note box** puts the note inside a wobbled box on paper (the hero's spoken "Hey Nova" line). Notes annotate content. They are never used as a section label above a heading.

### Taped media
Films, live embeds and art sit in a white 10px frame with the taped lift. Two translucent cream tape strips (96 × 28px) are stuck at the top corners. Each strip is cut by an SVG mask with zig-zag torn ends, and `#tear` roughens it further. They are angled at −6deg and 5deg. The frame is tilted (1.4deg or −1.1deg). Films are muted, looped and inline with posters. They play only while 35% visible, and a pill pause control (paper at 92%, turning yellow on hover) sits bottom-right.

### Spread band
The project name sits in a full-bleed highlighter band in `--hl` at 90% opacity, multiplied, run through `#smear` and rotated −0.8deg. Ink on every band stays at or above 3:1 for this display size (Rook's crimson band is the lowest at about 3.2:1).

### Napkin flow
How-it-works steps drawn as wobbled boxes on paper, each tilted a different way. The first step is washed with 55% `--hl`, and steps are joined by drawn ink arrows. Each step has a marker-caps name with a small Shantell caption in soft ink. Below 900px the flow stacks vertically.

### Navigation
A sticky top strip: the marker-caps wordmark "Deepanshu" with the handle in deep teal, and three marker-caps links on the right. On hover a 3px teal underline draws in from the left over 0.5s. The contents list is the in-page navigation, with a taped thumb per project that straightens and scales to 1.08 on hover.

### Rook night panel (signature)
Rook's spread drops into a navy panel with a mock screen. A thin crimson edge line on the right slides Rook's tab out on hover, focus or tap (`aria-expanded` toggles for touch), and a "Next move" card fades in. Rook's poses sit below on a soft drop shadow. Rook is cool and mysterious, never cartoony. His motion is slow and smooth (a 0.9s slide, a 0.7s fade with a 0.25s delay), with no bounce, squash or wobble filter on his art.

### Motion
- **Draw-on:** highlighters grow left to right (`background-size` 0 to 100% over 1.1s), doodle paths stroke in through `stroke-dashoffset` (1s, staggered 0.5/0.7/0.9s), spread bands scale in from the left (1.2s), and the hero note box fades up 8px (0.6s). Everything uses `ease` (cubic-bezier(.16,1,.3,1)), fires once at 35% visibility, and never replays.
- **Reduced motion:** the hidden starting states exist only inside `prefers-reduced-motion: no-preference` and only once JS has added the `.js` class, so with reduced motion or no JS every mark is already drawn. Under `reduce`, every transition is disabled, smooth scrolling is turned off, and films lose autoplay and start paused. `?still` renders the drawn state for screenshots.

## Do's and Don'ts

### Do:
- **Do** set `--hl` and `--pen` on every new project spread from that project's own identity, and pick a `--pen` that reaches 4.5:1 on paper (or lift it for a dark ground, as Rook's crimson becomes `rook-crimson-lifted` on navy).
- **Do** put the wobble filter on a stroke pseudo-element or a doodle SVG, never on an element that contains text.
- **Do** tape real artifacts (film, art, live embeds) into the page with the white frame, tape strips and a slight tilt. Show the work moving before describing it.
- **Do** draw marks on once as they arrive, with `ease`, and make sure the reduced-motion and no-JS states show everything already drawn.
- **Do** keep Rook slow, smooth and unfiltered: cool and mysterious, never cartoony.
- **Do** give every focus state a visible ring that reaches 3:1 against the paper.

### Don't:
- **Don't** repaint a project in house colours or another project's ink. The portfolio presents each identity as it is.
- **Don't** set text in a `--hl` colour, highlighter yellow or marker teal. They are washes and strokes.
- **Don't** put shadows on drawn marks. Shadows belong only to stuck-on objects.
- **Don't** fall back to a grid of equal dark project cards. Each project is a spread with its own board.
- **Don't** add a third typeface. Margin voice comes from Shantell Sans with `INFM` at 100.
- **Don't** restyle the embedded Murmuration page. It is its own artifact.
