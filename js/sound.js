// Sons synthétisés (Web Audio) + voix (speechSynthesis) + vibration.
// Aucun fichier audio : tout est généré, donc l'app marche hors ligne.
const Sound = (() => {
  let ctx = null;
  let muted = false;

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // À appeler sur un geste de l'utilisateur (iOS exige un toucher pour activer l'audio).
  function unlock() {
    const c = ac();
    if (!c) return;
    const b = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
  }

  function tone({ freq = 880, type = 'sine', dur = 0.15, vol = 0.4, at = 0, attack = 0.005 }) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // Cloche de ring : partiels inharmoniques qui décroissent lentement.
  function ding(at = 0, base = 620) {
    const parts = [[1, 0.5, 2.2], [2.76, 0.25, 1.4], [5.4, 0.12, 0.8], [8.93, 0.06, 0.5]];
    parts.forEach(([m, v, d]) => tone({ freq: base * m, dur: d, vol: v * 0.7, at, attack: 0.002 }));
  }

  function whistle(at = 0, dur = 0.55) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(); const g = c.createGain();
    const lfo = c.createOscillator(); const lg = c.createGain();
    o.type = 'sine'; o.frequency.value = 2300;
    lfo.frequency.value = 28; lg.gain.value = 90;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.02);
    g.gain.setValueAtTime(0.35, t + dur - 0.05);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // Claquement (bâtons) pour l'alerte « 10 secondes ».
  function clap(at = 0) {
    const c = ac(); if (!c || muted) return;
    const t = c.currentTime + at;
    const len = Math.floor(c.sampleRate * 0.08);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = 1.4;
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
  }

  // Signal de début / fin selon le son choisi.
  function start(kind) {
    if (kind === 'bell') ding(0);
    else if (kind === 'whistle') whistle(0, 0.45);
    else tone({ freq: 1320, dur: 0.45, vol: 0.45, type: 'square' });
  }
  function end(kind) {
    if (kind === 'bell') { ding(0); ding(0.32); ding(0.64); }
    else if (kind === 'whistle') { whistle(0, 0.25); whistle(0.32, 0.25); whistle(0.64, 0.6); }
    else { tone({ freq: 1320, dur: 0.18, type: 'square' }); tone({ freq: 1320, dur: 0.18, type: 'square', at: 0.25 }); tone({ freq: 1320, dur: 0.6, type: 'square', at: 0.5 }); }
  }
  function countBeep() { tone({ freq: 880, dur: 0.12, vol: 0.4, type: 'square' }); }
  function warn() { clap(0); clap(0.18); }
  function click() { tone({ freq: 1600, dur: 0.05, vol: 0.2 }); }

  let frVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    if (frVoice) return frVoice;
    const v = speechSynthesis.getVoices();
    frVoice = v.find((x) => /^fr(-|_)FR/i.test(x.lang)) || v.find((x) => /^fr/i.test(x.lang)) || null;
    return frVoice;
  }
  function say(text) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR'; u.rate = 1.05; u.volume = 1;
      const v = pickVoice(); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* voix indisponible */ }
  }

  function vibrate(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }

  return {
    unlock, start, end, countBeep, warn, click, say, vibrate,
    preview(kind) { start(kind); },
    get muted() { return muted; },
    set muted(v) { muted = v; if (v && 'speechSynthesis' in window) speechSynthesis.cancel(); }
  };
})();
