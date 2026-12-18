// Ring Timer — moteur du chrono, écrans et navigation.
'use strict';

const app = document.getElementById('app');
const U = (id) => UNIVERSES.find((u) => u.id === id);

const store = {
  get(k, d) { try { const v = localStorage.getItem('rt.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rt.' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
};

const pad = (n) => String(n).padStart(2, '0');
function fmt(s) {
  s = Math.max(0, Math.floor(s + 1e-6));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? h + ':' + pad(m) + ':' + pad(r) : m + ':' + pad(r);
}
const fmtDown = (s) => fmt(Math.ceil(Math.max(0, s) - 1e-6));
const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const ICON = {
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  play: '<svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  prev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 5v14L8 12zM6 5h2v14H6z"/></svg>',
  next: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5v14l10-7zM16 5h2v14h-2z"/></svg>',
  sound: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mute: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 5M22 9l-5 5"/></svg>',
  stop: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>',
  clock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4"/></svg>',
  lap: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
};

const DECO = { boxe: '★ FIGHT NIGHT ★', thai: 'มวยไทย', mma: 'CAGE', kick: 'ARENA', grap: '道場', fit: 'リング・タイマー', hyrox: '8 × 1 KM + 8 ATELIERS', free: 'SANS DISCIPLINE' };

/* ---------- Réglages ---------- */
function defaultCfg(u) {
  const f = u.formats[0] || {};
  return {
    format: f.id || '', rounds: f.rounds || 1, work: f.work || 60, rest: f.rest || 0, prep: 10,
    sound: u.sound, warn: u.kind === 'rounds' ? 10 : 0, voice: true, vib: true,
    waikru: false, positions: true, posEvery: 60, combos: true, level: 'inter', comboEvery: 8,
    golden: false, belt: 'noire', wallBalls: 100
  };
}
function getCfg(id) { const u = U(id); return Object.assign(defaultCfg(u), store.get('cfg.' + id, {})); }
function saveCfg(id, c) { store.set('cfg.' + id, c); }

function applyFormat(u, c, fid) {
  const f = u.formats.find((x) => x.id === fid); if (!f) return;
  c.format = f.id; c.rounds = f.rounds; c.work = f.work; c.rest = f.rest;
  if (u.id === 'grap' && f.id === 'jjb') { const b = u.belts.find((x) => x.id === c.belt) || u.belts[4]; c.work = b.min * 60; }
}

// [clé, libellé, pas, min, max, nombre?]
function fields(u, c) {
  const m = c.format;
  const P = ['prep', 'Préparation', 5, 0, 120];
  if (u.kind === 'rounds') {
    const g = u.id === 'grap';
    return [
      ['rounds', g ? (m === 'lutte' ? 'Périodes' : 'Combats (rotation)') : 'Rounds', 1, 1, 30, true],
      ['work', g ? (m === 'lutte' ? 'Durée d’une période' : 'Durée du combat') : 'Durée du round', 15, 15, 900],
      ['rest', 'Repos', 15, 0, 600], P
    ];
  }
  if (u.id === 'fit') {
    if (m === 'tabata') return [['rounds', 'Rounds', 1, 1, 40, true], ['work', 'Effort', 5, 5, 300], ['rest', 'Repos', 5, 0, 300], P];
    if (m === 'emom') return [['rounds', 'Nombre d’intervalles', 1, 1, 60, true], ['work', 'Chaque intervalle', 15, 15, 300], P];
    if (m === 'amrap') return [['work', 'Durée', 60, 60, 5940], P];
    return [['work', 'Limite de temps', 60, 60, 5940], P];
  }
  if (u.id === 'free') {
    if (m === 'int') return [['rounds', 'Rounds', 1, 1, 50, true], ['work', 'Effort', 5, 5, 900], ['rest', 'Repos', 5, 0, 600], P];
    if (m === 'down') return [['work', 'Durée', 15, 15, 5940], P];
    return [['work', 'Limite', 60, 60, 5940], P];
  }
  return [P];
}

/* ---------- Séance : liste des segments ---------- */
function buildSegments(u, c) {
  const S = []; const m = c.format;
  if (u.id === 'thai' && c.waikru) S.push({ type: 'prep', dur: 180, label: 'WAI KRU' });
  if (c.prep > 0) S.push({ type: 'prep', dur: c.prep, label: 'PRÊT ?' });
  if (u.kind === 'race') {
    HYROX_SEGMENTS(c.wallBalls).forEach((s, i) => S.push({ type: 'race', name: s.name, code: s.code, index: i }));
    return S;
  }
  if ((u.id === 'fit' && m === 'amrap') || (u.id === 'free' && m === 'down')) { S.push({ type: 'work', dur: c.work, round: 1, of: 1 }); return S; }
  if ((u.id === 'fit' && m === 'fortime') || (u.id === 'free' && m === 'up')) { S.push({ type: 'up', dur: c.work, round: 1, of: 1 }); return S; }
  const n = c.rounds; const rest = u.id === 'fit' && m === 'emom' ? 0 : c.rest;
  for (let r = 1; r <= n; r++) {
    S.push({ type: 'work', dur: c.work, round: r, of: n });
    if (r < n && rest > 0) S.push({ type: 'rest', dur: rest, round: r, of: n });
  }
  return S;
}
const totalOf = (segs) => segs.reduce((a, s) => a + (s.dur || 0), 0);

/* ---------- Moteur ---------- */
let run = null;
let ticker = null;
let wakeLock = null;

async function lockOn() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { /* refusé */ }
}
function lockOff() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run && run.running) lockOn(); });

const now = () => performance.now();
const cur = () => run && run.segs[run.idx];
function segEl() { return run.base + (run.running ? (now() - run.t0) / 1000 : 0); }
function doneTime() { let t = 0; for (let i = 0; i < run.idx; i++) t += run.segTimes[i] || 0; return t; }
function totalEl() { return doneTime() + segEl(); }

function startRun(id) {
  Sound.unlock();
  const u = U(id); const c = getCfg(id);
  run = { u, c, segs: buildSegments(u, c), idx: 0, base: 0, t0: now(), running: true, segTimes: [], fired: {}, laps: 0, combo: null, nextCombo: null, comboSlot: -1, pos: -1, splits: [], at: Date.now() };
  location.hash = '#run-' + id;
  onSegStart(cur(), false);
  lockOn();
}

function sayIf(t) { if (run.c.voice) Sound.say(t); }
function vib(p) { if (run.c.vib) Sound.vibrate(p); }

function onSegStart(seg, quiet) {
  run.fired = {}; run.pos = -1; run.comboSlot = -1; run.combo = null;
  if (quiet || !seg) return;
  const { c, u } = run;
  if (seg.type === 'work' || seg.type === 'up') {
    Sound.start(c.sound); vib(400);
    if (seg.of > 1 && !(u.id === 'fit' && c.format === 'emom')) sayIf(u.id !== 'grap' && seg.round === seg.of ? 'Dernier round' : (u.id === 'grap' ? (c.format === 'lutte' ? 'Période ' : 'Combat ') : 'Round ') + seg.round);
    else if (seg.round === 1 && seg.of === 1) sayIf('C’est parti');
  } else if (seg.type === 'rest') {
    Sound.end(c.sound); vib([200, 100, 200]);
    sayIf(u.id === 'grap' && c.format !== 'lutte' ? 'Changez de partenaire' : 'Repos');
  } else if (seg.type === 'prep') {
    if (seg.label === 'WAI KRU') sayIf('Wai kru'); else sayIf('Préparez-vous');
  } else if (seg.type === 'race') {
    Sound.start('beep'); vib(300); sayIf(seg.name.replace(' · ', ', '));
  } else if (seg.type === 'golden') {
    Sound.start(c.sound); sayIf('Golden score');
  }
}

function advance(over, natural) {
  const seg = cur();
  const el = segEl();
  run.segTimes[run.idx] = natural && seg.dur ? seg.dur : el;
  if (seg.type === 'race') run.splits.push(el);
  // Judo : golden score après la fin du temps réglementaire.
  if (natural && seg.type === 'work' && run.u.id === 'grap' && run.c.format === 'judo' && run.c.golden) {
    run.segs.splice(run.idx + 1, 0, { type: 'golden', round: seg.round, of: seg.of });
  }
  run.idx++;
  run.base = Math.max(0, over || 0); run.t0 = now();
  if (run.idx >= run.segs.length) { finish(); return; }
  onSegStart(cur(), over > 2);
  renderTimer();
}

function prevSeg() {
  const el = segEl();
  if (el > 3 || run.idx === 0) { run.base = 0; run.t0 = now(); run.fired = {}; }
  else {
    run.idx--; run.segTimes[run.idx] = 0; if (cur().type === 'race') run.splits.pop();
    run.base = 0; run.t0 = now(); onSegStart(cur(), true);
  }
  Sound.click(); renderTimer();
}

function toggleRun() {
  Sound.unlock();
  if (run.running) { run.base = segEl(); run.running = false; lockOff(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  else { run.t0 = now(); run.running = true; lockOn(); }
  renderTimer();
}

function finish() {
  const { u, c } = run;
  run.running = false; run.finished = true; lockOff();
  Sound.end(c.sound); vib([300, 150, 300, 150, 600]); sayIf('Terminé, bravo !');
  const secs = run.segTimes.reduce((a, b, i) => a + (run.segs[i] && run.segs[i].type === 'prep' ? 0 : (b || 0)), 0);
  const fmtObj = u.formats.find((f) => f.id === c.format);
  const entry = { id: u.id, name: u.name, label: fmtObj ? fmtObj.label : '', at: Date.now(), secs, laps: run.laps, splits: run.splits.slice() };
  if (u.id === 'hyrox') {
    const best = store.get('hyrox.best', null);
    const raceSecs = run.splits.reduce((a, b) => a + b, 0);
    entry.secs = raceSecs; entry.best = best;
    if (run.splits.length === 16 && (!best || raceSecs < best.total)) { store.set('hyrox.best', { total: raceSecs, splits: run.splits.slice(), at: Date.now() }); entry.record = true; }
  }
  const h = store.get('history', []); h.unshift(entry); store.set('history', h.slice(0, 60));
  run.result = entry;
  location.hash = '#done-' + u.id;
}

function events(seg, el) {
  const { c, u } = run;
  const rem = (seg.dur || 0) - el;
  const next = run.segs[run.idx + 1];
  if (seg.type === 'work' && c.warn > 0 && seg.dur > c.warn + 5 && rem <= c.warn && !run.fired.warn) {
    run.fired.warn = 1; Sound.warn(); vib(120);
    sayIf(c.warn >= 30 ? 'Trente secondes' : 'Dix secondes');
  }
  const cdBefore = seg.type === 'prep' || seg.type === 'rest' || (seg.type === 'work' && next && next.type === 'work');
  if (cdBefore && rem <= 3 && rem > 0) {
    const s = Math.ceil(rem);
    if (run.fired.cd !== s) { run.fired.cd = s; Sound.countBeep(); }
  }
  if (seg.type === 'work' && u.id === 'mma' && c.positions) {
    const p = Math.floor(el / c.posEvery) % POSITIONS.length;
    if (run.pos !== p) { const first = run.pos === -1; run.pos = p; if (!first) { Sound.countBeep(); sayIf(POSITIONS[p]); } paintExtra(); }
  }
  if (seg.type === 'work' && u.id === 'kick' && c.combos && rem > 2) {
    const slot = Math.floor((el - 2) / c.comboEvery);
    if (slot >= 0 && slot !== run.comboSlot) {
      run.comboSlot = slot;
      const list = COMBOS[c.level] || COMBOS.inter;
      const pick = () => { let x; do { x = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && x === run.combo); return x; };
      run.combo = run.nextCombo || pick(); run.nextCombo = pick();
      sayIf(run.combo); paintExtra();
    }
  }
}

function tick() {
  if (!run || run.finished) return;
  const seg = cur(); if (!seg) return;
  const el = segEl();
  if (run.running && (seg.type === 'work' || seg.type === 'rest' || seg.type === 'prep') && el >= seg.dur) { advance(el - seg.dur, true); return; }
  if (run.running && seg.type === 'up' && el >= seg.dur) { run.segTimes[run.idx] = seg.dur; run.idx++; finish(); return; }
  if (run.running) events(seg, el);
  paint();
}

/* ---------- Affichage du chrono ---------- */
function phaseOf(seg, el) {
  if (!seg) return 'done';
  if (seg.type === 'rest') return 'rest';
  if (seg.type === 'prep') return 'prep';
  if (seg.type === 'work' && run.c.warn > 0 && seg.dur > run.c.warn + 5 && seg.dur - el <= run.c.warn) return 'warn';
  return 'work';
}

function labelOf(seg) {
  const { u, c } = run;
  if (seg.type === 'prep') return seg.label;
  if (seg.type === 'rest') return u.id === 'grap' && c.format !== 'lutte' ? 'ROTATION' : 'REPOS';
  if (seg.type === 'golden') return 'GOLDEN SCORE';
  if (seg.type === 'race') return seg.code.startsWith('R') ? 'RUN ' + seg.code.slice(1) + ' / 8' : 'ATELIER ' + seg.code + ' / 8';
  if (u.id === 'fit') {
    if (c.format === 'amrap') return 'AMRAP ' + Math.round(c.work / 60) + '′';
    if (c.format === 'fortime') return 'FOR TIME';
    if (c.format === 'emom') return (c.work === 60 ? 'MINUTE ' : 'INTERVALLE ') + seg.round + ' / ' + seg.of;
    return 'ROUND ' + seg.round + ' / ' + seg.of;
  }
  if (u.id === 'free') { if (c.format === 'down') return 'REBOURS'; if (c.format === 'up') return 'CHRONO'; }
  if (u.id === 'grap') return (c.format === 'lutte' ? 'PÉRIODE ' : 'COMBAT ') + seg.round + ' / ' + seg.of;
  return 'ROUND ' + seg.round + ' / ' + seg.of;
}

function subOf(seg, el) {
  const { u, c } = run;
  const next = run.segs[run.idx + 1];
  if (seg.type === 'prep') return next && next.type === 'work' ? 'Premier round dans…' : (next && next.type === 'race' ? 'Départ dans…' : 'C’est bientôt');
  if (seg.type === 'rest') return (u.id === 'grap' ? 'Combat ' : 'Round ') + (seg.round + 1) + ' ensuite';
  if (seg.type === 'up') return 'Limite ' + fmt(seg.dur);
  if (seg.type === 'golden') return 'Prolongation · premier avantage gagne';
  if (seg.type === 'race') return seg.name;
  if (next && next.type === 'rest') return 'Repos ensuite · ' + fmt(next.dur);
  if (next && next.type === 'work') return 'Suivant dans ' + fmtDown(seg.dur - el);
  return u.id === 'fit' && c.format === 'amrap' ? 'Un max de tours !' : 'Dernier round';
}

function shownTime(seg, el) {
  if (seg.type === 'up' || seg.type === 'golden') return fmt(el);
  if (seg.type === 'race') return fmt(totalRace() );
  return fmtDown(seg.dur - el);
}
function totalRace() { return run.splits.reduce((a, b) => a + b, 0) + (cur() && cur().type === 'race' ? segEl() : 0); }

function progressOf(seg, el) {
  if (seg.type === 'up') return Math.min(1, el / seg.dur);
  if (seg.type === 'golden' || seg.type === 'race') return 1;
  return Math.max(0, Math.min(1, (seg.dur - el) / seg.dur));
}

function remainingTotal() {
  let t = 0;
  for (let i = run.idx; i < run.segs.length; i++) t += run.segs[i].dur || 0;
  return Math.max(0, t - segEl());
}

function dotsHTML() {
  const seg = cur(); const n = seg.of || 0;
  if (!n || n > 30) return '';
  let h = '';
  for (let i = 1; i <= n; i++) {
    const cls = i < seg.round || (seg.type === 'rest' && i === seg.round) ? 'done' : i === seg.round && seg.type !== 'rest' ? 'now' : '';
    h += '<i class="' + cls + '"></i>';
  }
  return '<div class="dots" aria-hidden="true">' + h + '</div>';
}

function extraHTML() {
  const { u, c } = run; const seg = cur();
  if (u.id === 'kick' && c.combos && seg.type === 'work') {
    return '<div class="panel combo"><div class="row-between"><span class="cap">Combo annoncé</span><span class="muted small">toutes les ' + c.comboEvery + ' s</span></div>' +
      '<div class="combo-text" data-b="combo">' + esc(run.combo || 'Prêt…') + '</div><div class="muted small" data-b="combo-next">' + (run.nextCombo ? 'Suivant : ' + esc(run.nextCombo) : '') + '</div></div>';
  }
  if (u.id === 'mma' && c.positions && seg.type === 'work') {
    return '<div class="panel"><div class="row-between"><span class="cap">Mode positions</span><span class="muted small">change toutes les ' + fmt(c.posEvery) + '</span></div><div class="pos-grid">' +
      POSITIONS.map((p, i) => '<div class="pos' + (i === run.pos ? ' on' : '') + '" data-pos="' + i + '">' + p.toUpperCase() + '</div>').join('') + '</div></div>';
  }
  if (u.id === 'fit' && (c.format === 'amrap' || c.format === 'fortime') && (seg.type === 'work' || seg.type === 'up')) {
    return '<div class="laps"><div class="laps-count"><span class="cap">Tours</span><b data-b="laps">' + run.laps + '</b></div>' +
      '<button class="btn-lap" data-act="lap">+1 TOUR !!</button></div>';
  }
  if (u.id === 'hyrox' && seg.type === 'race') {
    const best = store.get('hyrox.best', null);
    let rows = '';
    const segs = run.segs.filter((s) => s.type === 'race');
    const ci = seg.index;
    const from = Math.max(0, Math.min(ci - 3, segs.length - 6));
    for (let i = from; i < Math.min(segs.length, from + 6); i++) {
      const s = segs[i];
      const t = i < ci ? fmt(run.splits[i]) : i === ci ? '<span data-b="split">' + fmt(segEl()) + '</span>' : '—';
      const b = best && best.splits[i] != null ? fmt(best.splits[i]) : '';
      rows += '<div class="split' + (i === ci ? ' now' : '') + (i > ci ? ' next' : '') + '"><span class="code">' + s.code + '</span><span class="nm">' + esc(s.name) + '</span><span class="bt">' + b + '</span><span class="tm">' + t + '</span></div>';
    }
    return '<div class="splits">' + rows + '</div>';
  }
  return '';
}

function renderTimer() {
  if (!run) return;
  const seg = cur(); const el = segEl(); const { u, c } = run;
  const ph = phaseOf(seg, el);
  const race = seg.type === 'race';
  const nextLabel = race ? 'Segment suivant' : seg.type === 'up' || seg.type === 'golden' ? 'Terminer' : 'Passer';
  document.body.className = 'th-' + u.id + ' ph-' + ph + (run.running ? ' running' : ' paused');
  app.innerHTML =
    '<main class="screen timer">' +
      '<div class="topbar">' +
        '<button class="icon-btn" data-act="quit" aria-label="Quitter la séance">' + ICON.close + '</button>' +
        '<div class="tb-title">' + esc(u.name.toUpperCase()) + '</div>' +
        '<button class="icon-btn" data-act="mute" aria-label="' + (Sound.muted ? 'Activer le son' : 'Couper le son') + '">' + (Sound.muted ? ICON.mute : ICON.sound) + '</button>' +
      '</div>' +
      '<div class="t-label" data-b="label">' + esc(labelOf(seg)) + '</div>' +
      dotsHTML() +
      '<div class="clock" data-b="clock" style="--p:' + progressOf(seg, el).toFixed(4) + '">' +
        '<div class="clock-inner">' +
          (race ? '<div class="cap">Temps total</div>' : '') +
          '<div class="t-time" role="timer" data-b="time">' + shownTime(seg, el) + '</div>' +
          '<div class="t-sub" data-b="sub">' + esc(subOf(seg, el)) + '</div>' +
          (race ? '<div class="t-seg"><span class="cap">Segment</span> <b data-b="segtime">' + fmt(el) + '</b></div>' : '') +
          '<div class="bar"><i data-b="bar"></i></div>' +
        '</div>' +
      '</div>' +
      '<div data-b="extra" class="extra">' + extraHTML() + '</div>' +
      (race ? '' : '<div class="stats"><div class="stat"><span class="cap">Écoulé</span><b data-b="el">' + fmt(totalEl()) + '</b></div><div class="stat"><span class="cap">' + (seg.type === 'up' || seg.type === 'golden' ? 'Limite' : 'Reste') + '</span><b data-b="left">' + (seg.type === 'golden' ? '∞' : fmt(remainingTotal())) + '</b></div></div>') +
      '<div class="controls">' +
        '<button class="ctl" data-act="prev" aria-label="Revenir en arrière">' + ICON.prev + '</button>' +
        '<button class="ctl main" data-act="toggle" aria-label="' + (run.running ? 'Pause' : 'Reprendre') + '">' + (run.running ? ICON.pause : ICON.play) + '</button>' +
        '<button class="ctl" data-act="next" aria-label="' + nextLabel + '">' + (seg.type === 'up' || seg.type === 'golden' ? ICON.stop : ICON.next) + '</button>' +
      '</div>' +
      (race ? '<button class="btn-race" data-act="next">' + (seg.index === 15 ? 'ARRIVÉE' : 'SEGMENT SUIVANT') + ICON.lap + '</button>' : '') +
    '</main>';
  run.lastPhase = ph;
  paint();
}

function paint() {
  if (!run || !document.querySelector('.timer')) return;
  const seg = cur(); if (!seg) return;
  const el = segEl();
  const ph = phaseOf(seg, el);
  if (ph !== run.lastPhase) { run.lastPhase = ph; document.body.classList.remove('ph-work', 'ph-warn', 'ph-rest', 'ph-prep'); document.body.classList.add('ph-' + ph); const l = app.querySelector('[data-b="label"]'); if (l && ph === 'warn') l.textContent = 'DERNIÈRES ' + run.c.warn + ' S'; }
  const set = (k, v) => { const n = app.querySelector('[data-b="' + k + '"]'); if (n && n.textContent !== v) n.textContent = v; };
  set('time', shownTime(seg, el));
  set('sub', subOf(seg, el));
  set('el', fmt(totalEl()));
  if (seg.type !== 'golden') set('left', fmt(remainingTotal()));
  set('segtime', fmt(el));
  set('split', fmt(el));
  const p = progressOf(seg, el);
  const clock = app.querySelector('[data-b="clock"]'); if (clock) clock.style.setProperty('--p', p.toFixed(4));
}
function paintExtra() { const x = app.querySelector('[data-b="extra"]'); if (x) x.innerHTML = extraHTML(); }

/* ---------- Écrans ---------- */
function tile(u) {
  const c = getCfg(u.id); const f = u.formats.find((x) => x.id === c.format);
  let meta = '';
  if (u.kind === 'rounds') meta = c.rounds + ' × ' + fmt(c.work) + ' · repos ' + fmt(c.rest);
  if (u.id === 'fit') meta = 'Tabata · EMOM · AMRAP · For Time';
  if (u.id === 'hyrox') { const b = store.get('hyrox.best', null); meta = b ? 'Record ' + fmt(b.total) : '8 × 1 km + 8 ateliers'; }
  return '<a class="tile tile-' + u.id + '" href="#u-' + u.id + '"><span class="tile-name">' + esc(u.name) + '</span><span class="tile-meta">' + esc(meta || (f ? f.label : '')) + '</span></a>';
}

function renderHub() {
  document.body.className = 'th-hub';
  const last = store.get('history', [])[0];
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const combat = UNIVERSES.filter((u) => u.group === 'combat');
  const fit = UNIVERSES.filter((u) => u.group === 'fitness');
  app.innerHTML =
    '<main class="screen hub">' +
      '<div class="brand">RING TIMER</div>' +
      '<h1>Choisis ton univers</h1>' +
      '<div class="sec">Sports de combat</div><div class="tiles">' + combat.map(tile).join('') + '</div>' +
      '<div class="sec">Fitness &amp; force</div><div class="tiles">' + fit.map(tile).join('') + '</div>' +
      '<div class="sec">Sans discipline</div>' +
      '<a class="tile-free" href="#u-free"><span class="free-ic">' + ICON.clock + '</span><span><b>Chrono libre</b><small>Rebours, chronomètre ou intervalles, réglés à ta façon</small></span></a>' +
      (!standalone && ios ? '<div class="install">Pour l’installer : touche <b>Partager</b> puis <b>Sur l’écran d’accueil</b>.</div>' : '') +
      (installEvt ? '<button class="install-btn" data-act="install">Installer l’app</button>' : '') +
      '<div class="hub-foot">' +
        (last ? '<span>Dernière séance : ' + esc(last.name) + (last.label ? ', ' + esc(last.label) : '') + '</span><a class="pill" href="#u-' + last.id + '">Reprendre</a>' : '<span>Aucune séance pour l’instant</span>') +
        '<a class="pill ghost" href="#history">Historique</a>' +
      '</div>' +
      '<p class="credits">Voix de synthèse générée avec Piper (voix SIWIS, CC-BY 4.0, Université d’Édimbourg). Sons : Sonic Pi / Adafruit et wyzowl sfx-kit (CC0).</p>' +
    '</main>';
}

function chip(act, val, label, on, extra) {
  return '<button class="chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="' + act + '" data-v="' + esc(val) + '"' + (extra || '') + '>' + esc(label) + '</button>';
}
function toggle(key, label, hint, on) {
  return '<div class="trow"><span><b>' + esc(label) + '</b>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span><button class="tog' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(label) + '" data-act="tog" data-v="' + key + '">' + (on ? 'ON' : 'OFF') + '</button></div>';
}

function renderSetup(id) {
  const u = U(id); if (!u) { location.hash = '#hub'; return; }
  const c = getCfg(id);
  document.body.className = 'th-' + id + ' setup-screen';
  let body = '';
  if (u.formats.length) {
    body += '<div class="chips">' + u.formats.map((f) => chip('format', f.id, f.label, c.format === f.id)).join('') + '</div>';
  }
  if (u.id === 'grap' && c.format === 'jjb') {
    body += '<div class="cap">Ceinture · durée IBJJF adultes</div><div class="belts">' + u.belts.map((b) =>
      '<button class="belt' + (c.belt === b.id ? ' on' : '') + '" aria-pressed="' + (c.belt === b.id) + '" aria-label="Ceinture ' + b.label.toLowerCase() + ', ' + b.min + ' minutes" data-act="belt" data-v="' + b.id + '"><i style="background:' + b.color + '"></i>' + b.min + '′</button>').join('') + '</div>';
  }
  const F = fields(u, c);
  if (u.id !== 'hyrox') {
    body += '<div class="panel steps">' + F.map(([k, label, step, min, max, isN]) =>
      '<div class="step"><span class="step-l">' + esc(label) + '</span>' +
      '<button class="sbtn" data-act="step" data-v="' + k + '" data-d="' + (-step) + '" aria-label="Diminuer : ' + esc(label) + '">−</button>' +
      '<b class="step-v">' + (isN ? c[k] : fmt(c[k])) + '</b>' +
      '<button class="sbtn" data-act="step" data-v="' + k + '" data-d="' + step + '" aria-label="Augmenter : ' + esc(label) + '">+</button></div>').join('') + '</div>';
  }
  if (u.id === 'hyrox') {
    const best = store.get('hyrox.best', null);
    body += '<div class="panel"><div class="cap">Le format</div><p class="muted small">8 runs de 1 km, chacun suivi d’un atelier : SkiErg, sled push, sled pull, burpee broad jumps, rameur, farmers carry, sandbag lunges, wall balls. Le chrono monte ; touche « Segment suivant » à chaque fin de run ou d’atelier.</p></div>';
    body += '<div class="cap">Wall balls</div><div class="chips">' + chip('wb', 100, '100 répétitions', c.wallBalls === 100) + chip('wb', 75, '75 répétitions', c.wallBalls === 75) + '</div>';
    body += '<div class="panel steps"><div class="step"><span class="step-l">Compte à rebours de départ</span><button class="sbtn" data-act="step" data-v="prep" data-d="-5" aria-label="Diminuer">−</button><b class="step-v">' + fmt(c.prep) + '</b><button class="sbtn" data-act="step" data-v="prep" data-d="5" aria-label="Augmenter">+</button></div></div>';
    body += '<div class="panel"><div class="row-between"><span class="cap">Record</span><b class="big-mono">' + (best ? fmt(best.total) : '—') + '</b></div>' + (best ? '<button class="link" data-act="clearbest">Effacer le record</button>' : '<p class="muted small">Ton premier parcours complet deviendra ton record.</p>') + '</div>';
  }
  // Options propres à chaque univers
  if (u.id === 'thai') body += '<div class="panel">' + toggle('waikru', 'Wai kru avant le 1er round', 'Rituel d’échauffement · 3:00', c.waikru) + '</div>';
  if (u.id === 'mma') body += '<div class="panel">' + toggle('positions', 'Mode positions', 'Debout → clinch → sol, annoncé à voix haute', c.positions) +
    (c.positions ? '<div class="chips in">' + [30, 60, 90].map((s) => chip('posEvery', s, 'toutes les ' + fmt(s), c.posEvery === s)).join('') + '</div>' : '') + '</div>';
  if (u.id === 'kick') body += '<div class="panel">' + toggle('combos', 'Combos annoncés', 'Le coach te donne les enchaînements à voix haute', c.combos) +
    (c.combos ? '<div class="chips in">' + [['debutant', 'Débutant'], ['inter', 'Intermédiaire'], ['avance', 'Avancé']].map(([v, l]) => chip('level', v, l, c.level === v)).join('') + '</div><div class="chips in">' + [5, 8, 12].map((s) => chip('comboEvery', s, 'toutes les ' + s + ' s', c.comboEvery === s)).join('') + '</div>' : '') + '</div>';
  if (u.id === 'grap' && c.format === 'judo') body += '<div class="panel">' + toggle('golden', 'Golden score', 'À la fin des 4:00, le chrono repart sans limite', c.golden) + '</div>';

  // Sons & alertes
  body += '<div class="cap">Son</div><div class="chips">' + [['bell', 'Cloche'], ['beep', 'Bip'], ['whistle', 'Sifflet']].map(([v, l]) => chip('sound', v, l, c.sound === v)).join('') + '</div>';
  if (u.id !== 'hyrox') body += '<div class="cap">Alerte avant la fin</div><div class="chips">' + [[0, 'Aucune'], [10, '10 s'], [30, '30 s']].map(([v, l]) => chip('warn', v, l, c.warn === v)).join('') + '</div>';
  body += '<div class="panel">' + toggle('voice', 'Annonces vocales', 'Rounds, repos, combos…', c.voice) + toggle('vib', 'Vibration', 'Android uniquement', c.vib) + '</div>';

  const segs = buildSegments(u, c);
  const total = u.id === 'hyrox' ? null : totalOf(segs);
  app.innerHTML =
    '<main class="screen setup">' +
      '<div class="topbar"><a class="back" href="#hub">' + ICON.back + 'UNIVERS</a><div class="deco" aria-hidden="true">' + esc(DECO[id] || '') + '</div></div>' +
      '<h1 class="u-title">' + esc(u.name) + '</h1>' +
      body +
      '<div class="spacer"></div>' +
    '</main>' +
    '<div class="startbar"><div><span class="muted small">' + (total == null ? 'Chrono qui monte' : 'Durée totale') + '</span><b class="total">' + (total == null ? 'HYROX' : fmt(total)) + '</b></div>' +
      '<button class="btn-start" data-act="start">' + ICON.play + '<span>GO</span></button></div>';
}

function renderDone(id) {
  const u = U(id);
  const r = run && run.result && run.result.id === id ? run.result : store.get('history', []).find((h) => h.id === id);
  document.body.className = 'th-' + id + ' done-screen';
  if (!r) { location.hash = '#u-' + id; return; }
  let extra = '';
  if (id === 'hyrox' && r.splits && r.splits.length) {
    const segs = HYROX_SEGMENTS(getCfg('hyrox').wallBalls);
    extra = '<div class="splits done">' + r.splits.map((t, i) => {
      const b = r.best && r.best.splits[i] != null ? r.best.splits[i] : null;
      const d = b != null ? t - b : null;
      return '<div class="split"><span class="code">' + segs[i].code + '</span><span class="nm">' + esc(segs[i].name) + '</span><span class="bt' + (d != null ? (d <= 0 ? ' good' : ' bad') : '') + '">' + (d != null ? (d <= 0 ? '−' : '+') + fmt(Math.abs(d)) : '') + '</span><span class="tm">' + fmt(t) + '</span></div>';
    }).join('') + '</div>';
  }
  app.innerHTML =
    '<main class="screen done">' +
      '<div class="topbar"><a class="back" href="#hub">' + ICON.back + 'UNIVERS</a></div>' +
      '<div class="done-badge">' + (r.record ? 'NOUVEAU RECORD !' : 'TERMINÉ !') + '</div>' +
      '<h1 class="u-title">' + esc(u.name) + '</h1>' +
      '<div class="stats big"><div class="stat"><span class="cap">Temps</span><b>' + fmt(r.secs) + '</b></div>' +
        (r.laps ? '<div class="stat"><span class="cap">Tours</span><b>' + r.laps + '</b></div>' : '') +
        (r.label ? '<div class="stat"><span class="cap">Format</span><b class="sm">' + esc(r.label) + '</b></div>' : '') + '</div>' +
      extra +
      '<div class="spacer"></div>' +
      '<button class="btn-start wide" data-act="again" data-v="' + id + '">Recommencer</button>' +
      '<a class="pill ghost center" href="#hub">Retour aux univers</a>' +
    '</main>';
}

function renderHistory() {
  document.body.className = 'th-hub';
  const h = store.get('history', []);
  app.innerHTML =
    '<main class="screen hub history">' +
      '<div class="topbar"><a class="back" href="#hub">' + ICON.back + 'UNIVERS</a></div>' +
      '<h1>Historique</h1>' +
      (h.length ? '<div class="hist">' + h.map((e) => {
        const d = new Date(e.at);
        return '<div class="hrow tile-' + e.id + '"><span><b>' + esc(e.name) + '</b><small>' + d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + pad(d.getHours()) + 'h' + pad(d.getMinutes()) + (e.label ? ' · ' + esc(e.label) : '') + (e.laps ? ' · ' + e.laps + ' tours' : '') + '</small></span><b>' + fmt(e.secs) + '</b></div>';
      }).join('') + '</div><button class="link" data-act="clearhist">Effacer l’historique</button>' : '<p class="muted">Tes séances terminées apparaîtront ici.</p>') +
    '</main>';
}

/* ---------- Actions ---------- */
// Confirmation en deux touches (les fenêtres confirm() sont bloquées dans certains cadres).
function armed(btn, text) {
  if (btn.dataset.armed) return true;
  btn.dataset.armed = '1';
  const old = btn.innerHTML;
  btn.classList.add('armed');
  if (text) btn.textContent = text; else toast('Touche encore ✕ pour arrêter la séance');
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.classList.remove('armed'); btn.innerHTML = old; } }, 3000);
  return false;
}
function toast(t) {
  let n = document.querySelector('.toast');
  if (!n) { n = document.createElement('div'); n.className = 'toast'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
  n.textContent = t; n.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('show'), 2800);
}

function mutateCfg(fn) {
  const id = currentId(); const u = U(id); const c = getCfg(id);
  fn(c, u); saveCfg(id, c); renderSetup(id);
}
function currentId() { const m = location.hash.match(/^#(u|run|done)-(\w+)/); return m ? m[2] : null; }

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act; const v = b.dataset.v;
  switch (act) {
    case 'format': mutateCfg((c, u) => applyFormat(u, c, v)); break;
    case 'belt': mutateCfg((c, u) => { c.belt = v; const bl = u.belts.find((x) => x.id === v); c.work = bl.min * 60; }); break;
    case 'step': mutateCfg((c, u) => {
      const f = fields(u, c).find((x) => x[0] === v) || ['prep', '', 5, 0, 120];
      c[v] = Math.min(f[4], Math.max(f[3], c[v] + Number(b.dataset.d)));
    }); break;
    case 'tog': mutateCfg((c) => { c[v] = !c[v]; }); break;
    case 'sound': mutateCfg((c) => { c.sound = v; }); Sound.unlock(); Sound.preview(v); break;
    case 'warn': mutateCfg((c) => { c.warn = Number(v); }); break;
    case 'posEvery': mutateCfg((c) => { c.posEvery = Number(v); }); break;
    case 'comboEvery': mutateCfg((c) => { c.comboEvery = Number(v); }); break;
    case 'level': mutateCfg((c) => { c.level = v; }); break;
    case 'wb': mutateCfg((c) => { c.wallBalls = Number(v); }); break;
    case 'clearbest': if (armed(b, 'Touche encore pour effacer')) { store.set('hyrox.best', null); renderSetup('hyrox'); } break;
    case 'clearhist': if (armed(b, 'Touche encore pour tout effacer')) { store.set('history', []); renderHistory(); } break;
    case 'start': startRun(currentId()); break;
    case 'again': startRun(v); break;
    case 'toggle': toggleRun(); break;
    case 'next': Sound.unlock(); if (cur().type === 'up') { run.segTimes[run.idx] = segEl(); run.idx++; finish(); } else advance(0, false); break;
    case 'prev': prevSeg(); break;
    case 'lap': run.laps++; Sound.click(); Sound.vibrate(40); { const n = app.querySelector('[data-b="laps"]'); if (n) n.textContent = run.laps; } break;
    case 'mute': Sound.muted = !Sound.muted; renderTimer(); break;
    case 'quit':
      if (!run.running || armed(b, null)) { lockOff(); if ('speechSynthesis' in window) speechSynthesis.cancel(); const id = run.u.id; run = null; location.hash = '#u-' + id; }
      break;
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; renderHub(); } break;
  }
});

// Barre d'espace = pause, pratique sur tablette avec clavier.
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && run && !run.finished && document.querySelector('.timer')) { e.preventDefault(); toggleRun(); } });

/* ---------- Navigation ---------- */
function route() {
  const h = location.hash || '#hub';
  let m;
  if ((m = h.match(/^#u-(\w+)/))) { if (run && !run.finished && run.running) { location.hash = '#run-' + run.u.id; return; } renderSetup(m[1]); }
  else if ((m = h.match(/^#run-(\w+)/))) { if (run && !run.finished && run.u.id === m[1]) renderTimer(); else location.hash = '#u-' + m[1]; }
  else if ((m = h.match(/^#done-(\w+)/))) renderDone(m[1]);
  else if (h === '#history') renderHistory();
  else renderHub();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
Sound.load();

let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (!location.hash || location.hash === '#hub') renderHub(); });

ticker = setInterval(tick, 100);
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
