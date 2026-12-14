// Emberwater — Last Light Angler. Loaded after data.js, audio.js and art.js
// as classic scripts (not modules) so the game also runs from a plain file://
// double-click with zero network requests.
// One dusk at Mirror Lake: charge a cast, work the lure at the right depth,
// strike when the bobber plunges, then play the fish against line tension —
// reel while it rests, give line while it runs, or hear the snap. Sell the
// catch to the harbour stall, log every species, upgrade your tackle, and
// see what the day was worth before the light goes.


const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const rand = mulberry(Number(params.get('seed')) || 987654321);
const canvas = document.getElementById('game');
const c = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const money$ = (v) => '$' + Math.round(v).toLocaleString('en-US');

// ---------------------------------------------------------------- state
const S = {
  mode: 'title', overlay: null, t: 0,
  money: START_MONEY, day: 1, dayT: 0,
  catchesToday: [], totalCatches: 0, earnedToday: 0, bestToday: null,
  log: {}, upgrades: { rod: 0, line: 0, lure: 0, bait: 0 },
  power: 0, powerDir: 1, angle: 0, charging: false,
  lure: { x: 330, y: 210, vx: 0, vy: 0, depth: 0.45, bob: 0 },
  ambient: [], visitor: null, biteT: 0, nibbleT: 0, biteWindow: 0, waitT: 0,
  fight: null, lastCatch: null, summaryBonus: 0,
  msg: '', msgT: 0, shake: 0, reelClickT: 0, strainT: 0,
  particles: [], ripples: [], floaters: [], buttons: [],
  mouse: { x: W / 2, y: H / 2, down: false }, keys: {},
  goalToast: false, muted: false, started: false,
};

function save() {
  try {
    localStorage.setItem('emberwater-save', JSON.stringify({
      money: S.money, day: S.day, log: S.log, upgrades: S.upgrades, totalCatches: S.totalCatches,
    }));
  } catch (e) { /* private mode: play on without saving */ }
}
function load() {
  if (SHOT || params.get('autotest')) return;
  try {
    const d = JSON.parse(localStorage.getItem('emberwater-save') || 'null');
    if (!d) return;
    S.money = d.money ?? START_MONEY; S.day = d.day ?? 1;
    S.log = d.log || {}; S.upgrades = { ...S.upgrades, ...d.upgrades };
    S.totalCatches = d.totalCatches || 0;
  } catch (e) { /* corrupted save: start fresh */ }
}

const rodRange = () => [1, 1.35, 1.7][S.upgrades.rod];
const reelSpeed = () => [95, 130, 175][S.upgrades.rod];
const tensionLimit = () => [100, 145, 200][S.upgrades.line];
const lureLuck = () => [1, 1.9, 3.4][S.upgrades.lure];
const baitSpeed = () => [1, 1.4, 2][S.upgrades.bait];

function say(msg, secs = 2.6) { S.msg = msg; S.msgT = secs; }
function floater(x, y, str, color = '#ffd166', size = 22) {
  S.floaters.push({ x, y, str, color, size, life: 1.6 });
}
function splash(x, y, n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    S.particles.push({
      x, y, vx: (rand() - 0.5) * 190 * power, vy: -(60 + rand() * 190) * power,
      r: 1.4 + rand() * 2.8, life: 0.55 + rand() * 0.5, col: '190,235,250',
    });
  }
  S.ripples.push({ x, y: WATER_Y + 3, r: 6, life: 1 });
  S.ripples.push({ x, y: WATER_Y + 3, r: 2, life: 1.25 });
}
function sparkle(x, y, n = 30) {
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.28, sp = 30 + rand() * 130;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, r: 1.6 + rand() * 2.6, life: 0.7 + rand() * 0.7, col: '255,214,120', grav: 60 });
  }
}

function rollSpecies(depth, distFrac) {
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = sp.weight;
    if (sp.rarity >= 3) w *= lureLuck();
    if (sp.rarity >= 4) w *= 0.45 + distFrac;              // legends live far out
    w *= 1.65 - Math.abs(sp.depth - depth) * 1.5;          // right depth, right fish
    total += w; return w;
  });
  let roll = rand() * total;
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) return SPECIES[i]; }
  return SPECIES[0];
}

function spawnAmbient() {
  S.ambient = [];
  for (let i = 0; i < 15; i++) {
    const sp = rollSpecies(rand(), rand());
    S.ambient.push({
      sp, x: 360 + rand() * 880, y: WATER_Y + 60 + sp.depth * 300 + (rand() - 0.5) * 50,
      dir: rand() > 0.5 ? 1 : -1, speed: 14 + rand() * 30,
      size: 44 * sp.len * (0.75 + rand() * 0.55), phase: rand() * 6.28,
    });
  }
}

// ---------------------------------------------------------------- actions
function startDay() {
  S.mode = 'idle'; S.started = true; S.dayT = 0;
  S.catchesToday = []; S.earnedToday = 0; S.bestToday = null; S.goalToast = false;
  S.visitor = null; S.fight = null;
  say(`Day ${S.day} — the light is yours until 21:00. Earn ${money$(DAY_GOAL)} for the stall.`, 3.6);
}

function beginCharge() {
  if (S.mode !== 'idle' || S.overlay) return;
  S.mode = 'charging'; S.power = 0; S.powerDir = 1; S.charging = true;
}
function releaseCast() {
  if (S.mode !== 'charging') return;
  S.charging = false; S.mode = 'casting';
  const grip = rodGrip();
  const p = 0.22 + (S.power / 100) * 0.78;
  S.lure.x = grip.x + 118; S.lure.y = grip.y - 96;
  S.lure.vx = (330 + p * 560) * rodRange() * 0.92;
  S.lure.vy = -(330 + p * 240) + S.angle * 130;
  sfx.cast();
}
function rodGrip() { return { x: 284, y: WATER_Y - 108 }; }
function rodTip(bend = 0) {
  const g = rodGrip();
  const lift = S.mode === 'fight' ? 26 : S.mode === 'charging' ? -14 - S.power * 0.25 : 0;
  return { x: g.x + 132 - bend * 34, y: g.y - 104 - lift + bend * 40 };
}

function lureLanded() {
  S.mode = 'waiting'; S.waitT = 0; S.nibbleT = 0;
  S.lure.y = WATER_Y + 26 + S.lure.depth * 300;
  splash(S.lure.x, WATER_Y + 2, 30, 1);
  sfx.splash();
  scheduleBite();
}
function scheduleBite() {
  const distFrac = clamp((S.lure.x - 340) / 860, 0, 1);
  const sp = rollSpecies(S.lure.depth, distFrac);
  S.visitor = {
    sp, x: clamp(S.lure.x + (rand() > 0.5 ? 330 : -330), 380, 1230),
    y: clamp(S.lure.y + (rand() - 0.5) * 90, WATER_Y + 55, H - 70),
    dir: 1, size: 58 * sp.len, phase: rand() * 6.28, state: 'approach',
  };
  S.visitor.dir = S.lure.x > S.visitor.x ? 1 : -1;
  S.biteT = (2.6 + rand() * 3.4) / baitSpeed();
}
function doBite() {
  S.mode = 'bite'; S.biteWindow = 0.95;
  if (S.visitor) { S.visitor.x = S.lure.x - S.visitor.dir * 34; S.visitor.y = S.lure.y + 8; }
  splash(S.lure.x, WATER_Y + 2, 16, 0.7);
  sfx.bite();
}
function hook() {
  if (S.mode !== 'bite' || !S.visitor) return;
  const sp = S.visitor.sp;
  const kg = lerp(sp.kg[0], sp.kg[1], Math.pow(rand(), 1.4));
  S.fight = {
    sp, kg, x: S.lure.x, y: S.lure.y, dir: 1, phase: rand() * 6.28,
    size: (52 + kg * 7) * sp.len, stamina: 1, state: 'run', stateT: 1.1 + rand(),
    tension: 34, overT: 0, slackT: 0, t: 0,
  };
  S.mode = 'fight'; S.visitor = null;
  splash(S.lure.x, WATER_Y + 2, 34, 1.25);
  sfx.hook();
  say(`Hooked a ${sp.name}! Reel while it rests — ease off when it runs!`, 3);
}
function fishEscaped(reason) {
  const name = S.fight ? S.fight.sp.name : 'fish';
  S.fight = null; S.visitor = null; S.mode = 'idle';
  if (reason === 'snap') { sfx.snap(); S.shake = 0.45; say(`SNAP! The line parted — the ${name} is gone.`, 3.2); }
  else { sfx.escape(); say(`The ${name} shook the hook and vanished into the dusk.`, 3.2); }
  splash(S.lure.x, WATER_Y + 2, 22, 0.9);
}
function landFish() {
  const f = S.fight, sp = f.sp;
  const value = Math.max(2, Math.round(sp.price * f.kg));
  const lenCm = Math.round(18 + f.kg * 9 + sp.len * 14);
  const entry = { sp, kg: f.kg, value, lenCm, n: S.catchesToday.length + 1 };
  S.catchesToday.push(entry); S.totalCatches++;
  S.money += value; S.earnedToday += value;
  if (!S.bestToday || value > S.bestToday.value) S.bestToday = entry;
  const rec = S.log[sp.id] || { n: 0, best: 0 };
  rec.n++; rec.best = Math.max(rec.best, f.kg); S.log[sp.id] = rec;
  entry.isRecord = f.kg >= rec.best;
  entry.discovered = rec.n === 1;
  S.lastCatch = entry; S.fight = null; S.mode = 'catch';
  sparkle(330, WATER_Y - 90, 42);
  splash(330, WATER_Y + 2, 36, 1.3);
  sfx.catchJingle(sp.rarity); sfx.coin();
  if (!S.goalToast && S.earnedToday >= DAY_GOAL) {
    S.goalToast = true;
    floater(W / 2, 150, `Day goal reached — ${money$(DAY_GOAL)}!`, '#8be9a8', 30);
  }
  save();
}
function endDay() {
  S.mode = 'summary'; S.fight = null; S.visitor = null;
  S.summaryBonus = S.earnedToday >= DAY_GOAL ? 30 : 0;
  if (S.summaryBonus) { S.money += S.summaryBonus; }
  sfx.dayEnd(); save();
}

// ---------------------------------------------------------------- update
function update(dt) {
  S.t += dt;
  if (S.msgT > 0) S.msgT -= dt;
  if (S.shake > 0) S.shake -= dt;
  for (const p of S.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.grav ?? 520) * dt;
  }
  S.particles = S.particles.filter((p) => p.life > 0 && p.y < H + 10);
  for (const r of S.ripples) { r.r += 46 * dt; r.life -= dt * 0.75; }
  S.ripples = S.ripples.filter((r) => r.life > 0);
  for (const f of S.floaters) { f.life -= dt; f.y -= 34 * dt; }
  S.floaters = S.floaters.filter((f) => f.life > 0);

  for (const f of S.ambient) {
    f.x += f.dir * f.speed * dt;
    f.y += Math.sin(S.t * 0.9 + f.phase) * 7 * dt;
    if (f.x > 1260) { f.x = 1260; f.dir = -1; }
    if (f.x < 350) { f.x = 350; f.dir = 1; }
  }

  if (SHOT) return; // screenshot states: scene animates, gameplay holds still
  const playing = ['idle', 'charging', 'casting', 'waiting', 'bite', 'fight', 'catch'].includes(S.mode);
  if (playing && !S.overlay && !SHOT) {
    S.dayT += dt;
    if (S.dayT >= DAY_SECONDS && S.mode !== 'fight' && S.mode !== 'catch') { endDay(); return; }
    if (S.dayT >= DAY_SECONDS + 25) { endDay(); return; }
  }

  if (S.mode === 'charging') {
    S.power += S.powerDir * dt * 105;
    if (S.power >= 100) { S.power = 100; S.powerDir = -1; }
    if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
    if (S.keys.ArrowLeft || S.keys.KeyA) S.angle = clamp(S.angle - dt * 1.4, -1, 1);
    if (S.keys.ArrowRight || S.keys.KeyD) S.angle = clamp(S.angle + dt * 1.4, -1, 1);
  }

  if (S.mode === 'casting') {
    const l = S.lure;
    l.vy += 780 * dt; l.x += l.vx * dt; l.y += l.vy * dt;
    if (l.x > 1246) l.x = 1246;
    if (l.y >= WATER_Y && l.vy > 0) { l.y = WATER_Y; lureLanded(); }
  }

  if (S.mode === 'waiting' || S.mode === 'bite') {
    // Work the lure: W/S or mouse height sets its depth.
    if (S.keys.KeyW || S.keys.ArrowUp) S.lure.depth = clamp(S.lure.depth - dt * 0.55, 0.04, 1);
    if (S.keys.KeyS || S.keys.ArrowDown) S.lure.depth = clamp(S.lure.depth + dt * 0.55, 0.04, 1);
    const targetY = WATER_Y + 26 + S.lure.depth * 300;
    S.lure.y = lerp(S.lure.y, targetY, Math.min(1, dt * 2.4));
    S.lure.bob = Math.sin(S.t * 2.6) * 3;
    if (S.visitor) {
      const v = S.visitor;
      const tx = S.lure.x - v.dir * 46, ty = S.lure.y + 10;
      v.x = lerp(v.x, tx, Math.min(1, dt * 0.85));
      v.y = lerp(v.y, ty + Math.sin(S.t * 3 + v.phase) * 5, Math.min(1, dt * 1.4));
      v.dir = S.lure.x >= v.x ? 1 : -1;
    }
    if (S.mode === 'waiting') {
      S.waitT += dt; S.biteT -= dt;
      S.nibbleT -= dt;
      if (S.biteT < 1.15 && S.nibbleT <= 0) {         // teasing nibbles
        S.nibbleT = 0.34; S.lure.bob = 9;
        S.ripples.push({ x: S.lure.x, y: WATER_Y + 3, r: 4, life: 0.8 });
        sfx.nibble();
      }
      if (S.biteT <= 0) doBite();
      if (S.waitT > 26) { say('Nothing biting here — reel in and cast again. (Space)', 3); }
    } else {
      S.biteWindow -= dt;
      S.lure.y += dt * 46;                              // bobber plunges
      if (S.biteWindow <= 0) {
        S.mode = 'waiting'; S.waitT = 0;
        say('Too slow — it spat the hook. Wait for the next bite…', 2.8);
        sfx.escape(); scheduleBite();
      }
    }
  }

  if (S.mode === 'fight' && S.fight) {
    const f = S.fight;
    f.t += dt; f.stateT -= dt;
    if (f.stateT <= 0) {
      f.state = f.state === 'run' ? 'rest' : 'run';
      f.stateT = f.state === 'run' ? (0.9 + rand() * 1.1) * (0.45 + f.stamina) : 1.0 + rand() * 1.3;
      if (f.state === 'run') splash(f.x, WATER_Y + 2, 12, 0.7);
    }
    const reeling = S.mouse.down || S.keys.Space || S.keys.KeyR;
    const strength = f.sp.fight * (0.55 + f.stamina * 0.65);
    if (reeling) {
      S.reelClickT -= dt;
      if (S.reelClickT <= 0) { S.reelClickT = 0.09; sfx.reel(); }
      if (f.state === 'rest') {
        f.x -= reelSpeed() * dt;
        f.tension += 13 * dt;
        f.stamina = clamp(f.stamina - dt * 0.055, 0.12, 1);
      } else {
        f.x -= reelSpeed() * 0.22 * dt;
        f.tension += (46 + 58 * strength) * dt * (100 / tensionLimit()) * 1.55;
        f.stamina = clamp(f.stamina - dt * 0.02, 0.12, 1);
      }
    } else {
      f.tension -= 52 * dt;
      if (f.state === 'run') f.x += (46 + 74 * strength) * dt;
    }
    f.tension = clamp(f.tension, 0, tensionLimit() * 1.12);
    if (f.tension > tensionLimit() * 0.82) {
      S.strainT -= dt;
      if (S.strainT <= 0) { S.strainT = 0.34; sfx.strain(); }
    }
    if (f.tension >= tensionLimit()) {
      f.overT += dt; S.shake = Math.max(S.shake, 0.08);
      if (f.overT > 0.38) { fishEscaped('snap'); return; }
    } else f.overT = Math.max(0, f.overT - dt * 2);
    if (f.tension < 4 && f.state === 'run') {
      f.slackT += dt;
      if (f.slackT > 2.6) { fishEscaped('slack'); return; }
    } else f.slackT = Math.max(0, f.slackT - dt);
    f.x = clamp(f.x, 300, 1252);
    f.y = clamp(lerp(f.y, WATER_Y + 70 + f.sp.depth * 240 + Math.sin(S.t * 2.6 + f.phase) * 26, dt * 1.6), WATER_Y + 42, H - 64);
    f.dir = f.state === 'run' ? 1 : -1;
    S.lure.x = f.x + f.dir * f.size * 0.48; S.lure.y = f.y + 4;
    if (rand() < dt * 2.2) splash(f.x, WATER_Y + 2, 5, 0.5);
    if (f.x <= 348) landFish();
  }
}

// ---------------------------------------------------------------- drawing
function button(x, y, w, h, label, action, { fill = '#1d4e5e', color = '#ffe9c4', size = 16, disabled = false } = {}) {
  const hover = !disabled && S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
  c.save();
  c.fillStyle = disabled ? 'rgba(70,84,104,0.75)' : hover ? '#2a6b7d' : fill;
  rr(c, x, y, w, h, 11); c.fill();
  c.strokeStyle = disabled ? 'rgba(160,175,195,0.4)' : 'rgba(255,205,140,0.65)';
  c.lineWidth = 1.5; rr(c, x, y, w, h, 11); c.stroke();
  text(c, label, x + w / 2, y + h / 2 + 1, { size, color: disabled ? '#9fb0c4' : color, align: 'center', weight: 700 });
  c.restore();
  if (!disabled) S.buttons.push({ x, y, w, h, action });
  return hover;
}

function clockStr() {
  const mins = 17 * 60 + (S.dayT / DAY_SECONDS) * 240;
  const hh = Math.floor(mins / 60), mm = Math.floor(mins % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function drawHUD() {
  // Top-left: day + clock + light remaining.
  panel(c, 16, 14, 252, 64);
  text(c, `EMBERWATER`, 32, 34, { size: 17, color: '#ffd98f', weight: 800 });
  text(c, `Day ${S.day} · ${clockStr()}`, 32, 58, { size: 15, color: '#cfe0f2' });
  const frac = clamp(1 - S.dayT / DAY_SECONDS, 0, 1);
  c.fillStyle = 'rgba(255,255,255,0.14)'; rr(c, 168, 50, 84, 9, 5); c.fill();
  const lg = c.createLinearGradient(168, 0, 252, 0);
  lg.addColorStop(0, '#ff9d5c'); lg.addColorStop(1, '#ffd98f');
  c.fillStyle = lg; if (frac > 0.02) { rr(c, 168, 50, 84 * frac, 9, 5); c.fill(); }
  text(c, 'light', 252, 38, { size: 11.5, color: '#93a9c4', align: 'right' });

  // Top-centre: the day's worth against the stall's goal.
  panel(c, 452, 14, 376, 64);
  text(c, `Today's catch: ${S.catchesToday.length} fish · ${money$(S.earnedToday)}`, W / 2, 34,
    { size: 17, color: '#ffe9c4', align: 'center', weight: 700 });
  c.fillStyle = 'rgba(255,255,255,0.14)'; rr(c, 492, 50, 296, 10, 5); c.fill();
  const gf = clamp(S.earnedToday / DAY_GOAL, 0, 1);
  c.fillStyle = gf >= 1 ? '#7fe0a0' : '#ffc857';
  if (gf > 0.015) { rr(c, 492, 50, 296 * gf, 10, 5); c.fill(); }
  text(c, `goal ${money$(DAY_GOAL)}`, 788, 38, { size: 11.5, color: '#93a9c4', align: 'right' });

  // Top-right: balance + menu buttons.
  panel(c, 1012, 14, 252, 64);
  text(c, money$(S.money), 1030, 36, { size: 23, color: '#ffd166', weight: 800 });
  text(c, 'balance', 1030, 60, { size: 11.5, color: '#93a9c4' });
  button(1122, 24, 62, 30, 'Shop', () => { S.overlay = 'ledger'; }, { size: 14 });
  button(1190, 24, 58, 30, 'Log', () => { S.overlay = 'ledger'; }, { size: 14 });
  text(c, S.muted ? 'M: sound off' : 'M: sound on', 1248, 64, { size: 11.5, color: '#93a9c4', align: 'right' });

  if (S.msgT > 0 && S.msg) {
    c.save(); c.globalAlpha = clamp(S.msgT, 0, 1);
    const wdt = Math.min(880, 40 + S.msg.length * 8.6);
    panel(c, W / 2 - wdt / 2, 92, wdt, 40, 'rgba(20,30,54,0.88)');
    text(c, S.msg, W / 2, 113, { size: 16.5, color: '#ffe9c4', align: 'center' });
    c.restore();
  }
}

function hintBar(str) {
  const wdt = Math.min(980, 44 + str.length * 8.2);
  panel(c, W / 2 - wdt / 2, H - 52, wdt, 38, 'rgba(10,22,40,0.82)');
  text(c, str, W / 2, H - 32, { size: 15.5, color: '#d9e7f5', align: 'center' });
}

function drawPowerAndAim() {
  if (S.mode === 'idle') {
    const pulse = 0.72 + Math.sin(S.t * 4) * 0.28;
    c.save(); c.globalAlpha = pulse;
    text(c, 'Hold SPACE or mouse to charge your cast', 640, H - 96,
      { size: 21, color: '#ffe9c4', align: 'center', weight: 700 });
    c.restore();
    hintBar('B shop & journal · L log · M sound · ←/→ aim while charging');
  }
  if (S.mode === 'charging') {
    // Predicted landing ring.
    let x = rodGrip().x + 118, y = rodGrip().y - 96;
    const p = 0.22 + (S.power / 100) * 0.78;
    let vx = (330 + p * 560) * rodRange() * 0.92, vy = -(330 + p * 240) + S.angle * 130;
    c.save(); c.fillStyle = 'rgba(255,233,196,0.85)';
    for (let i = 0; i < 90; i++) {
      vy += 780 / 60; x += vx / 60; y += vy / 60;
      if (y >= WATER_Y) break;
      if (i % 4 === 0) { c.beginPath(); c.arc(x, y, 2.6, 0, 6.29); c.fill(); }
    }
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(clamp(x, 360, 1246), WATER_Y + 4, 26 + Math.sin(S.t * 6) * 4, 7, 0, 0, 6.29); c.stroke();
    c.restore();
    panel(c, 440, H - 108, 400, 58);
    text(c, 'CAST POWER', 640, H - 92, { size: 13, color: '#93a9c4', align: 'center', weight: 700 });
    c.fillStyle = 'rgba(255,255,255,0.14)'; rr(c, 462, H - 78, 356, 16, 8); c.fill();
    const pg = c.createLinearGradient(462, 0, 818, 0);
    pg.addColorStop(0, '#7fe0a0'); pg.addColorStop(0.65, '#ffc857'); pg.addColorStop(1, '#ff6b5e');
    c.fillStyle = pg; rr(c, 462, H - 78, 356 * S.power / 100, 16, 8); c.fill();
    hintBar('Release to cast · ←/→ adjust the arc · farther casts reach rarer fish');
  }
}

function drawWaitingUI() {
  if (S.mode !== 'waiting' && S.mode !== 'bite') return;
  // Depth gauge on the right.
  const gx = 1218, gy = WATER_Y + 30, gh = 300;
  panel(c, gx - 34, gy - 34, 68, gh + 66);
  text(c, 'DEPTH', gx, gy - 18, { size: 11.5, color: '#93a9c4', align: 'center', weight: 700 });
  c.fillStyle = 'rgba(120,200,230,0.22)'; rr(c, gx - 9, gy, 18, gh, 9); c.fill();
  for (const sp of SPECIES) {
    c.fillStyle = RARITY_COLOR[sp.rarity];
    c.beginPath(); c.arc(gx, gy + sp.depth * gh, 3, 0, 6.29); c.fill();
  }
  const ly = gy + S.lure.depth * gh;
  c.fillStyle = '#ffd166';
  c.beginPath(); c.moveTo(gx - 20, ly); c.lineTo(gx - 9, ly - 7); c.lineTo(gx - 9, ly + 7); c.closePath(); c.fill();
  c.beginPath(); c.arc(gx, ly, 6.5, 0, 6.29); c.fill();
  text(c, `${(0.6 + S.lure.depth * 4.4).toFixed(1)}m`, gx, gy + gh + 18, { size: 13, color: '#ffe9c4', align: 'center', weight: 700 });
  if (S.mode === 'waiting') hintBar('W/S work the lure deeper or shallower · coloured dots = where each species feeds · Space reels in');
  if (S.mode === 'bite') {
    const s = 1 + Math.sin(S.t * 18) * 0.08;
    c.save(); c.translate(S.lure.x, WATER_Y - 64); c.scale(s, s);
    c.fillStyle = '#ffcf4d'; c.beginPath(); c.arc(0, 0, 27, 0, 6.29); c.fill();
    c.strokeStyle = '#a86a12'; c.lineWidth = 3; c.stroke();
    text(c, '!', 0, 2, { size: 36, color: '#7a4a08', align: 'center', weight: 900 });
    c.restore();
    text(c, 'STRIKE! Space / click — NOW!', W / 2, H - 96, { size: 26, color: '#ffd166', align: 'center', weight: 900 });
  }
}

function drawFightUI() {
  if (S.mode !== 'fight' || !S.fight) return;
  const f = S.fight, lim = tensionLimit();
  panel(c, 330, H - 138, 620, 122);
  const running = f.state === 'run';
  text(c, `${f.sp.name} · ${f.kg.toFixed(1)} kg`, 356, H - 116, { size: 18, color: '#ffe9c4', weight: 800 });
  text(c, running ? 'IT RUNS — ease off!' : 'It rests — REEL! (hold Space / mouse)',
    924, H - 116, { size: 17, color: running ? '#ff9d8a' : '#8be9a8', align: 'right', weight: 800 });
  // Tension bar with safe / strain / snap zones.
  text(c, 'LINE TENSION', 356, H - 90, { size: 11.5, color: '#93a9c4', weight: 700 });
  const bx = 356, bw = 568, by = H - 80;
  c.fillStyle = 'rgba(255,255,255,0.13)'; rr(c, bx, by, bw, 17, 8); c.fill();
  const frac = clamp(f.tension / (lim * 1.12), 0, 1);
  const tg = c.createLinearGradient(bx, 0, bx + bw, 0);
  tg.addColorStop(0, '#5ec8e6'); tg.addColorStop(0.55, '#7fe0a0'); tg.addColorStop(0.8, '#ffc857'); tg.addColorStop(1, '#ff5040');
  c.fillStyle = tg; if (frac > 0.01) { rr(c, bx, by, bw * frac, 17, 8); c.fill(); }
  const snapX = bx + bw * (lim / (lim * 1.12));
  c.fillStyle = '#ff5040'; c.fillRect(snapX - 1.5, by - 5, 3, 27);
  text(c, 'SNAP', snapX, by - 14, { size: 11, color: '#ff8a7a', align: 'center', weight: 800 });
  if (f.tension > lim * 0.82) {
    c.save(); c.globalAlpha = 0.55 + Math.sin(S.t * 16) * 0.45;
    text(c, 'LINE SCREAMING — LET GO!', W / 2, by + 9, { size: 15, color: '#fff', align: 'center', weight: 900 });
    c.restore();
  }
  // Distance + stamina.
  text(c, 'DISTANCE TO DOCK', 356, H - 42, { size: 11.5, color: '#93a9c4', weight: 700 });
  c.fillStyle = 'rgba(255,255,255,0.13)'; rr(c, bx, H - 32, 360, 11, 6); c.fill();
  const df = clamp((f.x - 330) / 900, 0, 1);
  c.fillStyle = '#5ec8e6'; rr(c, bx, H - 32, 360 * (1 - df), 11, 6); c.fill();
  text(c, `${Math.max(0, (f.x - 330) / 42).toFixed(1)} m`, bx + 372, H - 26, { size: 14, color: '#cfe0f2', weight: 700 });
  text(c, 'FISH STAMINA', 800, H - 42, { size: 11.5, color: '#93a9c4', weight: 700 });
  c.fillStyle = 'rgba(255,255,255,0.13)'; rr(c, 800, H - 32, 124, 11, 6); c.fill();
  c.fillStyle = '#c792ff'; if (f.stamina > 0.02) { rr(c, 800, H - 32, 124 * f.stamina, 11, 6); c.fill(); }
}

function stars(n, x, y, size = 17, align = 'left') {
  text(c, '★'.repeat(n) + '☆'.repeat(5 - n), x, y, { size, color: '#ffc857', align, weight: 700 });
}

function drawCatchCard() {
  if (S.mode !== 'catch' || !S.lastCatch) return;
  const e = S.lastCatch, sp = e.sp;
  c.fillStyle = 'rgba(6,12,26,0.45)'; c.fillRect(0, 0, W, H);
  const x = 372, y = 104, w = 536, h = 470;
  panel(c, x, y, w, h, 'rgba(15,30,52,0.97)');
  c.fillStyle = RARITY_COLOR[sp.rarity]; rr(c, x, y, w, 10, 5); c.fill();
  text(c, `CATCH #${e.n} TODAY — COUNTED`, W / 2, y + 38, { size: 15, color: '#93a9c4', align: 'center', weight: 800 });
  text(c, sp.name, W / 2, y + 74, { size: 38, color: '#ffe9c4', align: 'center', weight: 800 });
  stars(sp.rarity, W / 2 - 52, y + 106, 19);
  text(c, RARITY[sp.rarity], W / 2 + 58, y + 106, { size: 16, color: RARITY_COLOR[sp.rarity], weight: 700 });
  if (e.discovered) text(c, 'NEW SPECIES for your journal!', W / 2, y + 132, { size: 15, color: '#8be9a8', align: 'center', weight: 800 });
  else if (e.isRecord) text(c, 'Your heaviest of this species yet!', W / 2, y + 132, { size: 15, color: '#8be9a8', align: 'center', weight: 800 });
  // The fish itself, big and gleaming, over a ripple.
  c.strokeStyle = 'rgba(160,225,245,0.5)'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.ellipse(W / 2, y + 252, 120 + i * 34 + Math.sin(S.t * 3 + i) * 4, 13 + i * 5, 0, 0, 6.29); c.stroke();
  }
  drawFish(c, sp, W / 2, y + 212 + Math.sin(S.t * 2.2) * 5, 238 * Math.min(1.25, sp.len), 1, S.t,
    { wagSpeed: 3.2, wagAmp: 0.1, glow: sp.rarity >= 4 });
  const stats = [
    ['WEIGHT', `${e.kg.toFixed(2)} kg`], ['LENGTH', `${e.lenCm} cm`], ['SOLD FOR', money$(e.value)],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 52 + i * 152;
    c.fillStyle = 'rgba(255,255,255,0.07)'; rr(c, sx, y + 282, 140, 64, 12); c.fill();
    text(c, k, sx + 70, y + 302, { size: 11.5, color: '#93a9c4', align: 'center', weight: 700 });
    text(c, v, sx + 70, y + 328, { size: 22, color: i === 2 ? '#ffd166' : '#f5ead2', align: 'center', weight: 800 });
  });
  text(c, sp.blurb, W / 2, y + 372, { size: 14.5, color: '#b9cbe2', align: 'center' });
  text(c, `Balance ${money$(S.money)} · today ${S.catchesToday.length} fish worth ${money$(S.earnedToday)} of ${money$(DAY_GOAL)} goal`,
    W / 2, y + 400, { size: 14.5, color: '#ffe9c4', align: 'center', weight: 700 });
  button(W / 2 - 120, y + 418, 240, 42, 'Keep fishing  (Space)', () => { S.mode = 'idle'; }, { size: 17 });
}

function drawLedger() {
  if (S.overlay !== 'ledger') return;
  c.fillStyle = 'rgba(6,12,26,0.62)'; c.fillRect(0, 0, W, H);
  const x = 74, y = 52, w = 1132, h = 616;
  panel(c, x, y, w, h, 'rgba(13,27,48,0.98)');
  text(c, 'Harbour Ledger', x + 34, y + 40, { size: 30, color: '#ffe9c4', weight: 800 });
  text(c, 'Tackle shop — spend the day\u2019s earnings before tomorrow', x + 34, y + 70, { size: 14.5, color: '#93a9c4' });
  text(c, `Balance  ${money$(S.money)}`, x + w - 34, y + 40, { size: 24, color: '#ffd166', align: 'right', weight: 800 });
  button(x + w - 150, y + 58, 116, 34, 'Close (Esc)', () => { S.overlay = null; }, { size: 14.5 });

  // Shop, left column.
  SHOP.forEach((track, i) => {
    const ty = y + 104 + i * 122, tx = x + 34, tw = 540;
    const lvl = S.upgrades[track.id];
    const cur = track.tiers[lvl], next = track.tiers[lvl + 1];
    c.fillStyle = 'rgba(255,255,255,0.055)'; rr(c, tx, ty, tw, 108, 14); c.fill();
    c.strokeStyle = 'rgba(255,205,140,0.22)'; c.lineWidth = 1.2; rr(c, tx, ty, tw, 108, 14); c.stroke();
    text(c, track.name.toUpperCase(), tx + 20, ty + 24, { size: 13, color: '#93a9c4', weight: 800 });
    for (let d = 0; d < 3; d++) {
      c.fillStyle = d <= lvl ? '#ffc857' : 'rgba(255,255,255,0.18)';
      c.beginPath(); c.arc(tx + 96 + d * 20, ty + 24, 6, 0, 6.29); c.fill();
    }
    text(c, cur.name, tx + 20, ty + 52, { size: 20, color: '#f5ead2', weight: 800 });
    text(c, cur.desc, tx + 20, ty + 78, { size: 13.5, color: '#a9bed8' });
    if (next) {
      text(c, `Next: ${next.name} — ${next.desc}`, tx + 20, ty + 97, { size: 12.5, color: '#7fd0c9' });
      const afford = S.money >= next.cost;
      button(tx + tw - 148, ty + 30, 128, 46, `Buy ${money$(next.cost)}`, () => {
        if (S.money < next.cost) { sfx.denied(); return; }
        S.money -= next.cost; S.upgrades[track.id]++;
        sfx.buy(); say(`${next.name} is yours. The lake just got smaller.`, 2.6); save();
      }, { size: 16, disabled: !afford, fill: '#6b4a12' });
    } else {
      text(c, 'BEST IN THE HARBOUR', tx + tw - 84, ty + 53, { size: 13, color: '#ffc857', align: 'center', weight: 800 });
    }
  });

  // Journal, right column: every species, found or still a rumour.
  const jx = x + 612, jw = 486;
  text(c, 'Catch journal', jx, y + 112, { size: 19, color: '#ffe9c4', weight: 800 });
  const found = SPECIES.filter((sp) => S.log[sp.id]).length;
  text(c, `${found} of ${SPECIES.length} species · ${S.totalCatches} fish all-time`, jx + jw, y + 112,
    { size: 13.5, color: '#93a9c4', align: 'right' });
  SPECIES.forEach((sp, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const cx = jx + col * (jw / 2 + 6), cy = y + 130 + row * 72, cw = jw / 2 - 6;
    const rec = S.log[sp.id];
    c.fillStyle = rec ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
    rr(c, cx, cy, cw, 64, 11); c.fill();
    if (rec) {
      drawFish(c, sp, cx + 48, cy + 30, 64 * Math.min(1.2, sp.len), 1, S.t, { phase: i * 1.3, wagSpeed: 4 });
      text(c, sp.name, cx + 104, cy + 20, { size: 13.5, color: '#f5ead2', weight: 700 });
      text(c, `×${rec.n} · best ${rec.best.toFixed(1)} kg`, cx + 104, cy + 40, { size: 12, color: '#a9bed8' });
      text(c, '★'.repeat(sp.rarity), cx + cw - 10, cy + 54, { size: 11, color: RARITY_COLOR[sp.rarity], align: 'right' });
    } else {
      c.save(); c.globalAlpha = 0.32;
      drawFish(c, { ...sp, body: '#3a4a63', belly: '#3a4a63', fin: '#2c3a50', accent: '#3a4a63' },
        cx + 48, cy + 30, 64 * Math.min(1.2, sp.len), 1, S.t, { phase: i * 1.3, wagSpeed: 3 });
      c.restore();
      text(c, '???', cx + 104, cy + 20, { size: 14, color: '#7d92b2', weight: 700 });
      text(c, `${RARITY[sp.rarity]} · feeds at ${(0.6 + sp.depth * 4.4).toFixed(1)}m`, cx + 104, cy + 40, { size: 12, color: '#7d92b2' });
    }
  });

  // What today was worth.
  const wy = y + 502;
  c.fillStyle = 'rgba(255,201,87,0.10)'; rr(c, jx, wy, jw, 88, 14); c.fill();
  c.strokeStyle = 'rgba(255,201,87,0.4)'; c.lineWidth = 1.3; rr(c, jx, wy, jw, 88, 14); c.stroke();
  text(c, `TODAY WAS WORTH ${money$(S.earnedToday)}`, jx + 20, wy + 26, { size: 18, color: '#ffd166', weight: 800 });
  text(c, `${S.catchesToday.length} fish counted${S.bestToday ? ` · best: ${S.bestToday.sp.name} ${money$(S.bestToday.value)}` : ''}`,
    jx + 20, wy + 52, { size: 13.5, color: '#d9e7f5' });
  c.fillStyle = 'rgba(255,255,255,0.14)'; rr(c, jx + 20, wy + 66, jw - 40, 9, 5); c.fill();
  c.fillStyle = S.earnedToday >= DAY_GOAL ? '#7fe0a0' : '#ffc857';
  const gf = clamp(S.earnedToday / DAY_GOAL, 0, 1);
  if (gf > 0.015) { rr(c, jx + 20, wy + 66, (jw - 40) * gf, 9, 5); c.fill(); }
}

function drawSummary() {
  if (S.mode !== 'summary') return;
  c.fillStyle = 'rgba(5,9,22,0.55)'; c.fillRect(0, 0, W, H);
  const x = 352, y = 84, w = 576, h = 520;
  panel(c, x, y, w, h, 'rgba(14,26,48,0.98)');
  text(c, `Day ${S.day} — the light is gone`, W / 2, y + 46, { size: 29, color: '#ffe9c4', align: 'center', weight: 800 });
  text(c, 'WHAT THE DAY WAS WORTH', W / 2, y + 88, { size: 13, color: '#93a9c4', align: 'center', weight: 800 });
  text(c, money$(S.earnedToday), W / 2, y + 132, { size: 54, color: '#ffd166', align: 'center', weight: 900 });
  text(c, `${S.catchesToday.length} fish counted · goal ${money$(DAY_GOAL)} ${S.earnedToday >= DAY_GOAL ? 'reached!' : 'not reached'}`,
    W / 2, y + 170, { size: 15.5, color: '#d9e7f5', align: 'center' });
  if (S.summaryBonus) text(c, `Harbour bonus for reaching the goal: +${money$(S.summaryBonus)}`,
    W / 2, y + 196, { size: 15, color: '#8be9a8', align: 'center', weight: 700 });
  const list = [...S.catchesToday].sort((a, b) => b.value - a.value).slice(0, 6);
  if (!list.length) text(c, 'An empty creel. The lake keeps its secrets tonight.', W / 2, y + 248, { size: 15, color: '#a9bed8', align: 'center' });
  list.forEach((e, i) => {
    const ly = y + 228 + i * 36;
    drawFish(c, e.sp, x + 92, ly, 84 * Math.min(1.2, e.sp.len), 1, S.t, { phase: i * 2, wagSpeed: 4 });
    text(c, `${e.sp.name}`, x + 152, ly, { size: 16, color: '#f5ead2', weight: 700 });
    text(c, `${e.kg.toFixed(1)} kg`, x + 372, ly, { size: 14.5, color: '#a9bed8' });
    text(c, money$(e.value), x + w - 44, ly, { size: 16, color: '#ffd166', align: 'right', weight: 800 });
  });
  text(c, `Balance ${money$(S.money)} · journal ${SPECIES.filter((sp) => S.log[sp.id]).length}/${SPECIES.length} species`,
    W / 2, y + 482 - 36, { size: 15, color: '#ffe9c4', align: 'center', weight: 700 });
  button(W / 2 - 150, y + h - 62, 300, 44, `Begin day ${S.day + 1}  (Enter)`, () => { S.day++; startDay(); save(); }, { size: 17 });
}

function drawTitle() {
  if (S.mode !== 'title') return;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(8,10,32,0.42)'); g.addColorStop(0.55, 'rgba(8,10,32,0.08)'); g.addColorStop(1, 'rgba(6,12,26,0.55)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  text(c, 'EMBERWATER', W / 2, 118, { size: 84, color: '#ffe9c4', align: 'center', weight: 900 });
  text(c, '—  L A S T   L I G H T   A N G L E R  —', W / 2, 172, { size: 21, color: '#ffd98f', align: 'center', weight: 700 });
  text(c, 'One dusk on Mirror Lake. Ten species in the deep, a harbour stall to feed,', W / 2, 214,
    { size: 17.5, color: '#e8f0fa', align: 'center' });
  text(c, 'and a line that will snap if you bully it.', W / 2, 240, { size: 17.5, color: '#e8f0fa', align: 'center' });
  panel(c, 392, 436, 496, 150, 'rgba(12,24,44,0.88)');
  const rows = [
    ['Hold & release', 'charge and cast — farther reaches rarer fish'],
    ['W / S', 'work the lure to the depth where they feed'],
    ['Space at the !', 'strike, then reel while it rests, ease while it runs'],
  ];
  rows.forEach(([k, v], i) => {
    text(c, k, 428, 472 + i * 40, { size: 15.5, color: '#ffd166', weight: 800 });
    text(c, v, 572, 472 + i * 40, { size: 14.5, color: '#d9e7f5' });
  });
  button(W / 2 - 140, 606, 280, 52, S.day > 1 || S.totalCatches ? `Fish day ${S.day}  (Space)` : 'Cast off  (Space)',
    () => startDay(), { size: 19, fill: '#6b4a12' });
}

function drawLureAndLine(tip) {
  const inWater = ['waiting', 'bite', 'fight'].includes(S.mode);
  const flying = S.mode === 'casting';
  if (!inWater && !flying && S.mode !== 'charging') return;
  const lx = S.lure.x, ly = S.lure.y + (S.mode === 'waiting' ? S.lure.bob : 0);
  c.save();
  c.strokeStyle = S.mode === 'fight' && S.fight && S.fight.tension > tensionLimit() * 0.82
    ? 'rgba(255,120,100,0.95)' : 'rgba(240,248,255,0.88)';
  c.lineWidth = S.mode === 'fight' ? 2 : 1.5;
  c.beginPath(); c.moveTo(tip.x, tip.y);
  if (inWater && S.mode !== 'fight') {
    // Line to the bobber, then straight down to the jig.
    c.quadraticCurveTo((tip.x + lx) / 2, Math.min(tip.y, WATER_Y) + 26, lx, WATER_Y + 2 + S.lure.bob * 0.4);
    c.stroke();
    c.strokeStyle = 'rgba(220,242,255,0.55)';
    c.beginPath(); c.moveTo(lx, WATER_Y + 2); c.lineTo(lx, ly); c.stroke();
    // Bobber.
    c.fillStyle = '#f4f1e6'; c.beginPath(); c.arc(lx, WATER_Y + 1 + S.lure.bob * 0.4, 7.5, 0, 6.29); c.fill();
    c.fillStyle = '#e4572e'; c.beginPath(); c.arc(lx, WATER_Y - 1 + S.lure.bob * 0.4, 7.5, Math.PI, 6.29); c.fill();
    c.strokeStyle = 'rgba(190,235,250,0.65)'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(lx, WATER_Y + 5, 15 + Math.sin(S.t * 3.2) * 3, 3.6, 0, 0, 6.29); c.stroke();
  } else {
    const sag = S.mode === 'fight' ? 4 : 34;
    c.quadraticCurveTo((tip.x + lx) / 2, (tip.y + ly) / 2 + sag, lx, ly);
    c.stroke();
  }
  // The jig itself, glinting.
  if (S.mode !== 'fight') {
    const glint = 0.6 + Math.sin(S.t * 7) * 0.4;
    c.fillStyle = '#ffd166';
    c.save(); c.translate(lx, ly); c.rotate(Math.sin(S.t * 4) * 0.4);
    c.beginPath(); c.ellipse(0, 0, 5, 9, 0, 0, 6.29); c.fill();
    c.fillStyle = '#e4572e'; c.beginPath(); c.arc(0, -7, 3.4, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(240,248,255,0.9)'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(2, 11, 5, 0.4, 2.6); c.stroke();
    c.restore();
    c.fillStyle = `rgba(255,240,180,${0.35 * glint})`;
    c.beginPath(); c.arc(lx, ly, 15, 0, 6.29); c.fill();
  }
  c.restore();
}

function draw() {
  S.buttons = [];
  c.save();
  if (S.shake > 0) c.translate((rand() - 0.5) * S.shake * 22, (rand() - 0.5) * S.shake * 14);
  drawScene(c, S.t, clamp(S.dayT / DAY_SECONDS, 0, 1));

  for (const f of S.ambient) {
    c.save(); c.globalAlpha = 0.82;
    drawFish(c, f.sp, f.x, f.y, f.size, f.dir, S.t, { phase: f.phase, wagSpeed: 4.6 });
    c.restore();
  }
  if (S.visitor && (S.mode === 'waiting' || S.mode === 'bite')) {
    const v = S.visitor;
    drawFish(c, v.sp, v.x, v.y, v.size, v.dir, S.t, { phase: v.phase, wagSpeed: 6.5, glow: v.sp.rarity >= 4 });
  }
  if (S.mode === 'fight' && S.fight) {
    const f = S.fight;
    drawFish(c, f.sp, f.x, f.y, f.size, f.dir, S.t,
      { phase: f.phase, wagSpeed: f.state === 'run' ? 11 : 5.5, wagAmp: 0.24, tilt: f.state === 'run' ? -0.14 : 0.1, glow: f.sp.rarity >= 4 });
  }

  for (const r of S.ripples) {
    c.save(); c.globalAlpha = clamp(r.life, 0, 1) * 0.55;
    c.strokeStyle = '#cfeeff'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, 6.29); c.stroke();
    c.restore();
  }

  drawDock(c, S.t);
  const bend = S.mode === 'fight' && S.fight ? clamp(S.fight.tension / tensionLimit(), 0, 1.1) : S.mode === 'charging' ? -0.25 : 0.08;
  const pose = {
    lean: S.mode === 'fight' ? 0.7 : S.mode === 'charging' ? -0.5 : 0.12,
    armLift: S.mode === 'fight' ? 1 : S.mode === 'charging' ? -0.6 : 0.25,
  };
  const grip = drawAngler(c, S.t, pose);
  const tip = rodTip(bend);
  // Rod: a tapered curve from the grip, bending under load.
  c.save(); c.lineCap = 'round';
  c.strokeStyle = '#5a3d22'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(grip.gripX - 16, grip.gripY + 10);
  c.quadraticCurveTo(grip.gripX + 74, grip.gripY - 58, tip.x, tip.y); c.stroke();
  c.strokeStyle = '#8a6136'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(grip.gripX + 30, grip.gripY - 30);
  c.quadraticCurveTo(grip.gripX + 92, grip.gripY - 76, tip.x, tip.y); c.stroke();
  c.fillStyle = '#c9d6e2';
  for (const ft of [0.45, 0.68, 0.88]) {
    const gx = lerp(grip.gripX, tip.x, ft), gy = lerp(grip.gripY - 12, tip.y, ft) - Math.sin(ft * Math.PI) * 16;
    c.beginPath(); c.arc(gx, gy, 3.2, 0, 6.29); c.fill();
  }
  // Reel.
  c.fillStyle = '#33415e'; c.beginPath(); c.arc(grip.gripX + 4, grip.gripY + 13, 9, 0, 6.29); c.fill();
  c.strokeStyle = '#c9d6e2'; c.lineWidth = 2;
  c.beginPath(); c.arc(grip.gripX + 4, grip.gripY + 13, 9, 0, 6.29); c.stroke();
  c.beginPath(); c.moveTo(grip.gripX + 4, grip.gripY + 13);
  const ra = S.mode === 'fight' && (S.mouse.down || S.keys.Space) ? S.t * 14 : 0.8;
  c.lineTo(grip.gripX + 4 + Math.cos(ra) * 13, grip.gripY + 13 + Math.sin(ra) * 13); c.stroke();
  c.restore();

  drawLureAndLine(tip);

  for (const p of S.particles) {
    c.save(); c.globalAlpha = clamp(p.life * 1.6, 0, 1);
    c.fillStyle = `rgba(${p.col},1)`;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.29); c.fill();
    c.restore();
  }
  c.restore();

  if (S.mode !== 'title') drawHUD();
  if (!S.overlay) { drawPowerAndAim(); drawWaitingUI(); drawFightUI(); }
  drawCatchCard();
  drawSummary();
  drawLedger();
  drawTitle();

  for (const f of S.floaters) {
    c.save(); c.globalAlpha = clamp(f.life, 0, 1);
    text(c, f.str, f.x, f.y, { size: f.size, color: f.color, align: 'center', weight: 900 });
    c.restore();
  }
}

// ---------------------------------------------------------------- input
function pressAction() {
  if (S.overlay) return;
  if (S.mode === 'title') startDay();
  else if (S.mode === 'idle') beginCharge();
  else if (S.mode === 'bite') hook();
  else if (S.mode === 'catch') S.mode = 'idle';
  else if (S.mode === 'summary') { S.day++; startDay(); save(); }
  else if (S.mode === 'waiting') { S.mode = 'idle'; S.visitor = null; say('Reeled in. Cast again when ready.', 1.8); }
}
function releaseAction() {
  if (S.mode === 'charging') releaseCast();
}

function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointermove', (ev) => { const p = canvasPos(ev); S.mouse.x = p.x; S.mouse.y = p.y; });
canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  const p = canvasPos(ev); S.mouse.x = p.x; S.mouse.y = p.y; S.mouse.down = true;
  for (let i = S.buttons.length - 1; i >= 0; i--) {
    const b = S.buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
  pressAction();
});
window.addEventListener('pointerup', () => { S.mouse.down = false; releaseAction(); });
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
  if (ev.repeat) return;
  S.keys[ev.code] = true;
  if (ev.code === 'KeyM') { S.muted = !S.muted; setMuted(S.muted); say(S.muted ? 'Sound off.' : 'Sound on.', 1.4); }
  else if (ev.code === 'KeyB' || ev.code === 'KeyL') S.overlay = S.overlay ? null : 'ledger';
  else if (ev.code === 'Escape') S.overlay = null;
  else if (ev.code === 'Enter' && S.mode === 'summary' && !S.overlay) { S.day++; startDay(); save(); }
  else if (ev.code === 'Space') pressAction();
});
window.addEventListener('keyup', (ev) => {
  S.keys[ev.code] = false;
  if (ev.code === 'Space') releaseAction();
});

// ---------------------------------------------------------------- shot/demo states
function prefillDemo() {
  S.money = 186; S.day = 2; S.dayT = 62; S.started = true;
  S.upgrades = { rod: 1, line: 1, lure: 1, bait: 0 };
  const mk = (id, kg, n) => {
    const sp = SPECIES.find((s) => s.id === id);
    return { sp, kg, value: Math.round(sp.price * kg), lenCm: Math.round(18 + kg * 9 + sp.len * 14), n };
  };
  S.catchesToday = [mk('bluegill', 0.5, 1), mk('perch', 0.8, 2), mk('trout', 1.2, 3),
    mk('bass', 1.6, 4), mk('carp', 2.8, 5), mk('trout', 1.5, 6)];
  S.earnedToday = S.catchesToday.reduce((a, e) => a + e.value, 0);
  S.bestToday = S.catchesToday[4];
  S.totalCatches = 23;
  S.log = {
    bluegill: { n: 6, best: 0.8 }, perch: { n: 5, best: 1.3 }, trout: { n: 5, best: 2.4 },
    bass: { n: 3, best: 3.1 }, carp: { n: 2, best: 4.6 }, catfish: { n: 1, best: 5.2 }, koi: { n: 1, best: 1.8 },
  };
  S.t = 8.4;
}
function setupShot() {
  prefillDemo();
  // Spread the ambient shoal so screenshots read clearly.
  S.ambient.forEach((f, i) => {
    f.x = 400 + (i * 173) % 820;
    f.y = WATER_Y + 66 + f.sp.depth * 285;
    f.dir = i % 3 === 0 ? -1 : 1;
  });
  if (SHOT === 'cast') {
    S.mode = 'waiting';
    S.lure.x = 872; S.lure.depth = 0.48; S.lure.y = WATER_Y + 26 + 0.48 * 300;
    const sp = SPECIES.find((s) => s.id === 'trout');
    S.visitor = { sp, x: 958, y: S.lure.y + 12, dir: -1, size: 62, phase: 1.2, state: 'approach' };
    say('A Rainbow Trout is circling your jig…', 99);
  } else if (SHOT === 'fight') {
    S.mode = 'fight';
    const sp = SPECIES.find((s) => s.id === 'pike');
    S.fight = {
      sp, kg: 5.4, x: 782, y: WATER_Y + 150, dir: 1, phase: 0.7, size: 132,
      stamina: 0.55, state: 'run', stateT: 99, tension: 116, overT: 0, slackT: 0, t: 6,
    };
    S.lure.x = 782 + 132 * 0.48; S.lure.y = S.fight.y + 4;
    splash(782, WATER_Y + 2, 40, 1.35);
    S.mouse.down = false;
  } else if (SHOT === 'catch') {
    const sp = SPECIES.find((s) => s.id === 'koi');
    const e = { sp, kg: 2.14, value: Math.round(sp.price * 2.14), lenCm: 52, n: 7, discovered: false, isRecord: true };
    S.catchesToday.push(e); S.earnedToday += e.value; S.money += e.value; S.bestToday = e;
    S.log.koi = { n: 2, best: 2.14 };
    S.lastCatch = e; S.mode = 'catch';
    sparkle(W / 2, 300, 36);
  } else if (SHOT === 'shop') {
    S.mode = 'idle'; S.overlay = 'ledger';
  } else if (SHOT === 'summary') {
    S.earnedToday += 41; S.summaryBonus = 30; S.mode = 'summary';
  } else if (SHOT === 'title') {
    S.mode = 'title';
  }
}

function autotest() {
  setMuted(true); S.muted = true;
  const log = [];
  const step = (n) => { for (let i = 0; i < n; i++) update(1 / 30); };
  startDay();
  const money0 = S.money;
  beginCharge(); step(20);                       // ~0.67s of charge
  log.push('power=' + Math.round(S.power));
  releaseCast(); step(90);
  log.push('afterCast=' + S.mode);
  if (S.mode === 'waiting') { S.biteT = 0.01; step(3); }
  log.push('bite=' + S.mode);
  hook(); log.push('fight=' + S.mode + (S.fight ? ':' + S.fight.sp.id : ''));
  for (let i = 0; i < 30 * 90 && S.mode === 'fight'; i++) {
    S.mouse.down = S.fight.tension < tensionLimit() * 0.62;
    update(1 / 30);
  }
  S.mouse.down = false;
  log.push('end=' + S.mode);
  log.push('catches=' + S.catchesToday.length);
  log.push('money ' + money0 + '->' + S.money);
  S.overlay = 'ledger'; draw(); S.overlay = null; draw();
  const pass = S.catchesToday.length === 1 && S.money > money0;
  document.body.dataset.result = (pass ? 'PASS ' : 'FAIL ') + log.join(' ');
  document.title = document.body.dataset.result;
}

// ---------------------------------------------------------------- boot
load();
spawnAmbient();
if (SHOT) setupShot();
if (params.get('autotest')) autotest();
window.EMBER = { S, startDay, beginCharge, releaseCast, hook, update, draw };

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
