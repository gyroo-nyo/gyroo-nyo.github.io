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
