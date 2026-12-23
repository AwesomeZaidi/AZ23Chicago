// An original score, played live by the browser. It is written as a loop of
// 16th notes; each chapter decides which instruments are up, so the music
// moves with the scroll. Set `music` in content.js to play your own file instead.
import { DOOR } from './path.js';
const BPM = 142, STEP = 60 / BPM / 4;
const hz = n => 440 * 2 ** ((n - 69) / 12);
// D minor, two bars a chord
const CHORDS = [[50, 57, 62, 65, 69], [46, 53, 62, 65, 70], [43, 50, 58, 62, 67], [45, 52, 57, 61, 67]];
const ROOTS = [38, 34, 31, 33];
const KICK = 'x.....x...x.....', SNARE = '........x.......', HATS = 'x.x.x.xxx.x.xxx.', BASS = 'x.....x...x..x..';
const ARP = [0, 2, 4, 3, 1, 4, 2, 3], LEAD = [74, 0, 0, 77, 0, 76, 0, 0, 74, 0, 69, 0, 0, 0, 72, 0];
//            pad  arp  drums hats bass lead brightness
const MIX = [[.8,  0,   0,    0,   .3,  0,   500],   // opening
             [.8,  .4,  .5,   0,   .5,  0,   900],   // 1
             [.45, 0,   .7,   .4,  .9,  0,   380],   // 2
             [.9,  .7,  .5,   .3,  .5,  .4,  1900],  // 3
             [.5,  .5,  1,    .9,  1,   0,   1500],  // 4
             [1,   .5,  .3,   0,   .6,  .3,  1100],  // 5, the films
             [.7,  .8,  1,    1,   1,   .8,  3000],  // 6
             [1,   .35, 0,    0,   .4,  .5,  1300]]; // 7

export function createSound(musicUrl, mix) {
  let ctx, out, tone, room, noise, meter, data, bus = {}, step = 0, next = 0, timer = 0, chapter = -1, on = false, tape, air, crackle, lastP = 0, lastZap = 0, score, guest, guestGain, walls = [], quiet = 0;

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  function hit(t, peak, decay, to) { const g = gain(0, to); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + decay); return g; }
  function osc(type, f, t, len, to, cents = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = cents; o.connect(to); o.start(t); o.stop(t + len); return o; }
  function hiss(t, len, type, f, q, to) { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(); n.buffer = noise; n.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; n.connect(b).connect(to); n.start(t, Math.random()); n.stop(t + len); return b; }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 12; limit.attack.value = .003; limit.release.value = .18;
    meter = ctx.createAnalyser(); meter.fftSize = 256; data = new Uint8Array(meter.frequencyBinCount);
    limit.connect(meter); meter.connect(ctx.destination); out = gain(0, limit);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3.2, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2; }
    const verb = ctx.createConvolver(); verb.buffer = ir; verb.connect(gain(.42, out)); room = gain(1, verb);
    score = gain(1, out);
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 500; tone.Q.value = 1.2; tone.connect(score); tone.connect(room);
    bus = { pad: gain(0, tone), arp: gain(0, tone), drums: gain(0, score), hats: gain(0, score), bass: gain(0, score), lead: gain(0, tone) };
    air = gain(0, out); air.connect(room); const w = hiss(0, 1e6, 'bandpass', 500, .8, air); air.band = w;
    crackle = gain(1, out); crackle.connect(room);
    if (musicUrl) { tape = new Audio(musicUrl); tape.loop = true; ctx.createMediaElementSource(tape).connect(gain(.8, score)); }
    if (mix?.src) {
      guest = new Audio(mix.src); guest.preload = 'auto';
      // The quiet intro plays once. After that it comes round from the part where the song is going.
      guest.addEventListener('ended', () => { guest.currentTime = mix.loop || 0; if (on) guest.play().catch(() => {}); });
      guestGain = gain(0, out); guestGain.connect(gain(.35, room));
      // Two filters in a row, so the top end is gone and only the thump and the hum get through. They open with the scroll.
      let to = guestGain; for (const q of [.5, .9]) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = mix.cutoff; f.Q.value = q; f.connect(to); to = f; walls.push(f); }
      ctx.createMediaElementSource(guest).connect(to);
      // Phones only let a sound start from a tap. This runs inside the tap on Sound, so touch the track now, silently, and scrolling can start it later.
      guest.play().then(() => guest.pause()).catch(() => {});
    }
    next = ctx.currentTime + .06;
  }

  function play(s, t) {
    const i = s % 16, bar = Math.floor(s / 32) % 4, chord = CHORDS[bar], root = ROOTS[bar];
    if (s % 32 === 0) for (const n of chord) for (const c of [-9, 8]) {
      const g = gain(0, bus.pad), len = STEP * 32; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.034, t + 1.1); g.gain.setValueAtTime(.034, t + len - .3); g.gain.linearRampToValueAtTime(0, t + len + 1.2); osc('sawtooth', hz(n), t, len + 1.3, g, c);
    }
    if (i % 2 === 0) { const n = chord[ARP[(s / 2) % 8]] + 12; osc('triangle', hz(n), t, .4, hit(t, .16, .36, bus.arp)); osc('square', hz(n + 12), t, .16, hit(t, .022, .14, bus.arp)); }
    if (KICK[i] === 'x') { const o = osc('sine', 150, t, .42, hit(t, .85, .4, bus.drums)); o.frequency.exponentialRampToValueAtTime(43, t + .11); }
    if (SNARE[i] === 'x') { hiss(t, .25, 'bandpass', 1900, .7, hit(t, .55, .2, bus.drums)); osc('triangle', 190, t, .12, hit(t, .28, .1, bus.drums)); }
    if (HATS[i] === 'x') hiss(t, .06, 'highpass', 8200, .6, hit(t, i % 4 ? .1 : .17, i === 14 ? .13 : .045, bus.hats));
    if (BASS[i] === 'x') { const g = hit(t, .5, STEP * 5.5, bus.bass); osc('sine', hz(root), t, STEP * 6, g); osc('triangle', hz(root + 12), t, STEP * 3, hit(t, .13, STEP * 2.6, bus.bass)); }
    const m = LEAD[i]; if (m && Math.floor(s / 16) % 2) { const g = hit(t, .1, .7, bus.lead); osc('sawtooth', hz(m), t, .72, g, -6); osc('sawtooth', hz(m), t, .72, g, 6); }
  }
  function tick() { if (!tape) while (next < ctx.currentTime + .22) { play(step++, next); next += STEP; } }

  function boom() { const t = ctx.currentTime + .01, g = hit(t, .8, 2.2, out); g.connect(room); osc('sine', 95, t, 2.2, g).frequency.exponentialRampToValueAtTime(27, t + 1.2); const h = hit(t, .22, 1.3, room); hiss(t, 1.4, 'lowpass', 2600, .5, h).frequency.exponentialRampToValueAtTime(140, t + 1.1); }
  function whoosh() { const t = ctx.currentTime, g = gain(0, out); g.connect(room); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .16); g.gain.linearRampToValueAtTime(0, t + .5); const b = hiss(t, .55, 'bandpass', 420, 1.6, g).frequency; b.exponentialRampToValueAtTime(2400, t + .17); b.exponentialRampToValueAtTime(260, t + .5); }
  function zap() { const t = ctx.currentTime; for (let i = 0; i < 4; i++) { const at = t + Math.random() * .16; hiss(at, .05, 'bandpass', 2500 + Math.random() * 4500, 5, hit(at, .25, .04, crackle)); } }

  // A plate clank and a note that climbs with the set.
  function rep(n) { const t = ctx.currentTime, g = hit(t, .2, .5, out), f = hz(62 + [0, 3, 5, 7, 10][n % 5] + 12 * (Math.floor(n / 5) % 2)); g.connect(room); osc('triangle', f, t, .5, g); for (const m of [1130, 1740, 2610]) osc('square', m, t, .16, hit(t, .018, .14, crackle)); }

  return {
    rep(n) { if (ctx && on) rep(n); },
    async set(v) {
      on = v; if (v && !ctx) build(); if (!ctx) return;
      if (v) { await ctx.resume(); if (next < ctx.currentTime) next = ctx.currentTime + .05; clearInterval(timer); timer = setInterval(tick, 60); tick(); tape?.play().catch(() => {}); }
      else { clearInterval(timer); tape?.pause(); guest?.pause(); }
      out.gain.setTargetAtTime(v ? .72 : 0, ctx.currentTime, v ? .5 : .12);
    },
    sleep(hidden) { if (ctx && on) hidden ? ctx.suspend() : ctx.resume(); },
    // Called every frame with the scroll position, speed, chapter (0 = opening) and the ring positions.
    update(p, speed, c, rings) {
      if (!ctx || !on) return;
      const t = ctx.currentTime, m = MIX[c];
      if (c !== chapter) { ['pad', 'arp', 'drums', 'hats', 'bass', 'lead'].forEach((k, i) => bus[k].gain.setTargetAtTime(m[i], t, .5)); if (chapter >= 0) boom(); chapter = c; }
      tone.frequency.setTargetAtTime(m[6] * (1 + speed * 1.4), t, .15);
      air.gain.setTargetAtTime(Math.min(.22, speed * .16), t, .1); air.band.frequency.setTargetAtTime(350 + speed * 900, t, .1);
      for (const r of rings) if ((lastP - r) * (p - r) < 0) whoosh();
      for (const r of [.667, DOOR]) if ((lastP - r) * (p - r) < 0) boom(); // the egg gives way; the door
      const near = Math.max(0, 1 - Math.abs(p - .655) / .03); if (near > 0 && t - lastZap > .5 - near * .36) { lastZap = t; zap(); }
      if (guest) {
        const s = mix.steps; let i = 0; while (i < s.length - 2 && p > s[i + 1][0]) i++;
        const x = Math.max(0, Math.min(1, (p - s[i][0]) / (s[i + 1][0] - s[i][0]))), open = s[i][1] + (s[i + 1][1] - s[i][1]) * x, k = s[i][2] + (s[i + 1][2] - s[i][2]) * x;
        guestGain.gain.setTargetAtTime(k, t, .18); score.gain.setTargetAtTime(Math.max(0, 1 - k * 2.4), t, .3);
        for (const f of walls) { f.frequency.setTargetAtTime(mix.cutoff * (17000 / mix.cutoff) ** open, t, .12); f.Q.setTargetAtTime(.6, t, .3); }
        if (k > 0) { quiet = 0; if (guest.paused) guest.play().catch(() => {}); }
        else if (!guest.paused) { quiet ||= t; if (t - quiet > 2) guest.pause(); }
      }
      lastP = p;
    },
    bars() { if (!ctx || !on) return null; meter.getByteFrequencyData(data); return [1, 4, 12, 40].map(i => data[i] / 255); },
  };
}
