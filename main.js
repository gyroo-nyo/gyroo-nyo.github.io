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
const arriving = document.documentElement.classList.contains('sheet-in');
const observeDraw = () => document.querySelectorAll('[data-draw]').forEach(el => io.observe(el));
if (!arriving) observeDraw(); // arriving under the yellow sheet: the marks wait until it lifts (see the end)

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
edge?.addEventListener('click', () => {
  const open = edge.getAttribute('aria-expanded') !== 'true';
  edge.setAttribute('aria-expanded', open);
  edge.querySelector('.sr').textContent = open ? 'Hide Rook' : 'Show Rook';
});

// Launch film starts muted when scrolled to (browsers block autoplay with sound); controls unmute it.
// Quiet "sound on" pill; hides once the film has sound, whichever control unmuted it.
const launch = document.querySelector('.launch video'), unmute = document.querySelector('.unmute');
if (launch) {
  if (!reduce) io.observe(launch);
  unmute.addEventListener('click', () => { launch.muted = false; launch.play().catch(() => {}); });
  launch.addEventListener('volumechange', () => { unmute.hidden = !launch.muted; });
}

// Rook's planner card reads today like a Persona calendar: the visitor's own date and time of day.
const cal = document.querySelector('.cal');
if (cal) {
  const now = new Date(), h = now.getHours();
  const part = h === 0 ? 'dark hour' : h < 5 ? 'late night' : h < 8 ? 'early morning' : h < 12 ? 'morning'
    : h < 13 ? 'lunchtime' : h < 15 ? 'afternoon' : h < 18 ? 'after school' : 'evening';
  cal.querySelector('.cal-d').textContent = `${now.getMonth() + 1}/${now.getDate()}`;
  cal.querySelector('.cal-w').textContent = now.toLocaleDateString('en', { weekday: 'short' });
  cal.querySelector('.cal-t').textContent = part;
}

// Page change: a yellow sheet with the next page's name sweeps up over the screen on one soft curve,
// the next page loads under it, then the sheet lifts away. Only between zine pages; files and Murmuration open plainly.
const zinePages = { '/': 'Deepanshu', '/nova/': 'Nova' };
const ease = t => t < .5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4; // a slow start, a long glide, a soft landing
const tween = (ms, frame) => new Promise(done => {
  const t0 = performance.now();
  const tick = now => { const p = Math.min(1, (now - t0) / ms); frame(ease(p)); p < 1 ? requestAnimationFrame(tick) : done(); };
  requestAnimationFrame(tick);
});
const sheet = label => {
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path/></svg><b></b></div>`);
  const el = document.body.lastElementChild;
  el.querySelector('b').textContent = label;
  return el;
};
// The moving edge bows in the middle while it travels and lands flat.
const cover = (el, e) => { const y = 100 - 100 * e, bow = 16 * Math.sin(Math.PI * e); el.firstChild.firstChild.setAttribute('d', `M0 100V${y}Q50 ${y - bow} 100 ${y}V100Z`); };
const lift = (el, e) => { const y = 100 - 100 * e, bow = 16 * Math.sin(Math.PI * e); el.firstChild.firstChild.setAttribute('d', `M0 0V${y}Q50 ${y + bow} 100 ${y}V0Z`); };
const leave = el => tween(1000, e => {
  lift(el, e);
  el.lastChild.style.transform = `translateY(${-70 * e}px)`;
  el.lastChild.style.opacity = Math.max(0, 1 - e * 2.2);
}).then(() => el.remove());
const wipe = () => {
  const el = document.querySelector('.sheet') || sheet(sessionStorage.sheet || '');
  lift(el, 0);
  document.documentElement.classList.remove('sheet-in');
  leave(el);
};
// What the sheet uncovers rises into place in reading order, then the marker marks draw on.
const rise = () => [...document.querySelectorAll('.back, .spread-head .lede, .page-copy > *, .page-art, .hero-copy > *, .hero-art, .launch, .napkin, .lens-board')]
  .filter(el => { const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; })
  .forEach((el, i) => el.animate({ opacity: [0, 1], translate: ['0 22px', '0 0'] },
    { duration: 900, delay: 280 + i * 80, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
if (arriving) { wipe(); sessionStorage.removeItem('sheet'); rise(); setTimeout(observeDraw, 520); }
addEventListener('pageshow', e => { if (e.persisted && document.querySelector('.sheet')) wipe(); });
if (!reduce) document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target
    || a.origin !== location.origin || a.pathname === location.pathname || !(a.pathname in zinePages)) return;
  e.preventDefault();
  const label = zinePages[a.pathname], el = sheet(label);
  sessionStorage.sheet = label;
  let gone = false;
  const go = () => { if (!gone) { gone = true; location.href = a.href; } };
  tween(800, e => {
    cover(el, e);
    el.lastChild.style.transform = `translateY(${40 * (1 - e)}px)`;
    el.lastChild.style.opacity = Math.max(0, e * 2 - 1);
  }).then(go);
  setTimeout(go, 1400); // in case frames stop (a background tab)
});
