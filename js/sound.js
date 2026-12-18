// Sons : vrais enregistrements (dossier sounds/, CC0) joués via Web Audio,
// avec repli sur des sons synthétisés tant qu'ils ne sont pas chargés.
// Voix : clips pré-générés (dossier voice/, voix SIWIS CC-BY 4.0),
// avec repli sur la synthèse vocale du téléphone pour les phrases absentes.
const Sound = (() => {
  let ctx = null;
  let muted = false;
  const buf = {};          // échantillons décodés : nom -> AudioBuffer
  let voiceIndex = null;   // phrase -> fichier
  let loading = false;
  let voiceSrc = null;     // clip de voix en cours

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
    // iOS 16.4+ : jouer même quand le bouton silencieux est activé.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    const c = ac();
    if (!c) return;
    const b = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
    load();
  }

  function decode(c, ab) {
    return new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  }
  function fetchBuf(name, url) {
    const c = ac(); if (!c) return Promise.resolve();
    return fetch(url).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then((ab) => decode(c, ab)).then((b) => { buf[name] = b; }).catch(() => {});
  }
  function load() {
    if (loading) return; loading = true;
    ['bell', 'beep', 'go', 'wood', 'tick'].forEach((n) => fetchBuf(n, 'sounds/' + n + '.mp3'));
    fetch('voice/index.json').then((r) => r.json()).then((idx) => {
      voiceIndex = idx;
      const files = Object.entries(idx);
      let i = 0;
      const next = () => { if (i >= files.length) return; const [k, f] = files[i++]; fetchBuf('v:' + k, 'voice/' + f).then(next); };
      for (let k = 0; k < 4; k++) next();
    }).catch(() => {});
  }

  function play(name, { at = 0, vol = 1, rate = 1 } = {}) {
    const c = ac(); const b = buf[name];
    if (!c || !b || muted) return null;
    const s = c.createBufferSource(); const g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(c.destination);
    s.start(c.currentTime + at);
    return s;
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
    o.type = 'triangle'; o.frequency.value = 2900;
    lfo.type = 'square'; lfo.frequency.value = 38; lg.gain.value = 160;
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
  function bell(at) { if (!play('bell', { at })) ding(at); }
  function start(kind) {
    if (kind === 'bell') bell(0);
    else if (kind === 'whistle') whistle(0, 0.45);
    else if (!play('go')) tone({ freq: 1320, dur: 0.45, vol: 0.45, type: 'square' });
  }
  function end(kind) {
    if (kind === 'bell') { bell(0); bell(0.35); bell(0.7); }
    else if (kind === 'whistle') { whistle(0, 0.25); whistle(0.32, 0.25); whistle(0.64, 0.6); }
    else if (buf.go) { play('go'); play('go', { at: 0.3 }); play('go', { at: 0.6 }); }
    else { tone({ freq: 1320, dur: 0.18, type: 'square' }); tone({ freq: 1320, dur: 0.18, type: 'square', at: 0.25 }); tone({ freq: 1320, dur: 0.6, type: 'square', at: 0.5 }); }
  }
  function countBeep() { if (!play('beep')) tone({ freq: 880, dur: 0.12, vol: 0.4, type: 'square' }); }
  function warn() { if (buf.wood) { play('wood'); play('wood', { at: 0.2 }); } else { clap(0); clap(0.18); } }
  function click() { if (!play('tick', { vol: 0.6 })) tone({ freq: 1600, dur: 0.05, vol: 0.2 }); }

  let frVoice = null;
  // Voix du téléphone en secours : on préfère les voix « améliorées » / naturelles.
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    if (frVoice) return frVoice;
    const v = speechSynthesis.getVoices().filter((x) => /^fr/i.test(x.lang));
    const score = (x) => (/premium/i.test(x.name) ? 8 : 0) + (/enhanced|amélioré|natural|neural|online/i.test(x.name) ? 6 : 0) +
      (/google/i.test(x.name) ? 4 : 0) + (/^fr(-|_)FR/i.test(x.lang) ? 2 : 0) + (/amélie|thomas|audrey|aurélie/i.test(x.name) ? 1 : 0);
    v.sort((a, b) => score(b) - score(a));
    frVoice = v[0] || null;
    return frVoice;
  }
  function say(text) {
    if (muted) return;
    if (buf['v:' + text]) {
      try { if (voiceSrc) voiceSrc.stop(); } catch (e) {}
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      voiceSrc = play('v:' + text, { at: 0.05 });
      return;
    }
    if (!('speechSynthesis' in window)) return;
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
    unlock, load, start, end, countBeep, warn, click, say, vibrate,
    preview(kind) { start(kind); },
    get muted() { return muted; },
    set muted(v) { muted = v; if (v) { try { if (voiceSrc) voiceSrc.stop(); } catch (e) {} if ('speechSynthesis' in window) speechSynthesis.cancel(); } },
    get ready() { return !!buf.bell && !!voiceIndex && Object.keys(voiceIndex).every((k) => buf['v:' + k]); }
  };
})();
