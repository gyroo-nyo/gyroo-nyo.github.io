# Saved idea: project pages + page transition (not live)

Owner's call (2026-12-13): keep this as a saved idea, not on the site yet.

What is on this branch:
- `nova/index.html` + `nova/nova.js`: Nova build-diary page. It covers the trip replay (phrase buttons light Hear → Clean up → Route → Do → Show, with sample replies), a live wake-word tester (a JS port of NovaKit's soundsLikeNova, self-checked) and five problems with drawn diagrams.
- `main.js`: the page-change "yellow sheet". One curved yellow sheet rises with the page name (800ms), the next page loads under the same yellow, then it lifts (1000ms); content rises, then the marks draw. It was earlier tried as a zigzag scribble and as a looping scribble, and the owner rejected both as busy.
- `index.html`: a temp "How I built it" button in the Nova spread, plus the head line for the sheet.
- Before shipping: cut the transition to ~1.2s total, shorten the home Nova section, and fix "three tiny sounds" → four.

DESIGN.md text to merge back if shipped:
- Own Ink Rule, append: A project page (such as `nova/`) wears its project's ink over the whole page (`--hl`, `--pen`, `--mark` and text selection set on `body`), and only its closing band and the page-change sheet are house yellow.

### Project pages
Each project can have its own page (`nova/index.html`) that reads as a build diary: a back link, the project's highlighter band as the h1, a lede with Download and Repo, the facts list and the taped film. Then comes "the whole trip, on a napkin", a five-column flow of sketch boxes. After that, each hard problem is told in two short first-person paragraphs beside a drawing of the mechanism, with sides alternating. The page closes with the launch film and the yellow band. Below 900px the film moves up under the buttons, so the work still shows in the first phone screen. The pages share `style.css` and `main.js` with home.

### Page-change scribble (signature)
Moving between zine pages (home and the project pages, never Murmuration or file links) scribbles house yellow over the screen. It is one fat highlighter line, about 1.4 rows thick, drawn in screen pixels with `stroke-dashoffset` over 620ms. The line loops across the screen in alternating rows, and each row varies its loop size, phase and tilt. A darker ridge (#f3d523) runs down the line, and `#smear` roughens its edges. The next page opens under a flat yellow cover (an inline head script plus `body::after`). The scribble then unwinds over 760ms. What it uncovers rises 22px into place in reading order (80ms stagger), and the marker marks draw on after it (420ms). Back from the browser cache unwinds it too. Under reduced motion it is skipped.

