document.documentElement.classList.add('js');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?still: everything already drawn, for screenshots
if (location.search.includes('still')) document.documentElement.classList.remove('js');

// Marker strokes draw once when they arrive; films play only while on screen.
const io = new IntersectionObserver(entries => {
  for (const e of entries) {
    const el = e.target;
    if (el.tagName === 'VIDEO') {
      if (el.dataset.paused) continue;
      e.isIntersecting ? el.play().catch(() => {}) : el.pause();
    } else if (e.isIntersecting) {
      el.classList.add('drawn');
      io.unobserve(el);
    }
  }
}, { threshold: 0.35 });
document.querySelectorAll('[data-draw]').forEach(el => io.observe(el));

document.querySelectorAll('.film').forEach(fig => {
  const video = fig.querySelector('video');
  const btn = fig.querySelector('.pause');
  const label = btn.getAttribute('aria-label');
  const sync = () => {
    const playing = !video.paused;
    btn.textContent = playing ? 'Pause' : 'Play';
    btn.setAttribute('aria-label', playing ? label : label.replace('Pause', 'Play'));
  };
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  btn.addEventListener('click', () => {
    if (video.paused) { delete video.dataset.paused; video.play(); }
    else { video.dataset.paused = '1'; video.pause(); }
  });
  if (reduce) { video.removeAttribute('autoplay'); video.pause(); video.dataset.paused = '1'; }
  else io.observe(video);
  sync();
});

// Rook's edge tab: hover and focus slide it out in CSS; a tap toggles it for touch screens.
const edge = document.querySelector('.edge');
edge.addEventListener('click', () => {
  const open = edge.getAttribute('aria-expanded') !== 'true';
  edge.setAttribute('aria-expanded', open);
  edge.querySelector('.sr').textContent = open ? 'Hide Rook' : 'Show Rook';
});

// Launch film starts muted when scrolled to (browsers block autoplay with sound); controls unmute it.
if (!reduce) io.observe(document.querySelector('.launch video'));

// Quiet "sound on" pill; hides once the film has sound, whichever control unmuted it.
const launch = document.querySelector('.launch video'), unmute = document.querySelector('.unmute');
unmute.addEventListener('click', () => { launch.muted = false; launch.play().catch(() => {}); });
launch.addEventListener('volumechange', () => { unmute.hidden = !launch.muted; });

// ---- easter eggs ----
const root = document.documentElement;

// DMC: every new thing a visitor finds bumps the style rank (D → SSS).
const RANKS = [[1, 'D', 'drifting'], [2, 'C', 'curious'], [3, 'B', 'bold'], [4, 'A', 'awesome'], [6, 'S', 'stylish'], [8, 'SS', 'sensational'], [10, 'SSS', 'spectacular']];
const rank = document.querySelector('.rank'), found = new Set();
const style = what => {
  if (found.has(what)) return;
  found.add(what);
  const [, letter, word] = RANKS.filter(([n]) => found.size >= n).pop();
  if (rank.dataset.rank === letter) return;
  rank.hidden = false;
  rank.dataset.rank = letter;
  rank.querySelector('b').textContent = letter;
  rank.querySelector('span').textContent = word;
  rank.classList.remove('up'); void rank.offsetWidth; rank.classList.add('up');
  clearTimeout(rank.rest);
  rank.rest = setTimeout(() => rank.classList.remove('up'), letter === 'SSS' ? 10000 : 4000);
};
const crossing = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && style(e.target.id)), { rootMargin: '-45% 0px -45% 0px' });
['nova', 'lens', 'rook', 'murmuration', 'about'].forEach(id => crossing.observe(document.getElementById(id)));
launch.addEventListener('volumechange', () => launch.muted || style('sound'));
document.querySelectorAll('.pause').forEach(b => b.addEventListener('click', () => style('pause')));
['pointerenter', 'click'].forEach(t => edge.addEventListener(t, () => style('rook-tab')));
const flock = document.querySelector('.live iframe');
flock.addEventListener('load', () => { try { flock.contentWindow.addEventListener('pointermove', () => style('flock'), { once: true }); } catch {} });
document.querySelector('.wanted').addEventListener('pointerenter', () => style('wanted'));

// Witcher: the medallion hums now and then; pressed, the page greys and hidden notes glow.
const CLUES = [
  ['#nova h2', 'the wake word answers to “Nurva”, “nava” and “Oinava”: real mishearings, all in the tests'],
  ['#lens h2', '0 false alarms on 1,120 frames from a live game'],
  ['#rook h2', 'Rook only ticks the exact checkbox in your note. nothing else, ever'],
  ['#murmuration h2', 'every bird watches its 7 nearest neighbours, like real starlings'],
  ['.about h2', 'no framework on this page: plain HTML, CSS and a bit of JS'],
];
const medal = document.querySelector('.medallion');
let clues;
const place = () => clues?.forEach(([h, c]) => {
  const r = h.getBoundingClientRect(), beside = r.right + 290 < innerWidth;
  c.style.left = (beside ? r.right + 20 : r.left) + 'px';
  c.style.top = (beside ? r.top : r.bottom + 6) + scrollY + 'px';
});
medal.addEventListener('click', () => {
  clues ??= CLUES.map(([sel, text]) => {
    const c = Object.assign(document.createElement('p'), { className: 'clue note', textContent: text });
    document.body.append(c);
    return [document.querySelector(sel), c];
  });
  const on = root.classList.toggle('senses');
  medal.setAttribute('aria-pressed', on);
  place();
  style('senses');
});
addEventListener('resize', place);
addEventListener('keydown', e => e.key === 'Escape' && root.classList.contains('senses') && medal.click());
const hum = reduce ? 0 : setInterval(() => {
  if (found.has('senses')) return clearInterval(hum);
  medal.classList.remove('hum'); void medal.offsetWidth; medal.classList.add('hum');
}, 9000);

// JoJo: hitting the bottom tints everything sepia for a beat and leaves the arrow.
new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  style('bottom');
  root.classList.add('tbc', 'tbc-on');
  setTimeout(() => root.classList.remove('tbc-on'), 2600);
}, { threshold: 0.9 }).observe(document.querySelector('.foot'));
