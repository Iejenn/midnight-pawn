/* Tiny WebAudio sfx — no assets */
(function () {
  const P = (globalThis.PAWN = globalThis.PAWN || {});
  let ctx = null;
  const A = (P.audio = { muted: false });
  function c() {
    if (A.muted) return null;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    return ctx;
  }
  function tone(freq, t0, dur, type, vol, slide) {
    const x = c(); if (!x) return;
    const o = x.createOscillator(), g = x.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, x.currentTime + t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, x.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, x.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, x.currentTime + t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, x.currentTime + t0 + dur);
    o.connect(g); g.connect(x.destination); o.start(x.currentTime + t0); o.stop(x.currentTime + t0 + dur + 0.05);
  }
  A.play = function (name) {
    switch (name) {
      case 'click': tone(520, 0, 0.06, 'triangle', 0.05); break;
      case 'coin': tone(988, 0, 0.07, 'square', 0.06); tone(1319, 0.07, 0.12, 'square', 0.06); tone(1568, 0.16, 0.16, 'square', 0.04); break;
      case 'buy': tone(440, 0, 0.1, 'triangle', 0.07); tone(660, 0.09, 0.14, 'triangle', 0.07); break;
      case 'nope': tone(180, 0, 0.18, 'sawtooth', 0.05, 90); break;
      case 'close': tone(330, 0, 0.1, 'triangle', 0.06); tone(300, 0.1, 0.1, 'triangle', 0.06); break;
      case 'spook': tone(220, 0, 0.5, 'sine', 0.07, 110); tone(233, 0, 0.5, 'sine', 0.05, 117); break;
      case 'tool': tone(700, 0, 0.12, 'sine', 0.06, 1100); break;
      case 'bell': tone(1568, 0, 0.5, 'sine', 0.05); tone(2093, 0.02, 0.4, 'sine', 0.03); break;
      case 'kaching': tone(988, 0, 0.07, 'square', 0.07); tone(1319, 0.07, 0.1, 'square', 0.07); tone(1760, 0.16, 0.22, 'square', 0.06); tone(2093, 0.28, 0.18, 'sine', 0.04); break;
      case 'shopbell': tone(1319, 0, 0.35, 'sine', 0.05); tone(1047, 0.16, 0.5, 'sine', 0.05); break;
      case 'boss': [220, 208, 196, 147].forEach((f, i) => tone(f, i * 0.22, 0.6, 'sawtooth', 0.035)); tone(73, 0, 1.4, 'sine', 0.08, 55); break;
      case 'quest': [784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.06)); break;
      case 'ach': [523, 784, 1047, 1568].forEach((f, i) => tone(f, i * 0.08, 0.3, 'square', 0.04)); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.07)); break;
      case 'lose': [330, 262, 196, 147].forEach((f, i) => tone(f, i * 0.18, 0.4, 'sawtooth', 0.04)); break;
    }
  };
})();
