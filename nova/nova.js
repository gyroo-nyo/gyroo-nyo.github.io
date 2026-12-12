// Nova page: the whole trip replayed for a phrase you pick, and the real wake-word rule to type into.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- the whole trip, replayed (sample replies, not the live app) ----
const trips = {
  dikkat: ['heard live: “Yadikatesh”', 'Whisper fixes it: “kya dikkat hai”', 'code help', 1, 'reads your selection, the open file and the error on screen', '“line 12 reads one past the end of items”'],
  kendrick: ['heard live: “hey Nova, play some Kendrick”', 'Whisper agrees, nothing to fix', 'music, and Kendrick is an artist', 0, 'Apple Music: his best album, from track 1', '“his best album, from track 1”'],
  port: ['heard live: “what’s on port 3000”', 'nothing to fix', 'a port question', 0, 'asks the Mac which process is listening', '“node is listening on 3000”'],
  div: ['heard live: “how do I center a div”', 'nothing to fix', 'no tool fits, so chat', 2, 'Apple’s on-device model answers', '“flexbox, then place-items: center”'],
};
const tries = [...document.querySelectorAll('.try')], steps = [...document.querySelectorAll('.trip > li')], jobs = [...document.querySelectorAll('.trip .job')];
let timers = [];
const run = key => {
  const [hear, clean, route, pick, doing, show] = trips[key];
  timers.forEach(clearTimeout);
  tries.forEach(b => b.setAttribute('aria-pressed', b.dataset.trip === key));
  steps.forEach(li => { li.classList.remove('lit'); li.querySelector('.trace').textContent = ''; });
  jobs.forEach(j => j.classList.remove('pick', 'dim'));
  timers = [hear, clean, route, doing, show].map((text, i) => setTimeout(() => {
    steps[i].querySelector('.trace').textContent = text;
    steps[i].classList.add('lit');
    if (i === 3) jobs.forEach((j, n) => j.classList.add(n === pick ? 'pick' : 'dim'));
  }, still ? 0 : 150 + i * 620));
};
tries.forEach(b => b.addEventListener('click', () => run(b.dataset.trip)));
// play the Hinglish one once when the napkin comes into view, so it's clear the boxes are alive
const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); if (!tries.some(b => b.ariaPressed === 'true')) run('dikkat'); } }, { threshold: .45 });
seen.observe(document.querySelector('.trip'));

// ---- the wake word: a port of NovaKit's WakeWordMatcher.soundsLikeNova, with the reason it says no ----
const vowel = c => 'aeiou'.includes(c);
// n + vowel ... exactly one v/w (an r between a vowel and a consonant is skipped) ... ending vowel, 4 to 6 letters
const core = l => {
  if (l[0] !== 'n' || l.length < 4 || l.length > 6 || !vowel(l.at(-1)) || !vowel(l[1])) return null;
  let v = -1;
  for (let i = 1; i < l.length; i++) {
    const c = l[i];
    if (vowel(c) || (c === 'r' && vowel(l[i - 1]) && i + 1 < l.length && !vowel(l[i + 1]))) continue;
    if ((c !== 'v' && c !== 'w') || v >= 0) return null;
    v = i;
  }
  return v > 0 ? [0, v, l.length - 1] : null;
};
const match = word => {
  const w = word.toLowerCase();
  if (/^(नोव|नव)/.test(w)) return { marks: [] };
  const l = [...w].filter(c => /\p{L}/u.test(c));
  if (l.at(-1) === 'h') l.pop(); // "novah"
  for (let k = 0; k <= 3 && l.length - k >= 4; k++) {
    const m = core(l.slice(k));
    if (m) return { marks: m.map(i => i + k) };
  }
  for (const g of ['hey', 'hay', 'hai', 'oye', 'oy']) {
    if (w.startsWith(g) && ['ova', 'ava', 'owa', 'awa'].includes(l.slice(g.length).join(''))) return { marks: [g.length, g.length + 1, g.length + 2] };
  }
  return { why: l[0] !== 'n' ? 'no n…v…vowel shape, even with up to 3 letters in front'
    : l.length > 6 ? 'too long to be the name' : l.length < 4 ? 'too short'
    : !vowel(l.at(-1)) ? `ends in ${l.at(-1)}, not a vowel`
    : !vowel(l[1]) ? `“${l[1]}” right after the n` : 'needs v or w as its only other consonant' };
};
const input = document.getElementById('wake-in'), out = document.querySelector('.wake-out');
const test = () => {
  const word = (input.value.match(/[\p{L}]+/u) || [''])[0];
  out.replaceChildren();
  if (!word) return;
  const { marks, why } = match(word), shown = document.createElement('b');
  [...word].forEach((c, i) => { const s = document.createElement(marks?.includes(i) ? 'i' : 'span'); s.textContent = c; shown.append(s); });
  const verdict = document.createElement('span');
  verdict.className = marks ? 'yes' : 'no';
  verdict.textContent = marks ? 'wakes him' : `stays asleep: ${why}`;
  out.className = 'wake-out ' + (marks ? 'is-yes' : 'is-no');
  out.append(shown, verdict);
};
input.addEventListener('input', test);
test();
// self-check against the cases in NovaKit's own comment
console.assert(['nova', 'nurva', 'nowa', 'oinava', 'vainova', 'heyova'].every(w => match(w).marks) &&
  ['never', 'novel', 'navy', 'supernova', 'casanova'].every(w => match(w).why), 'wake-word port drifted from NovaKit');
