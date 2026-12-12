/* ===== audio.js =====
 * Web Audio API 程序化合成音效，无音频文件
 */
(function (global) {
  'use strict';
  const Game = global.Game = global.Game || {};

  const Audio = {
    ctx: null,
    master: null,
    enabled: true,
    init() {
      if (this.ctx) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.35;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.enabled = false; }
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setEnabled(v) { this.enabled = v; if (this.master) this.master.gain.value = v ? 0.35 : 0; },

    // 基础音调
    tone(freq, dur, type, vol, slideTo) {
      if (!this.enabled || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + dur);
    },
    // 噪声爆破
    noise(dur, vol, filterFreq) {
      if (!this.enabled || !this.ctx) return;
      const t = this.ctx.currentTime;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = filterFreq || 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur);
    },

    play(name) {
      if (!this.enabled || !this.ctx) return;
      switch (name) {
        case 'shoot': this.tone(880, 0.06, 'square', 0.08, 1200); break;
        case 'shootFocus': this.tone(1200, 0.05, 'sawtooth', 0.07, 1600); break;
        case 'hit': this.tone(440, 0.04, 'triangle', 0.1, 880); break;
        case 'explode': this.noise(0.3, 0.25, 800); this.tone(180, 0.3, 'sawtooth', 0.15, 60); break;
        case 'bigExplode': this.noise(0.6, 0.4, 600); this.tone(120, 0.6, 'sawtooth', 0.2, 40); break;
        case 'powerup': this.tone(523, 0.08, 'sine', 0.15); setTimeout(() => this.tone(784, 0.12, 'sine', 0.15), 70); break;
        case 'pickup': this.tone(1046, 0.06, 'sine', 0.12); break;
        case 'bomb': this.noise(0.8, 0.5, 400); this.tone(80, 0.8, 'sawtooth', 0.25, 30); break;
        case 'charge': this.tone(220, 0.4, 'sawtooth', 0.1, 880); break;
        case 'release': this.tone(440, 0.3, 'square', 0.2, 110); break;
        case 'bossWarn': this.tone(220, 0.5, 'sawtooth', 0.2, 180); setTimeout(() => this.tone(180, 0.5, 'sawtooth', 0.2, 140), 600); break;
        case 'bossDie': this.tone(880, 0.1, 'square', 0.2, 110); this.noise(1.0, 0.4, 500); break;
        case 'graze': this.tone(2000, 0.04, 'sine', 0.05, 3000); break;
        case 'phase': this.tone(330, 0.15, 'triangle', 0.18, 660); break;
        case 'hurt': this.tone(200, 0.2, 'sawtooth', 0.25, 80); this.noise(0.2, 0.2, 600); break;
        case 'select': this.tone(660, 0.05, 'sine', 0.1); break;
        case 'confirm': this.tone(523, 0.06, 'sine', 0.12); setTimeout(() => this.tone(784, 0.1, 'sine', 0.12), 60); break;
        case 'gameOver': this.tone(440, 0.3, 'sawtooth', 0.2, 110); setTimeout(() => this.tone(220, 0.6, 'sawtooth', 0.2, 55), 250); break;
        case 'clear': this.tone(523, 0.1, 'sine', 0.15); setTimeout(() => this.tone(659, 0.1, 'sine', 0.15), 100); setTimeout(() => this.tone(784, 0.2, 'sine', 0.15), 200); break;
      }
    }
  };

  Game.Audio = Audio;
})(window);
