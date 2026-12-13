// The dashcam demo: 30 one-second cells roll left; marking highlights the clip Lens would cut
// (12 s before the mark, 3 s after), waits out those 3 s, then shows the folder it saves.
const cam = document.querySelector('.cam');
if (cam) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cells = cam.querySelector('.cam-cells'), clip = cam.querySelector('.cam-clip');
  const say = cam.querySelector('.cam-say'), btn = cam.querySelector('.cam-mark'), folder = cam.querySelector('.cam-folder');
  const N = 30, BEFORE = 12, AFTER = 3;
  // a cell is one second; some seconds hold a tap, a few hold a log line
  const second = () => { const li = document.createElement('li'); const r = Math.random(); if (r < .35) li.className = 'tap'; else if (r < .45) li.className = 'log'; return li; };
  for (let i = 0; i < N; i++) cells.append(second());
  let state = 'rolling', after = 0, bugs = 142;
  const tick = () => {
    if (state === 'saved') return;
    cells.firstElementChild.remove(); cells.append(second());
    if (state === 'marked' && ++after >= AFTER) save();
    else if (state === 'marked') say.textContent = `marked. finishing the clip: ${AFTER - after} s`;
    place();
  };
  // the clip window: 12 s before the mark to 3 s after it; the mark slides left as the strip rolls
  const place = () => {
    if (state === 'rolling') { clip.style.opacity = 0; return; }
    const m = N - after, start = m - BEFORE, end = Math.min(m + AFTER, N);
    clip.style.opacity = 1; clip.style.left = `${start / N * 100}%`; clip.style.width = `${(end - start) / N * 100}%`;
    clip.style.setProperty('--flag', `${(m - start) / (end - start) * 100}%`);
  };
  const save = () => {
    state = 'saved'; cam.dataset.state = state; place();
    cam.querySelector('.cam-name').textContent = `bug-0${bugs++}/`;
    folder.hidden = false;
    say.textContent = `saved as ${cam.querySelector('.cam-name').textContent}. in the app you’d type a note next.`;
    btn.disabled = false; btn.innerHTML = 'Keep recording <kbd>F8</kbd>';
  };
  const mark = () => {
    if (state === 'marked') return;
    if (state === 'saved') { state = 'rolling'; cam.dataset.state = state; folder.hidden = true; btn.innerHTML = 'Mark it <kbd>F8</kbd>'; say.textContent = 'recording. older seconds drop off the left.'; place(); return; }
    state = 'marked'; cam.dataset.state = state; after = 0;
    btn.disabled = true; btn.textContent = 'Cutting the clip…';
    say.textContent = `marked. finishing the clip: ${AFTER} s`;
    place();
    if (reduce) { after = AFTER; save(); }
  };
  btn.addEventListener('click', mark);
  // F8 works only while the demo is on screen and no modifier is held
  let onScreen = false;
  addEventListener('keydown', e => { if (e.key === 'F8' && onScreen && !(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)) { e.preventDefault(); mark(); } });
  // roll only while the demo is on screen
  let timer;
  new IntersectionObserver(([e]) => {
    clearInterval(timer); onScreen = e.isIntersecting;
    if (e.isIntersecting && !reduce) timer = setInterval(tick, 1000);
  }).observe(cam);
  place();
}
