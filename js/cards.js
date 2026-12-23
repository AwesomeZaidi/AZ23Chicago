// The picture on each project card, drawn on a 1024 x 640 canvas.
const font = (g, size, weight = 500) => { g.font = `${weight} ${size}px Geist, Arial`; };
const load = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
let img = {};
export async function loadCardImages() { const [app, word] = await Promise.all([load('img/splyt-app.png'), load('img/splyt-wordmark.png')]); img = { app, word }; }

export const art = {
  splyt(g, w, h) {
    const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#0a0a0b'); a.addColorStop(1, '#3a1009'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    if (img.word) g.drawImage(img.word, 60, 70, 330, 330 * img.word.height / img.word.width); else { g.fillStyle = '#fff'; font(g, 90); g.fillText('SPLYT', 60, 140); }
    g.fillStyle = '#fff'; font(g, 46); g.fillText('It counts', 60, 440); g.fillText('your reps.', 60, 494);
    g.fillStyle = 'rgba(255,255,255,.65)'; font(g, 28, 400); g.fillText('iPhone and Apple Watch', 60, 566);
    if (img.app) { g.save(); g.translate(745, 400); g.rotate(.1); const W = 330, H = W * img.app.height / img.app.width; g.beginPath(); g.roundRect(-W / 2 - 10, -330, W + 20, H + 20, 52); g.fillStyle = '#2b2b2e'; g.fill(); g.beginPath(); g.roundRect(-W / 2, -320, W, H, 44); g.clip(); g.drawImage(img.app, -W / 2, -320, W, H); g.restore(); }
  },
  ghost(g, w, h) {
    const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#080c1c'); a.addColorStop(1, '#26335f'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,178,255,.55)'; g.lineWidth = 30; g.beginPath(); g.arc(735, 330, 215, 0, 7); g.stroke();
    g.lineWidth = 24; g.beginPath(); g.moveTo(520, 330); g.lineTo(950, 330); g.moveTo(735, 330); g.lineTo(735, 545); g.stroke();
    g.fillStyle = '#f4f5ff'; g.beginPath(); g.arc(735, 290, 105, Math.PI, 0); g.lineTo(840, 440); for (let i = 0; i < 6; i++) g.quadraticCurveTo(840 - i * 35 - 17, i % 2 ? 395 : 475, 840 - (i + 1) * 35, 440); g.closePath(); g.fill();
    g.fillStyle = '#10162e'; for (const x of [700, 770]) { g.beginPath(); g.ellipse(x, 300, 13, 20, 0, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; font(g, 82); g.fillText('Ghost', 60, 130); g.fillText('Driver', 60, 216);
  },
  techmade(g, w, h) {
    g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414';
    g.beginPath(); [[868, 60], [770, 320], [850, 320], [800, 580], [960, 250], [872, 250], [940, 60]].forEach(p => g.lineTo(...p)); g.fill();
    font(g, 118); g.fillText('Techmade', 56, 168);
    font(g, 34, 400); g.globalAlpha = .65; ['Websites', 'Apps', 'Writing'].forEach((t, i) => g.fillText(t, 62, 470 + i * 50));
  },
  c360(g, w, h) {
    const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#04122c'); a.addColorStop(1, '#0c4aa8'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const X = 700, Y = 320; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3;
    for (const r of [120, 205, 290]) { g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 17; i++) { const t = i * 2.4, r = [120, 205, 290][i % 3], x = X + Math.cos(t) * r, y = Y + Math.sin(t) * r; g.beginPath(); g.moveTo(X, Y); g.lineTo(x, y); g.stroke(); g.fillStyle = i % 4 ? '#bcd7ff' : '#fff'; g.beginPath(); g.arc(x, y, 9 + i % 4 * 5, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, 46, 0, 7); g.fill(); font(g, 118); g.fillText('C360', 56, 168);
    g.globalAlpha = .7; font(g, 32, 400); g.fillText('Customer analytics', 62, 570);
  },
};
