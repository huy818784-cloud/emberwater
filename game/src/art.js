// Emberwater — all artwork is drawn with Canvas2D at runtime: a layered dusk
// lake (gradient sky, pine ridges, sun glitter, a cutaway underwater world)
// and ten procedural fish. No image assets, nothing fetched.

const W = 1280, H = 720, WATER_Y = 306;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry(20261214);
const STARS = Array.from({ length: 90 }, () => ({ x: rng() * W, y: rng() * 150, r: 0.6 + rng() * 1.5, p: rng() * 6.28 }));
const PINES_FAR = Array.from({ length: 46 }, (_, i) => ({ x: i * 29 + rng() * 14, h: 26 + rng() * 34 }));
const PINES_NEAR = Array.from({ length: 30 }, (_, i) => ({ x: 330 + i * 33 + rng() * 16, h: 40 + rng() * 52 }));
const KELP = Array.from({ length: 26 }, () => ({ x: 60 + rng() * 1180, h: 60 + rng() * 150, p: rng() * 6.28, w: 5 + rng() * 7 }));
const ROCKS = Array.from({ length: 16 }, () => ({ x: 40 + rng() * 1200, r: 14 + rng() * 42, s: rng() }));
const LILIES = Array.from({ length: 9 }, () => ({ x: 420 + rng() * 800, r: 10 + rng() * 14, flower: rng() > 0.55, p: rng() * 6.28 }));
const REEDS = Array.from({ length: 34 }, () => ({ x: 8 + rng() * 300, h: 46 + rng() * 70, lean: (rng() - 0.5) * 14, head: rng() > 0.5 }));
const BUBBLES = Array.from({ length: 40 }, () => ({ x: rng() * W, y: WATER_Y + rng() * 380, r: 1 + rng() * 2.6, s: 6 + rng() * 16 }));
const FLIES = Array.from({ length: 22 }, () => ({ x: rng() * W, y: 180 + rng() * 140, p: rng() * 6.28, s: 0.4 + rng() * 0.9 }));

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function pine(c, x, baseY, h, color) {
  c.fillStyle = color;
  c.fillRect(x - 1.5, baseY - h * 0.18, 3, h * 0.18);
  for (let i = 0; i < 3; i++) {
    const wdt = h * (0.52 - i * 0.13), y0 = baseY - h * (0.12 + i * 0.26), y1 = y0 - h * 0.42;
    c.beginPath(); c.moveTo(x - wdt / 2, y0); c.lineTo(x + wdt / 2, y0); c.lineTo(x, y1); c.closePath(); c.fill();
  }
}

function drawScene(c, t, dayFrac = 0.25) {
  // Sky: indigo zenith melting into ember orange at the horizon; the whole
  // palette deepens as the day runs out.
  const dusk = Math.min(1, dayFrac);
  const sky = c.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, dusk > 0.7 ? '#141233' : '#232257');
  sky.addColorStop(0.45, dusk > 0.7 ? '#3a2a5e' : '#5b3a7d');
  sky.addColorStop(0.78, '#c65d63');
  sky.addColorStop(1, '#f7a65c');
  c.fillStyle = sky; c.fillRect(0, 0, W, WATER_Y);

  for (const s of STARS) {
    c.globalAlpha = (0.25 + 0.75 * dusk) * (0.5 + 0.5 * Math.sin(t * 1.7 + s.p));
    c.fillStyle = '#fff6dd'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.29); c.fill();
  }
  c.globalAlpha = 1;

  // Moon rising opposite the sun.
  const moonX = 942, moonY = 74 - dusk * 18;
  const mg = c.createRadialGradient(moonX, moonY, 4, moonX, moonY, 60);
  mg.addColorStop(0, 'rgba(240,246,255,0.5)'); mg.addColorStop(1, 'rgba(240,246,255,0)');
  c.fillStyle = mg; c.fillRect(moonX - 60, moonY - 60, 120, 120);
  c.fillStyle = '#eef3fb'; c.beginPath(); c.arc(moonX, moonY, 21, 0, 6.29); c.fill();
  c.fillStyle = 'rgba(180,195,220,0.55)';
  c.beginPath(); c.arc(moonX - 7, moonY - 4, 4.5, 0, 6.29); c.arc(moonX + 6, moonY + 7, 3.4, 0, 6.29); c.arc(moonX + 9, moonY - 8, 2.6, 0, 6.29); c.fill();

  // Sun, sinking as the day passes.
  const sunX = 880, sunY = 238 + dusk * 52;
  const sg = c.createRadialGradient(sunX, sunY, 6, sunX, sunY, 190);
  sg.addColorStop(0, 'rgba(255,214,140,0.85)'); sg.addColorStop(0.35, 'rgba(255,160,90,0.35)'); sg.addColorStop(1, 'rgba(255,140,80,0)');
  c.fillStyle = sg; c.fillRect(sunX - 190, sunY - 190, 380, 380);
  c.fillStyle = '#ffd98f'; c.beginPath(); c.arc(sunX, sunY, 34, 0, 6.29); c.fill();
  c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(sunX, sunY, 27, 0, 6.29); c.fill();

  // Drifting cloud bands, lit from below.
  c.fillStyle = 'rgba(74,44,96,0.38)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (4 + i)) % (W + 340)) - 170, cy = 46 + i * 34;
    c.beginPath();
    c.ellipse(cx, cy, 92 + i * 11, 8 + i * 1.3, 0, 0, 6.29);
    c.ellipse(cx + 56, cy + 5, 62, 7, 0, 0, 6.29);
    c.fill();
  }
  c.fillStyle = 'rgba(255,170,110,0.35)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (4 + i)) % (W + 340)) - 170, cy = 56 + i * 34;
    c.beginPath(); c.ellipse(cx, cy, 84 + i * 11, 3.6, 0, 0, 6.29); c.fill();
  }

  // Birds heading home.
  c.strokeStyle = 'rgba(30,22,52,0.8)'; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((t * 26 + i * 90) % (W + 200)) - 100, by = 92 + i * 17 + Math.sin(t * 2 + i) * 4;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    c.beginPath();
    c.moveTo(bx - 9, by - flap); c.quadraticCurveTo(bx - 3, by + 2, bx, by);
    c.quadraticCurveTo(bx + 3, by + 2, bx + 9, by - flap); c.stroke();
  }

  // Far ridge + pine silhouettes (two parallax layers).
  c.fillStyle = '#4a3568';
  c.beginPath(); c.moveTo(0, WATER_Y);
  const ridge = [[0, 252], [150, 214], [300, 240], [470, 196], [640, 232], [800, 205], [960, 238], [1120, 212], [1280, 244]];
  for (const [x, y] of ridge) c.lineTo(x, y);
  c.lineTo(W, WATER_Y); c.closePath(); c.fill();
  for (const p of PINES_FAR) pine(c, p.x, WATER_Y - 4, p.h, '#3c2b58');

  c.fillStyle = '#2c2148';
  c.beginPath(); c.moveTo(300, WATER_Y);
  c.quadraticCurveTo(620, 252, 900, 282); c.quadraticCurveTo(1100, 296, W, 288);
  c.lineTo(W, WATER_Y); c.closePath(); c.fill();
  for (const p of PINES_NEAR) pine(c, p.x, WATER_Y - 2, p.h, '#241b3e');

  // ---- Underwater cutaway ----
  const sea = c.createLinearGradient(0, WATER_Y, 0, H);
  sea.addColorStop(0, '#2e7d8c'); sea.addColorStop(0.25, '#1d5a72');
  sea.addColorStop(0.65, '#123c57'); sea.addColorStop(1, '#0a2438');
  c.fillStyle = sea; c.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter column on the surface and god rays below it.
  for (let i = 0; i < 46; i++) {
    const gy = WATER_Y + 3 + i * 2.1;
    const spread = 26 + i * 3.4;
    const gx = sunX + Math.sin(t * 2.2 + i * 1.9) * spread * 0.55;
    c.globalAlpha = Math.max(0, 0.5 - i * 0.011);
    c.fillStyle = '#ffd98f';
    c.beginPath(); c.ellipse(gx, gy, 14 + (i % 5) * 7, 1.6, 0, 0, 6.29); c.fill();
  }
  c.globalAlpha = 1;
  c.save(); c.beginPath(); c.rect(0, WATER_Y, W, H - WATER_Y); c.clip();
  for (let i = 0; i < 5; i++) {
    const rx = sunX - 190 + i * 92 + Math.sin(t * 0.35 + i * 2) * 16;
    const grad = c.createLinearGradient(rx, WATER_Y, rx + 130, H);
    grad.addColorStop(0, 'rgba(255,205,130,0.13)'); grad.addColorStop(1, 'rgba(255,205,130,0)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(rx, WATER_Y); c.lineTo(rx + 44, WATER_Y); c.lineTo(rx + 190, H); c.lineTo(rx + 90, H);
    c.closePath(); c.fill();
  }
  // Caustic shimmer bands.
  c.strokeStyle = 'rgba(160,225,240,0.10)'; c.lineWidth = 7;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = WATER_Y + 46 + i * 52 + Math.sin(x * 0.014 + t * 1.3 + i * 2.1) * 7;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();

  // Sandy bed, rocks, kelp.
  c.fillStyle = '#17384a';
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) c.lineTo(x, H - 26 - Math.sin(x * 0.008 + 2) * 13);
  c.lineTo(W, H); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,220,160,0.10)';
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) c.lineTo(x, H - 22 - Math.sin(x * 0.008 + 2) * 13);
  c.lineTo(W, H); c.closePath(); c.fill();
  for (const r of ROCKS) {
    c.fillStyle = r.s > 0.5 ? '#1d4256' : '#16303f';
    c.beginPath(); c.ellipse(r.x, H - 18, r.r, r.r * 0.52, 0, Math.PI, 6.29); c.fill();
    c.fillStyle = 'rgba(150,210,225,0.13)';
    c.beginPath(); c.ellipse(r.x - r.r * 0.25, H - 18 - r.r * 0.3, r.r * 0.45, r.r * 0.16, -0.3, 0, 6.29); c.fill();
  }
  for (const k of KELP) {
    c.strokeStyle = 'rgba(36,116,92,0.62)'; c.lineWidth = k.w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(k.x, H - 20);
    const sway = Math.sin(t * 0.9 + k.p) * 16;
    c.quadraticCurveTo(k.x + sway * 0.4, H - 20 - k.h * 0.55, k.x + sway, H - 20 - k.h);
    c.stroke();
    c.strokeStyle = 'rgba(80,168,134,0.42)'; c.lineWidth = k.w * 0.45;
    c.beginPath(); c.moveTo(k.x + 7, H - 20);
    c.quadraticCurveTo(k.x + 7 - sway * 0.3, H - 20 - k.h * 0.4, k.x + 7 - sway * 0.7, H - 20 - k.h * 0.72);
    c.stroke();
  }
  for (const b of BUBBLES) {
    const y = WATER_Y + 14 + ((b.y - WATER_Y + H - t * b.s) % (H - WATER_Y - 40));
    c.strokeStyle = 'rgba(200,240,255,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.arc(b.x + Math.sin(t + b.y) * 3, y, b.r, 0, 6.29); c.stroke();
  }

  // Surface line with moving wavelets.
  c.strokeStyle = 'rgba(255,225,180,0.75)'; c.lineWidth = 2;
  c.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.03 + t * 2.4) * 1.8;
    x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.stroke();
  c.strokeStyle = 'rgba(140,220,235,0.28)'; c.lineWidth = 1.4;
  for (let row = 0; row < 3; row++) {
    c.beginPath();
    for (let x = 0; x <= W; x += 22) {
      const y = WATER_Y + 12 + row * 13 + Math.sin(x * 0.02 + t * (1.6 + row * 0.4) + row * 2) * 2.2;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }

  // Lily pads.
  for (const l of LILIES) {
    const bob = Math.sin(t * 1.4 + l.p) * 1.6;
    c.fillStyle = '#2f7d4f';
    c.beginPath(); c.ellipse(l.x, WATER_Y + 3 + bob, l.r, l.r * 0.34, 0, 0.35, 6.29 - 0.35); c.lineTo(l.x, WATER_Y + 3 + bob); c.fill();
    c.fillStyle = 'rgba(140,220,160,0.5)';
    c.beginPath(); c.ellipse(l.x - l.r * 0.3, WATER_Y + 1 + bob, l.r * 0.4, l.r * 0.13, -0.2, 0, 6.29); c.fill();
    if (l.flower) {
      c.fillStyle = '#f7a8c4';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28;
        c.beginPath(); c.ellipse(l.x + Math.cos(a) * 5, WATER_Y - 3 + bob + Math.sin(a) * 2.4, 5.5, 3.4, a, 0, 6.29); c.fill();
      }
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(l.x, WATER_Y - 3 + bob, 3, 0, 6.29); c.fill();
    }
  }

  // Fireflies over the reeds.
  for (const f of FLIES) {
    const fx = f.x + Math.sin(t * f.s + f.p) * 26, fy = f.y + Math.cos(t * f.s * 1.3 + f.p) * 12;
    const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.8 + f.p * 3));
    const g = c.createRadialGradient(fx, fy, 0, fx, fy, 9);
    g.addColorStop(0, `rgba(255,240,160,${0.75 * a})`); g.addColorStop(1, 'rgba(255,240,160,0)');
    c.fillStyle = g; c.fillRect(fx - 9, fy - 9, 18, 18);
  }
}

function drawDock(c, t) {
  // Reeds behind the dock.
  for (const r of REEDS) {
    const sway = Math.sin(t * 1.1 + r.x) * 3;
    c.strokeStyle = 'rgba(38,92,66,0.9)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(r.x, WATER_Y + 26);
    c.quadraticCurveTo(r.x + r.lean * 0.4, WATER_Y + 26 - r.h * 0.6, r.x + r.lean + sway, WATER_Y + 26 - r.h);
    c.stroke();
    if (r.head) {
      c.fillStyle = '#6b4a2b';
      c.beginPath(); c.ellipse(r.x + r.lean + sway, WATER_Y + 20 - r.h, 3.4, 10, r.lean * 0.02, 0, 6.29); c.fill();
    }
  }
  // Posts going into the water.
  for (const px of [46, 150, 262]) {
    c.fillStyle = '#4a3524'; c.fillRect(px, WATER_Y - 16, 13, 368);
    c.fillStyle = 'rgba(255,200,140,0.16)'; c.fillRect(px, WATER_Y - 16, 3.5, 60);
    c.strokeStyle = 'rgba(190,235,245,0.4)'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(px + 6, WATER_Y + 4 + Math.sin(t * 2 + px) * 1.4, 17, 3.6, 0, 0, 6.29); c.stroke();
  }
  // Plank deck with warm rim light.
  for (let i = 0; i < 9; i++) {
    const x = 6 + i * 36;
    c.fillStyle = i % 2 ? '#6e4f30' : '#7d5a36';
    c.fillRect(x, WATER_Y - 22, 33, 13);
    c.fillStyle = 'rgba(255,190,120,0.35)'; c.fillRect(x, WATER_Y - 22, 33, 2.4);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, WATER_Y - 11.5, 33, 2.5);
  }
  c.fillStyle = '#54391f'; c.fillRect(2, WATER_Y - 9, 326, 7);

  // Lantern on a post: the dock's warm heart.
  const lx = 66, ly = WATER_Y - 96;
  c.fillStyle = '#3d2b1a'; c.fillRect(lx - 3, ly, 6, 74);
  c.fillRect(lx - 3, ly - 4, 30, 5);
  const flick = 0.9 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.05;
  const glow = c.createRadialGradient(lx + 22, ly + 16, 2, lx + 22, ly + 16, 92 * flick);
  glow.addColorStop(0, 'rgba(255,196,96,0.5)'); glow.addColorStop(1, 'rgba(255,170,70,0)');
  c.fillStyle = glow; c.fillRect(lx - 80, ly - 80, 200, 200);
  c.strokeStyle = '#2c1e10'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(lx + 22, ly); c.lineTo(lx + 22, ly + 6); c.stroke();
  c.fillStyle = '#2c1e10'; rr(c, lx + 11, ly + 6, 22, 26, 4); c.fill();
  c.fillStyle = '#ffca6a'; rr(c, lx + 14.5, ly + 9.5, 15, 19, 3); c.fill();
  c.fillStyle = '#fff0bc'; c.beginPath(); c.ellipse(lx + 22, ly + 19, 4.2, 6.4 * flick, 0, 0, 6.29); c.fill();

  // Bucket and crate waiting for the day's catch.
  c.fillStyle = '#8a5a33'; c.fillRect(112, WATER_Y - 52, 42, 30);
  c.strokeStyle = 'rgba(40,24,10,0.55)'; c.lineWidth = 2;
  c.strokeRect(112, WATER_Y - 52, 42, 30);
  c.beginPath(); c.moveTo(112, WATER_Y - 42); c.lineTo(154, WATER_Y - 42); c.moveTo(112, WATER_Y - 32); c.lineTo(154, WATER_Y - 32); c.stroke();
  c.fillStyle = '#5d7d8c';
  c.beginPath(); c.moveTo(168, WATER_Y - 50); c.lineTo(196, WATER_Y - 50); c.lineTo(192, WATER_Y - 22); c.lineTo(172, WATER_Y - 22); c.closePath(); c.fill();
  c.fillStyle = '#9fc6d4'; c.beginPath(); c.ellipse(182, WATER_Y - 50, 14, 3.6, 0, 0, 6.29); c.fill();
  c.strokeStyle = '#3d5563'; c.lineWidth = 2.4;
  c.beginPath(); c.arc(182, WATER_Y - 50, 13, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
}

// One procedural fish. `size` is body length in px; dir = 1 faces right.
function drawFish(c, sp, x, y, size, dir, t, opts = {}) {
  const wag = Math.sin(t * (opts.wagSpeed || 6) + (opts.phase || 0)) * (opts.wagAmp ?? 0.16);
  const L = size, Hh = size * 0.42 / Math.sqrt(sp.len || 1); // long species run lean, panfish round
  c.save();
  c.translate(x, y);
  c.rotate((opts.tilt || 0) * dir);
  c.scale(dir, 1);
  if (opts.glow) { c.shadowColor = sp.accent; c.shadowBlur = 16; }

  // Tail fin (forked, wagging).
  c.fillStyle = sp.fin;
  c.save(); c.translate(-L * 0.42, 0); c.rotate(wag);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-L * 0.2, -Hh * 0.62, -L * 0.3, -Hh * 0.78);
  c.quadraticCurveTo(-L * 0.2, 0, -L * 0.3, Hh * 0.78);
  c.quadraticCurveTo(-L * 0.2, Hh * 0.62, 0, 0);
  c.fill(); c.restore();

  // Dorsal fin.
  c.beginPath();
  c.moveTo(-L * 0.18, -Hh * 0.42);
  c.quadraticCurveTo(L * 0.02, -Hh * 0.95, L * 0.2, -Hh * 0.4);
  c.quadraticCurveTo(0, -Hh * 0.3, -L * 0.18, -Hh * 0.42);
  c.fill();

  // Body.
  const grad = c.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.55, sp.body); grad.addColorStop(1, sp.belly);
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(-L * 0.46, 0);
  c.quadraticCurveTo(-L * 0.28, -Hh * 0.58, L * 0.08, -Hh * 0.52);
  c.quadraticCurveTo(L * 0.42, -Hh * 0.4, L * 0.5, -Hh * 0.05);
  c.quadraticCurveTo(L * 0.52, Hh * 0.16, L * 0.4, Hh * 0.34);
  c.quadraticCurveTo(L * 0.05, Hh * 0.58, -L * 0.28, Hh * 0.44);
  c.quadraticCurveTo(-L * 0.42, Hh * 0.3, -L * 0.46, 0);
  c.fill();
  c.shadowBlur = 0;

  // Pattern, clipped to the body.
  c.save(); c.clip();
  c.fillStyle = sp.accent;
  if (sp.pattern === 'bars') {
    c.globalAlpha = 0.5;
    for (let i = 0; i < 4; i++) c.fillRect(-L * 0.3 + i * L * 0.17, -Hh * 0.6, L * 0.07, Hh * 1.2);
  } else if (sp.pattern === 'stripe') {
    c.globalAlpha = 0.55; c.fillRect(-L * 0.5, -Hh * 0.1, L, Hh * 0.2);
  } else if (sp.pattern === 'spots') {
    c.globalAlpha = 0.75;
    const r = mulberry(sp.id.length * 977 + 13);
    for (let i = 0; i < 26; i++) {
      c.beginPath(); c.arc(-L * 0.42 + r() * L * 0.85, -Hh * 0.45 + r() * Hh * 0.85, 1.6 + r() * size * 0.02, 0, 6.29); c.fill();
    }
    if (sp.id === 'trout') { c.globalAlpha = 0.55; c.fillStyle = '#ef6f9c'; c.fillRect(-L * 0.5, -Hh * 0.12, L, Hh * 0.24); }
  } else if (sp.pattern === 'scales' || sp.pattern === 'plates') {
    c.globalAlpha = 0.5; c.strokeStyle = sp.accent; c.lineWidth = Math.max(1.4, size * 0.016);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
      c.beginPath(); c.arc(-L * 0.34 + i * L * 0.15 + (row % 2) * L * 0.07, -Hh * 0.3 + row * Hh * 0.3, L * 0.085, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    }
  } else if (sp.pattern === 'patches') {
    c.globalAlpha = 0.9;
    const r = mulberry(4242);
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(-L * 0.36 + r() * L * 0.78, -Hh * 0.34 + r() * Hh * 0.62, L * (0.05 + r() * 0.07), Hh * (0.12 + r() * 0.14), r() * 3, 0, 6.29);
      c.fill();
    }
  } else if (sp.pattern === 'glow') {
    c.globalAlpha = 0.8;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(-L * 0.38 + i * L * 0.13, Hh * 0.12, Math.max(1.8, size * 0.022), 0, 6.29); c.fill(); }
  }
  c.globalAlpha = 1;
  // Sunlit sheen along the back.
  c.fillStyle = 'rgba(255,235,200,0.28)';
  c.beginPath(); c.ellipse(-L * 0.02, -Hh * 0.36, L * 0.34, Hh * 0.15, -0.06, 0, 6.29); c.fill();
  c.restore();

  // Pectoral fin, gill curve, eye, mouth.
  c.fillStyle = sp.fin;
  c.save(); c.translate(L * 0.16, Hh * 0.2); c.rotate(0.6 + wag * 0.7);
  c.beginPath(); c.ellipse(0, Hh * 0.16, L * 0.05, Hh * 0.24, 0.35, 0, 6.29); c.fill(); c.restore();
  c.strokeStyle = 'rgba(10,25,35,0.4)'; c.lineWidth = Math.max(1.4, size * 0.018);
  c.beginPath(); c.arc(L * 0.22, 0, Hh * 0.42, -1.05, 1.05); c.stroke();
  if (sp.pattern === 'whiskers') {
    c.strokeStyle = sp.accent; c.lineWidth = Math.max(1.4, size * 0.02); c.lineCap = 'round';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(L * 0.46, Hh * 0.1 * s);
      c.quadraticCurveTo(L * 0.66, Hh * 0.3 * s, L * 0.6, Hh * 0.55 * s); c.stroke();
      c.beginPath(); c.moveTo(L * 0.44, Hh * 0.16 * s);
      c.quadraticCurveTo(L * 0.6, Hh * 0.42 * s, L * 0.48, Hh * 0.66 * s); c.stroke();
    }
  }
  const eyeR = Math.max(2.2, size * 0.045);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(L * 0.34, -Hh * 0.14, eyeR * 1.25, 0, 6.29); c.fill();
  c.fillStyle = '#14202b'; c.beginPath(); c.arc(L * 0.355, -Hh * 0.14, eyeR * 0.72, 0, 6.29); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(L * 0.37, -Hh * 0.2, eyeR * 0.26, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(10,25,35,0.55)'; c.lineWidth = Math.max(1.4, size * 0.02);
  c.beginPath(); c.arc(L * 0.47, Hh * 0.08, Hh * 0.13, 0.4, 2.2); c.stroke();
  c.restore();
}

// The angler on the dock. pose: {lean, rodAngle, armLift} driven by the game.
function drawAngler(c, t, pose) {
  const baseX = 238, deckY = WATER_Y - 22;
  const lean = pose.lean || 0;
  const hipX = baseX + lean * 10, hipY = deckY - 58;
  const shX = hipX + 6 + lean * 16, shY = hipY - 52;

  c.save();
  c.lineCap = 'round';
  // Legs + boots.
  c.strokeStyle = '#33415e'; c.lineWidth = 13;
  c.beginPath(); c.moveTo(hipX - 4, hipY); c.lineTo(baseX - 16, deckY - 4); c.stroke();
  c.beginPath(); c.moveTo(hipX + 6, hipY); c.lineTo(baseX + 24, deckY - 4); c.stroke();
  c.fillStyle = '#26303f';
  rr(c, baseX - 30, deckY - 9, 26, 9, 4); c.fill();
  rr(c, baseX + 12, deckY - 9, 28, 9, 4); c.fill();
  // Coat torso with a warm rim from the lantern side.
  c.strokeStyle = '#1f6f6b'; c.lineWidth = 27;
  c.beginPath(); c.moveTo(hipX, hipY + 6); c.lineTo(shX, shY); c.stroke();
  c.strokeStyle = 'rgba(255,190,110,0.5)'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(hipX - 12, hipY + 4); c.lineTo(shX - 12, shY + 2); c.stroke();
  // Scarf.
  c.strokeStyle = '#e4572e'; c.lineWidth = 9;
  c.beginPath(); c.moveTo(shX - 9, shY + 8);
  c.quadraticCurveTo(shX - 26, shY + 20 + Math.sin(t * 2.2) * 3, shX - 34, shY + 38 + Math.sin(t * 2.2 + 1) * 4);
  c.stroke();
  // Head + hat.
  const headX = shX + 5, headY = shY - 20;
  c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(headX, headY, 15, 0, 6.29); c.fill();
  c.fillStyle = '#7a4a21';
  c.beginPath(); c.ellipse(headX, headY - 8, 23, 6, -0.08, 0, 6.29); c.fill();
  c.beginPath(); c.ellipse(headX - 1, headY - 14, 14, 9, -0.08, Math.PI, 6.29); c.fill();
  c.fillStyle = '#e4572e'; c.fillRect(headX - 15, headY - 13, 28, 4.5);
  c.fillStyle = '#26303f'; c.beginPath(); c.arc(headX + 8, headY + 1, 2, 0, 6.29); c.fill();
  c.strokeStyle = 'rgba(120,70,40,0.8)'; c.lineWidth = 1.8;
  c.beginPath(); c.arc(headX + 8, headY + 6, 4.5, 0.3, 1.7); c.stroke();
  c.fillStyle = 'rgba(240,140,110,0.55)'; c.beginPath(); c.arc(headX + 11, headY + 6, 3.6, 0, 6.29); c.fill();

  // Arms reaching to the rod grip; the rod itself is drawn by the game so the
  // line can attach to its tip.
  const gripX = shX + 34 + (pose.armLift || 0) * 8, gripY = shY + 26 - (pose.armLift || 0) * 22;
  c.strokeStyle = '#1a5d59'; c.lineWidth = 11;
  c.beginPath(); c.moveTo(shX, shY + 8); c.quadraticCurveTo(shX + 20, shY + 30, gripX, gripY); c.stroke();
  c.strokeStyle = '#1f6f6b';
  c.beginPath(); c.moveTo(shX - 2, shY + 12); c.quadraticCurveTo(shX + 14, shY + 38, gripX - 14, gripY + 10); c.stroke();
  c.fillStyle = '#f2c49b';
  c.beginPath(); c.arc(gripX, gripY, 6, 0, 6.29); c.fill();
  c.beginPath(); c.arc(gripX - 14, gripY + 10, 5.6, 0, 6.29); c.fill();
  c.restore();
  return { gripX, gripY, headX, headY };
}

function panel(c, x, y, w, h, fill = 'rgba(13,26,44,0.92)') {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 22; c.shadowOffsetY = 6;
  c.fillStyle = fill; rr(c, x, y, w, h, 18); c.fill();
  c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255,205,140,0.45)'; c.lineWidth = 1.6; rr(c, x, y, w, h, 18); c.stroke();
  c.restore();
}

function text(c, str, x, y, { size = 16, color = '#f5ead2', weight = 600, align = 'left', font = 'Georgia, "Times New Roman", serif' } = {}) {
  c.fillStyle = color;
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
