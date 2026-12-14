/* ==========================================================================
   audio-engine.js — 零外部依赖多轨程序化 Web Audio 动态配乐 + 拟声引擎
   支持：雨夜白噪/远雷、4 章无缝淡入淡出动态配乐、角色动物森友会式语音拟声、
   地毯脚步、Q弹抱枕、铜镜转动、月光共振、冲茶蒸汽、天窗星空风铃与快门音！
   ========================================================================== */
(function (global) {
  'use strict';

  const VOICE_PROFILES = {
    xiaomaodou: { base: 490, range: 140, type: 'triangle', rate: 1.05 },
    wangbaobao: { base: 230, range: 70,  type: 'sine',     rate: 0.92 },
    puffin:     { base: 380, range: 95,  type: 'triangle', rate: 1.08 },
    qianhuhu:   { base: 540, range: 160, type: 'triangle', rate: 1.14 },
    xiaoxiaopa: { base: 640, range: 120, type: 'sine',     rate: 1.0  },
    boboge:     { base: 185, range: 50,  type: 'sine',     rate: 0.85 },
    beibeiji:   { base: 340, range: 75,  type: 'sine',     rate: 0.94 },
    laowaigong: { base: 215, range: 40,  type: 'sine',     rate: 0.78 }
  };

  // 各章柔和五声音阶乐句（Hz）
  const CHAPTER_SCALES = {
    1: [293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 440.00, 392.00], // 雨夜客厅·温暖悬疑拨弦
    2: [329.63, 392.00, 440.00, 523.25, 659.25, 523.25, 440.00, 392.00], // 钱虎银行·灵动木琴
    3: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 440.00, 329.63], // 本草书房·古筝暖茶
    4: [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 783.99, 659.25] // 阁楼星夜·八音盒银河
  };

  const V2Audio = {
    ctx: null,
    masterGain: null,
    musicGain: null,
    sfxGain: null,
    rainGain: null,
    muted: false,
    unlocked: false,
    chapter: 1,
    rainTarget: 0.16,
    stepIdx: 0,
    musicTimer: null,
    lastVoiceTime: 0,

    unlock() {
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) {
          this.ctx = new AC();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : 0.75;
          this.masterGain.connect(this.ctx.destination);

          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = 0.28;
          this.musicGain.connect(this.masterGain);

          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = 0.62;
          this.sfxGain.connect(this.masterGain);

          this._startRainBed();
          this._startMusicSequencer();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        this.unlocked = true;
      } catch (e) {
        // 静默兜底，防止旧环境报错
      }
    },

    setMuted(m) {
      this.muted = !!m;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime, 0.08);
      }
    },

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    },

    setChapter(ch) {
      this.chapter = Math.max(1, Math.min(4, ch || 1));
    },

    setRainLevel(level) {
      this.rainTarget = level;
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.8);
      }
    },

    _startRainBed() {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.03) * 0.55;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.55;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = this.rainTarget;

      src.connect(filter);
      filter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      src.start();
    },

    _startMusicSequencer() {
      if (this.musicTimer) clearInterval(this.musicTimer);
      this.musicTimer = setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
        const notes = CHAPTER_SCALES[this.chapter] || CHAPTER_SCALES[1];
        const note = notes[this.stepIdx % notes.length];
        const t = this.ctx.currentTime;

        // 主旋律柔美音色随章节变化
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        if (this.chapter === 4) {
          // 阁楼星夜八音盒 + 柔和泛音
          osc.type = 'sine';
          osc.frequency.setValueAtTime(note, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 1.45);
        } else if (this.chapter === 2) {
          // 钱虎银行灵动木琴
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.exponentialRampToValueAtTime(0.17, t + 0.012);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        } else {
          // 暖屋拨弦 / 古筝
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.exponentialRampToValueAtTime(0.14, t + 0.025);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        }
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 1.5);

        // 每 4 拍补一根温暖低音和弦根音
        if (this.stepIdx % 4 === 0) {
          const pad = this.ctx.createOscillator();
          const pg = this.ctx.createGain();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(note * 0.5, t);
          pg.gain.setValueAtTime(0.001, t);
          pg.gain.linearRampToValueAtTime(0.09, t + 0.15);
          pg.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
          pad.connect(pg);
          pg.connect(this.musicGain);
          pad.start(t);
          pad.stop(t + 1.85);
        }

        this.stepIdx++;
      }, 640);
    },

    _tone(freq, dur, type, vol, slideTo) {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },

    playVoiceBlip(charId) {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const now = performance.now();
      if (now - this.lastVoiceTime < 62) return;
      this.lastVoiceTime = now;
      const prof = VOICE_PROFILES[charId] || VOICE_PROFILES.xiaomaodou;
      const f = prof.base + (Math.random() - 0.35) * prof.range;
      this._tone(f, 0.075, prof.type, 0.13, f * (0.94 + Math.random() * 0.14));
    },

    playStep(isWoodStair) {
      this._tone(isWoodStair ? 175 + Math.random() * 35 : 120 + Math.random() * 25, 0.05, 'triangle', 0.06, 72);
    },

    playBoing() {
      this._tone(160, 0.26, 'sine', 0.22, 320);
      setTimeout(() => this._tone(270, 0.2, 'sine', 0.14, 185), 75);
    },

    playSwitchClick() {
      this._tone(680, 0.04, 'square', 0.14, 420);
      setTimeout(() => this._tone(920, 0.06, 'triangle', 0.12), 45);
    },

    playThunder() {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const t = this.ctx.currentTime;
      const len = this.ctx.sampleRate * 2.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.72));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
      src.connect(lp); lp.connect(g); g.connect(this.sfxGain);
      src.start(t);
    },

    playCollect() {
      this._tone(587.33, 0.18, 'triangle', 0.22);
      setTimeout(() => this._tone(880, 0.28, 'sine', 0.2), 90);
    },

    playMirrorTurn() {
      this._tone(420, 0.12, 'triangle', 0.18, 560);
      setTimeout(() => this._tone(740, 0.14, 'sine', 0.12), 55);
    },

    playPuzzleSolve() {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => setTimeout(() => this._tone(f, 0.55, 'sine', 0.22), i * 110));
    },

    playTeaHit(perfect) {
      this._tone(perfect ? 783.99 : 587.33, 0.22, 'sine', 0.22);
      if (perfect) setTimeout(() => this._tone(1046.5, 0.3, 'triangle', 0.18), 75);
    },

    playTeaMiss() {
      this._tone(240, 0.22, 'triangle', 0.16, 175);
    },

    playSkylightOpen() {
      const arp = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      arp.forEach((f, i) => setTimeout(() => this._tone(f, 0.9, 'sine', 0.18), i * 125));
    },

    playWindChime() {
      const chimes = [1046.5, 1318.5, 1568.0, 1760.0];
      chimes.forEach((f, i) => setTimeout(() => this._tone(f, 0.85, 'sine', 0.12), i * 140));
    },

    playShutter() {
      this._tone(1200, 0.035, 'square', 0.16, 380);
      setTimeout(() => this._tone(880, 0.06, 'triangle', 0.12, 460), 55);
    }
  };

  global.V2Audio = V2Audio;
})(window);
