// Synthesized sound: Web Audio SFX plus a light pentatonic music loop.
// Everything is generated - no audio files. The module is fully guarded so
// headless tests (no AudioContext) can toggle mute and fire cues safely.
(function (g) {
  'use strict';
  var EL = g.EL = g.EL || {};

  var ctx = null, master = null, musicTimer = null, musicStep = 0, unlocked = false;

  function ensureCtx() {
    if (ctx) return ctx;
    if (!unlocked) return null; // browsers require a user gesture first
    var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, when) {
    var c = ensureCtx();
    if (!c || EL.audioMuted) return;
    var t0 = c.currentTime + (when || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, when) {
    var c = ensureCtx();
    if (!c || EL.audioMuted) return;
    var t0 = c.currentTime + (when || 0);
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var gain = c.createGain();
    gain.gain.value = vol || 0.12;
    src.connect(gain); gain.connect(master);
    src.start(t0);
  }

  EL.audioMuted = false;
  EL.setMuted = function (m) {
    EL.audioMuted = !!m;
    if (master) master.gain.value = m ? 0 : 0.5;
    return EL.audioMuted;
  };
  EL.toggleMute = function () { return EL.setMuted(!EL.audioMuted); };

  EL.sfx = function (name) {
    if (EL.audioMuted) return;
    try {
      if (name === 'select') { tone(660, 0.08, 'square', 0.08); }
      else if (name === 'move') { tone(300, 0.12, 'triangle', 0.1, 420); }
      else if (name === 'hit') { noiseBurst(0.12, 0.18); tone(180, 0.15, 'square', 0.16, 70); }
      else if (name === 'crit') { noiseBurst(0.18, 0.22); tone(880, 0.2, 'sawtooth', 0.14, 220); tone(1320, 0.15, 'square', 0.1, 440, 0.05); }
      else if (name === 'miss') { tone(900, 0.18, 'sine', 0.1, 300); }
      else if (name === 'heal') { tone(523, 0.15, 'sine', 0.12); tone(659, 0.15, 'sine', 0.12, null, 0.09); tone(784, 0.2, 'sine', 0.12, null, 0.18); }
      else if (name === 'death') { tone(220, 0.4, 'sawtooth', 0.14, 40); noiseBurst(0.3, 0.1, 0.05); }
      else if (name === 'levelup') { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.16, 'square', 0.1, null, i * 0.08); }); }
      else if (name === 'victory') { [523, 659, 784, 1046, 784, 1046].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.14, null, i * 0.13); }); }
      else if (name === 'defeat') { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.13, null, i * 0.18); }); }
      else if (name === 'beacon') { tone(1046, 0.25, 'sine', 0.14, 1568); noiseBurst(0.2, 0.14, 0.1); }
      else if (name === 'turn') { tone(440, 0.1, 'triangle', 0.09); tone(554, 0.12, 'triangle', 0.09, null, 0.08); }
    } catch (e) { /* audio is decoration; never break play */ }
  };

  var SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
  EL.startMusic = function () {
    if (musicTimer || typeof setInterval === 'undefined') return;
    musicTimer = setInterval(function () {
      if (EL.audioMuted || !ctx) return;
      var pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
      var f = SCALE[pattern[musicStep % pattern.length] % SCALE.length];
      tone(f, 0.28, 'triangle', 0.045);
      if (musicStep % 4 === 0) tone(f / 2, 0.4, 'sine', 0.04);
      musicStep++;
    }, 300);
  };
  EL.stopMusic = function () {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  };
  EL.audioReady = function () { return !!ensureCtx(); };
  EL.unlockAudio = function () {
    unlocked = true;
    var c = ensureCtx();
    if (c && c.state === 'suspended') c.resume();
    return !!c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
