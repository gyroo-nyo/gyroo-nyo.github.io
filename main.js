document.documentElement.classList.add('js');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?still: everything already drawn, for screenshots
if (location.search.includes('still')) document.documentElement.classList.remove('js');

// Marker strokes draw once when they arrive; films play only while on screen.
const io = new IntersectionObserver(entries => {
  for (const e of entries) {
    const el = e.target;
    if (el.tagName === 'VIDEO') {
      if (!e.isIntersecting || e.intersectionRatio < .35) {
        if (!el.paused) { el.dataset.offscreen = '1'; el.pause(); }
      } else if (!el.dataset.paused) {
        el.play().catch(() => {});
      }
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
    if (video.paused) { delete video.dataset.paused; video.play().catch(sync); }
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
  edge.toggleAttribute('data-dismissed', !open);
  document.getElementById('rook-card').setAttribute('aria-hidden',String(!open));
  edge.querySelector('.sr').textContent = open ? 'Hide Rook' : 'Show Rook';
});

for (const event of ['pointerleave','blur']) {
  edge?.addEventListener(event, () => {
    if (!edge.matches(':hover,:focus-visible')) edge.removeAttribute('data-dismissed');
  });
}

// Launch film starts muted when scrolled to (browsers block autoplay with sound); controls unmute it.
// Quiet "sound on" pill; hides once the film has sound, whichever control unmuted it.
const launch = document.querySelector('.launch video'), unmute = document.querySelector('.unmute');
if (launch) {
  // A manual pause must survive scrolling away and returning.
  launch.addEventListener('pause', () => {
    if (!launch.dataset.offscreen) launch.dataset.paused = '1';
    delete launch.dataset.offscreen;
  });
  launch.addEventListener('play', () => { delete launch.dataset.paused; });
  launch.addEventListener('ended', () => { launch.dataset.paused = '1'; });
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

// Page change: a yellow sheet sweeps up on one soft curve and the next page's mark comes alive on it:
// Nova's eyes open, or a name writes itself in. The next page loads under the sheet (a script at the top of
// its body puts the same sheet back before anything paints), the mark finishes there (a glance and a blink,
// the straw hat dropping on, an SSS rank stamping on), then the sheet lifts away. Only between zine pages; files and Murmuration open plainly.
const glide = 'cubic-bezier(.16,1,.3,1)';
const hat = '<svg class="doodle hat" viewBox="0 0 124 70"><path d="M4 54 C 18 42, 104 40, 120 52 C 106 64, 20 66, 4 54 Z"/><path d="M34 49 C 30 10, 92 6, 90 47"/><path d="M34 41 C 52 36, 72 36, 90 40"/></svg>';
const zinePages = {
  '/': {
    mark: `<span class="sheet-name">Deepanshu${hat}</span>`,
    enter: m => [m.querySelector('.sheet-name').animate({ clipPath: ['inset(-80% 100% -10% -40%)', 'inset(-80% 0 -10% -40%)'] }, { duration: 420, easing: glide, fill: 'backwards' })],
    arrive: m => m.querySelector('.hat').animate([{ translate: '0 -.4em', rotate: '-28deg', opacity: 0 }, { translate: '0 0', rotate: '-6deg', opacity: 1 }], { duration: 380, easing: glide, fill: 'both' }),
    hold: 220,
  },
  '/lens/': {
    mark: '<span class="sheet-lens"><span>Playtest</span><span>Lens</span><b class="rank">SSS</b></span>',
    enter: m => [...m.querySelectorAll('.sheet-lens>span')].map((s, i) => s.animate({ clipPath: ['inset(-20% 100% -20% 0)', 'inset(-20% 0 -20% 0)'] }, { duration: 300, delay: i * 140, easing: glide, fill: 'backwards' })),
    // a style-meter rank stamps on as the page lands
    arrive: m => m.querySelector('.rank').animate([{ scale: 2.4, opacity: 0, rotate: '-20deg' }, { scale: .92, opacity: 1, rotate: '-12deg', offset: .6 }, { scale: 1, opacity: 1, rotate: '-12deg' }], { duration: 360, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'both' }),
    hold: 260,
  },
  '/nova/': {
    mark: '<span class="sheet-eyes"><i></i><i></i></span>',
    enter: m => [...m.querySelectorAll('i')].map(i => i.animate({ scale: ['1 .08', '1 1'] }, { duration: 380, easing: glide, fill: 'backwards' })),
    arrive: m => m.querySelectorAll('i').forEach(i => i.animate([{ translate: '0 0', scale: '1 1' }, { translate: '-.22em 0', scale: '1 1', offset: .35 }, { translate: '-.22em 0', scale: '1 1', offset: .55 }, { translate: '0 0', scale: '1 .1', offset: .8 }, { translate: '0 0', scale: '1 1' }], { duration: 560, easing: 'cubic-bezier(.45,0,.2,1)' })),
    hold: 300,
  },
};
const ease = t => t < .5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4; // a slow start, a long glide, a soft landing
const tween = (ms, frame) => new Promise(done => {
  const t0 = performance.now();
  const tick = now => { const p = Math.min(1, (now - t0) / ms); frame(ease(p)); p < 1 ? requestAnimationFrame(tick) : done(); };
  requestAnimationFrame(tick);
});
const sheet = mark => {
  document.body.insertAdjacentHTML('beforeend', `<div class="sheet" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path/></svg><b>${mark}</b></div>`);
  return document.body.lastElementChild;
};
// The moving edge bows in the middle while it travels and lands flat.
const cover = (el, e) => { const y = 100 - 100 * e, bow = 16 * Math.sin(Math.PI * e); el.firstChild.firstChild.setAttribute('d', `M0 100V${y}Q50 ${y - bow} 100 ${y}V100Z`); };
const lift = (el, e) => { const y = 100 - 100 * e, bow = 16 * Math.sin(Math.PI * e); el.firstChild.firstChild.setAttribute('d', `M0 0V${y}Q50 ${y + bow} 100 ${y}V0Z`); };
const leave = el => tween(700, e => {
  lift(el, e);
  el.lastChild.style.transform = `translateY(${-70 * e}px)`;
  el.lastChild.style.opacity = Math.max(0, 1 - e * 2.2);
}).then(() => el.remove());
const wipe = () => {
  const page = zinePages[location.pathname];
  const el = document.querySelector('.sheet') || sheet(page?.mark || '');
  lift(el, 0);
  document.documentElement.classList.remove('sheet-in');
  if (page) page.arrive(el.lastChild);
  setTimeout(() => leave(el), page ? page.hold : 0);
};
// What the sheet uncovers rises into place in reading order, then the marker marks draw on.
const rise = () => [...document.querySelectorAll('.back, .spread-head .lede, .page-copy > *, .page-art, .hero-copy > *, .hero-art, .launch, .napkin, .lens-board')]
  .filter(el => { const b = el.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; })
  .forEach((el, i) => el.animate({ opacity: [0, 1], translate: ['0 22px', '0 0'] },
    { duration: 900, delay: 180 + i * 70, easing: glide, fill: 'backwards' }));
if (arriving) {
  const target = zinePages[location.pathname];
  if (target) sheet(target.mark);
  wipe(); rise(); setTimeout(observeDraw, 380);
}
addEventListener('pageshow', e => { if (e.persisted && document.querySelector('.sheet')) wipe(); });
if (!reduce) document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target
    || a.origin !== location.origin || a.pathname === location.pathname || !(a.pathname in zinePages)) return;
  try { sessionStorage.sheet = a.pathname; } catch { return; }
  e.preventDefault();
  const page = zinePages[a.pathname], el = sheet(page.mark);
  let gone = false;
  const go = () => { if (!gone) { gone = true; location.href = a.href; } };
  let entered;
  el.lastChild.style.visibility = 'hidden'; // the mark waits until the sheet has passed the middle, never over the old page
  tween(550, e => {
    cover(el, e);
    el.lastChild.style.transform = `translateY(${40 * (1 - e)}px)`;
    if (e >= .5 && !entered) { el.lastChild.style.visibility = ''; entered = Promise.all(page.enter(el.lastChild).map(x => x.finished)); }
  }).then(() => entered).then(go);
  setTimeout(go, 1100); // in case frames stop (a background tab)
});
