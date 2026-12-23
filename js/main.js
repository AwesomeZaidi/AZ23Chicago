import { site, chapters, places, projects, films } from './content.js';
import { CARD_AT, FILM_AT, TOTAL, toScroll, fromScroll } from './path.js';
import { createWorld } from './world.js';
import { loadCardImages } from './cards.js';
import { createSound } from './sound.js';

const $ = id => document.getElementById(id), two = n => String(n).padStart(2, '0');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const link = ([text, href], cls = '', arrow = false) => {
  const a = el('a', { textContent: text, href, className: cls, target: href.startsWith('http') ? '_blank' : '', rel: 'noopener' });
  if (arrow) a.insertAdjacentHTML('beforeend', '<svg class="out" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M1 9 9 1M2.5 1H9v6.5"/></svg>');
  return a;
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Overlay
$('name').textContent = site.name; $('photo').src = site.photo; $('total').textContent = two(chapters.length);
$('endNote').textContent = site.endNote; $('endTitle').textContent = site.endTitle; $('legal').textContent = `© ${new Date().getFullYear()} · ${site.name}`;
$('endMain').append(link(site.endMain, 'call'));
$('endSmall').append(...site.links.map(([t, u]) => link([t, u], '', true)));
$('dock').append(...site.dock.map(l => link(l, '', true)));

const blocks = [];
const block = (node, a, b) => { $('copy').append(node); blocks.push({ node, a, b }); };
const tag = (n, text) => el('p', { className: 'tag' }, el('b', { textContent: two(n) }), el('span', { textContent: text }));
block(el('section', { className: 'block' }, el('h1', { textContent: site.intro })), -1, .042);
chapters.forEach((c, i) => c.show && block(el('section', { className: 'block' }, tag(i + 1, 'Chapter'), el('h2', { textContent: c.title }), el('p', { textContent: c.text })), ...c.show));
projects.forEach((p, i) => { const s = el('section', { className: 'block work' }, tag(i + 1, p.kind), el('h2', { textContent: p.title }), el('p', { textContent: p.text })); if (p.url) s.append(link([p.action, p.url], '', true)); s.style.setProperty('--c', p.color); block(s, CARD_AT[i] - .024, CARD_AT[i] + .026); });
films.forEach((f, i) => {
  const b = el('button', { type: 'button', className: 'watch', textContent: 'Watch the film' }), s = el('section', { className: 'block work' }, tag(i + 1, f.kind), el('h2', { textContent: f.title }), el('p', { textContent: f.text }), b);
  b.onclick = () => { const v = $('film'); v.src = f.src; v.poster = f.poster; v.setAttribute('aria-label', f.title); $('cinema').showModal(); v.play().catch(() => {}); world.hold(i, true); $('cinema').onclose = () => { v.pause(); v.removeAttribute('src'); v.load(); world.hold(i, false); }; };
  block(s, FILM_AT[i] - .017, FILM_AT[i] + .016);
});
$('closeFilm').onclick = () => $('cinema').close(); $('cinema').onclick = e => { if (e.target === $('cinema')) $('cinema').close(); };
const labels = places.map(t => { const s = el('span', { textContent: t }); $('labels').append(s); return s; });

const go = p => scrollTo({ top: toScroll(p) * (document.documentElement.scrollHeight - innerHeight), behavior: calm ? 'auto' : 'smooth' });
const railBar = $('rail').querySelector('b');
const nav = chapters.map((c, i) => {
  const b = el('button', { type: 'button' }, el('small', { textContent: two(i + 1) }), c.title);
  b.onclick = () => go(c.show ? (c.show[0] + c.show[1]) / 2 : i === 3 ? CARD_AT[0] : TOTAL);
  $('chapters').append(b);
  const tick = el('i'), name = el('span', { textContent: `${two(i + 1)} ${c.title}` }); tick.style.top = name.style.top = c.at / TOTAL * 100 + '%'; $('rail').append(tick, name);
  return { b, name };
});
$('again').onclick = $('home').onclick = e => { e.preventDefault(); go(0); };

// Sound
const sound = createSound(site.music, site.mix); let soundOn = false;
const setSound = on => { soundOn = on; $('sound').setAttribute('aria-pressed', on); $('soundState').textContent = on ? 'on' : 'off'; sound.set(on).catch(() => {}); };
$('sound').onclick = () => setSound(!soundOn);
document.addEventListener('visibilitychange', () => sound.sleep(document.hidden));
const bars = [...document.querySelectorAll('.bars i')];

// Pointer
const mouse = { x: 0, y: 0, px: innerWidth / 2, py: innerHeight / 2 }, ring = { x: mouse.px, y: mouse.py };
addEventListener('pointermove', e => { mouse.px = e.clientX; mouse.py = e.clientY; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; $('cursor').classList.toggle('big', !!e.target.closest?.('a,button')); });

// A finger stirs the picture too, while it scrolls.
for (const type of ['touchstart', 'touchmove']) addEventListener(type, e => { const f = e.touches[0]; if (!f) return; mouse.px = f.clientX; mouse.py = f.clientY; if (type === 'touchstart') world?.lifted(); }, { passive: true });

const enter = withSound => { document.body.classList.remove('gated'); if (withSound) setSound(true); };
$('enterSound').onclick = () => enter(true); $('enterMuted').onclick = () => enter(false);
history.scrollRestoration = 'manual'; scrollTo(0, 0);

const reps = $('reps'), count = reps.querySelector('b'), wire = $('wire'), [line, dot] = wire.children; let counted = 0, bump = 0;
let world, p = 0, last = 0, speed = 0, current = -1;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, dt = Math.min(.25, t - last || .016); last = t;
  const goal = fromScroll(Math.min(1, Math.max(0, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))));
  const before = p; p += (goal - p) * (calm ? 1 : 1 - Math.exp(-dt * 4.2)); if (Math.abs(goal - p) < 1e-5) p = goal;
  speed += (Math.min(3, Math.abs(p - before) / dt * 22) - speed) * Math.min(1, dt * 7);
  world.render(p, speed, t, dt, mouse);

  for (const { node, a, b } of blocks) {
    const k = ease((p - a) / .011) * ease((b - p) / .011), s = node.style;
    s.visibility = k > .01 ? 'visible' : 'hidden'; s.opacity = k; s.filter = k < .99 && !calm ? `blur(${(1 - k) * 14}px)` : 'none'; s.transform = `translateY(${(1 - k) * (p < (a + b) / 2 ? 22 : -14)}px)`;
  }
  labels.forEach((n, i) => {
    const k = ease((p - .288 - i * .008) / .008) * ease((.352 - p) / .008); n.style.opacity = k; if (k < .01) return;
    const m = world.mark(i), gap = innerWidth < 760 ? 29 : 75, x = Math.max(8, m.x - n.offsetWidth - gap); n.style.transform = `translate(${x}px,${m.y - n.offsetHeight / 2}px)`;
  });
  const lift = world.lift; wire.style.opacity = reps.style.opacity = lift.show; reps.style.visibility = lift.show > .01 ? 'visible' : 'hidden';
  if (lift.reps !== counted) { counted = lift.reps; count.textContent = counted; reps.lastChild.textContent = counted === 1 ? 'rep' : 'reps'; bump = 1; if (soundOn) sound.rep(counted); }
  if (lift.show > .01) {
    bump *= Math.exp(-dt * 7); count.style.transform = calm ? 'none' : `scale(${1 + bump * .12})`;
    const w = world.wrist(), phone = innerWidth < 760, h = reps.offsetHeight, x = phone ? innerWidth - 24 : innerWidth * .3, y = phone ? 84 : innerHeight * .2;
    reps.style.transform = `translate(${x - reps.offsetWidth}px,${y}px)`;
    const from = phone ? [x - reps.offsetWidth / 2, y + h + 8] : [x + 18, y + h * .42];
    line.setAttribute('x1', from[0]); line.setAttribute('y1', from[1]); line.setAttribute('x2', w.x); line.setAttribute('y2', w.y); dot.setAttribute('cx', w.x); dot.setAttribute('cy', w.y);
  }
  let c = -1; chapters.forEach((ch, i) => { if (p >= ch.at) c = i; });
  if (c !== current) { current = c; $('now').textContent = two(c + 1); nav.forEach(({ b, name }, i) => { b.classList.toggle('on', i === c); name.classList.toggle('on', i === c); i === c ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); }
  if (soundOn) sound.update(p, speed, c + 1, world.rings);
  const levels = soundOn && sound.bars(); bars.forEach((b, i) => b.style.height = (levels ? 3 + levels[i] * 10 : 3) + 'px');
  railBar.style.transform = `scaleY(${p / TOTAL})`; $('hint').style.opacity = p < .02 ? 1 : 0;
  const end = ease((p - (TOTAL - .045)) / .03); $('end').style.opacity = end; $('end').style.visibility = end > .01 ? 'visible' : 'hidden'; $('dock').style.opacity = 1 - end; $('dock').style.visibility = end > .9 ? 'hidden' : 'visible';
  ring.x += (mouse.px - ring.x) * Math.min(1, dt * 16); ring.y += (mouse.py - ring.y) * Math.min(1, dt * 16); $('cursor').style.transform = `translate(${ring.x}px,${ring.y}px)`;
}
(async () => {
  try {
    await Promise.race([document.fonts.load('400 58px Geist'), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    await new Promise(r => setTimeout(r, 30));
    await loadCardImages();
    world = createWorld($('stage'), { projects, films, names: site.grateful, character: site.character, calm });
    world.render(0, 0, 0, .016, mouse); requestAnimationFrame(frame);
    $('gateNote').textContent = 'Best with headphones'; $('enterSound').disabled = $('enterMuted').disabled = false;
  } catch (err) { console.error(err); $('gateNote').textContent = 'This page needs WebGL, and it could not start in this browser.'; }
})();
