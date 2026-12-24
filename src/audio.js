/**
 * Intense, cinematic procedural Web Audio engine (`audio-design` bus layout):
 *   Master <- Limiter <- [MusicDuck <- Music, SFX (dry + Cathedral Reverb send), Ambience, UI]
 * Features:
 * - Synthetic Cathedral Impulse Response ConvolverNode (giant marble nave echo!)
 * - Soft-saturation WaveShaperNode overdrive for brutal metallic clangs & brass horns
 * - Sub-bass impact drops, roaring war-horns, double-kick timpani, unique Boss Entrance scores!
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.musicDuckGain = null;
    this.sfxGain = null;
    this.reverbSend = null;
    this.ambienceGain = null;
    this.uiGain = null;
    this.noiseBuffer = null;
    this.driveCurve = null;
    this.settings = { masterVolume: 0.82, musicVolume: 0.58, muted: false };
    this._musicTimer = null;
    this._musicStep = 0;
    this._intensity = 1;
    this._started = false;
  }

  _buildDistortionCurve(amount = 28) {
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  _buildCathedralReverb(seconds = 2.6, decay = 2.4) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const impulse = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Soft early slapback + lush stone hall tail
        const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (sr * 0.012)));
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Master safety compressor + glue for massive cinema punch without clipping
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 14;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.16;
      limiter.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(limiter);

      // Shared Cathedral Reverb bus
      const reverb = this._buildCathedralReverb(2.5, 2.35);
      const revFilter = this.ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.value = 3400;
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.reverbSend.connect(reverb).connect(revFilter).connect(this.masterGain);

      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.value = 1.0;
      this.musicDuckGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.musicDuckGain);
      this.musicGain.connect(this.reverbSend);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.reverbSend);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.connect(this.masterGain);

      this.uiGain = this.ctx.createGain();
      this.uiGain.connect(this.masterGain);

      // Reusable 2s white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      this.driveCurve = this._buildDistortionCurve(34);
      this.applySettings(this.settings);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this._started && this.ctx) {
      this._started = true;
      this._startMusicBed();
    }
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume * this.settings.masterVolume;
    const music = this.settings.musicVolume * this.settings.musicVolume * 0.62;
    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.musicGain.gain.setTargetAtTime(music, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(1.0, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(0.2, now, 0.05);
    this.uiGain.gain.setTargetAtTime(0.45, now, 0.03);
  }

  setIntensity(level) {
    this._intensity = Math.max(1, Math.min(3, level));
  }

  duckMusic(durationSec = 0.65, depth = 0.22) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setTargetAtTime(depth, now, 0.015);
    this.musicDuckGain.gain.setTargetAtTime(1.0, now + durationSec * 0.48, 0.28);
  }

  _startMusicBed() {
    const chords = [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [116.54, 174.61, 233.08, 293.66], // Bb
      [130.81, 164.81, 196.0, 261.63], // C
      [110.0, 164.81, 207.65, 277.18], // A7
    ];
    const arp = [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 349.23, 329.63];

    const playBar = () => {
      if (!this.ctx) return;
      const barDur = this._intensity >= 3 ? 1.48 : this._intensity === 2 ? 1.72 : 2.02;
      if (this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const chord = chords[Math.floor(this._musicStep / 2) % chords.length];

        // Rich pipe-organ + detuned choir bed
        chord.forEach((freq, i) => {
          [-4, 4].forEach((detune) => {
            const osc = this.ctx.createOscillator();
            osc.type = i === 0 ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(freq * (i === 0 ? 0.5 : 1), now);
            osc.detune.value = detune;
            const filt = this.ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(this._intensity >= 2 ? 980 : 640, now);
            filt.frequency.linearRampToValueAtTime(this._intensity >= 3 ? 1550 : 880, now + barDur * 0.45);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(i === 0 ? 0.068 : 0.032, now + 0.25);
            g.gain.exponentialRampToValueAtTime(0.0001, now + barDur + 0.3);
            osc.connect(filt).connect(g).connect(this.musicGain);
            osc.start(now);
            osc.stop(now + barDur + 0.38);
          });
        });

        // Driving war-drum / timpani pulse (even at intensity 1 subtle heartbeat!)
        const beats =
          this._intensity >= 3 ? [0, 0.36, 0.72, 1.08, 1.26] :
          this._intensity === 2 ? [0, 0.44, 0.88, 1.32] :
          [0, 1.0];
        beats.forEach((off, bi) => {
          const t = now + off;
          const o = this.ctx.createOscillator();
          o.type = 'sine';
          const accent = bi === 0 || (this._intensity >= 3 && bi === 2);
          o.frequency.setValueAtTime(accent ? 128 : 96, t);
          o.frequency.exponentialRampToValueAtTime(34, t + 0.24);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(accent ? 0.24 : 0.14, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
          o.connect(g).connect(this.musicGain);
          o.start(t);
          o.stop(t + 0.32);

          if (this._intensity >= 2) {
            this._noiseBurstAt(t, 0.075, 1800, 320, accent ? 0.09 : 0.05, 'bandpass', 1.4, this.musicGain);
          }
        });

        // Sharp harpsichord / celestial string ostinato
        const stepCount = this._intensity >= 3 ? 4 : 2;
        for (let k = 0; k < stepCount; k++) {
          const t = now + (k * barDur) / stepCount;
          const note = arp[(this._musicStep * 2 + k) % arp.length] * (this._intensity >= 2 ? 1 : 0.5);
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(note, t);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.setValueAtTime(1900, t);
          f.frequency.exponentialRampToValueAtTime(480, t + 0.42);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.036, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
          o.connect(f).connect(g).connect(this.musicGain);
          o.start(t);
          o.stop(t + 0.52);
        }

        this._musicStep++;
      }
      this._musicTimer = setTimeout(playBar, barDur * 1000);
    };
    playBar();
  }

  _noiseBurst(duration, freqStart, freqEnd, gainPeak, filterType = 'bandpass', q = 1.2, delay = 0) {
    if (!this.ctx) return;
    this._noiseBurstAt(this.ctx.currentTime + delay, duration, freqStart, freqEnd, gainPeak, filterType, q, this.sfxGain);
  }

  _noiseBurstAt(t, duration, freqStart, freqEnd, gainPeak, filterType, q, dest) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(freqStart, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filt).connect(g).connect(dest);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  _tone(type, freqStart, freqEnd, duration, gainPeak, bus = 'sfx', delay = 0, driven = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const dest = bus === 'ui' ? this.uiGain : this.sfxGain;
    if (driven && this.driveCurve) {
      const ws = this.ctx.createWaveShaper();
      ws.curve = this.driveCurve;
      o.connect(ws).connect(g).connect(dest);
    } else {
      o.connect(g).connect(dest);
    }
    o.start(t);
    o.stop(t + duration + 0.04);
  }

  // Heavy bronze cathedral bell partial toll
  _cathedralBell(baseFreq = 146.83, gainPeak = 0.24, delay = 0, dur = 2.4) {
    const partials = [
      { mult: 0.5, amp: 0.6 },
      { mult: 1.0, amp: 1.0 },
      { mult: 1.183, amp: 0.55 },
      { mult: 1.506, amp: 0.48 },
      { mult: 2.0, amp: 0.4 },
      { mult: 2.756, amp: 0.24 },
      { mult: 4.0, amp: 0.14 },
    ];
    partials.forEach((p, idx) => {
      this._tone(idx === 0 ? 'triangle' : 'sine', baseFreq * p.mult, baseFreq * p.mult * 0.994, dur * (1 - idx * 0.08), gainPeak * p.amp, 'sfx', delay);
    });
    this._noiseBurst(0.18, 2200, 320, gainPeak * 0.9, 'bandpass', 1.4, delay);
  }

  // Brassy gothic war-horn fifth swell
  _warHorn(baseFreq = 73.42, dur = 1.65, gainPeak = 0.22, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    [baseFreq, baseFreq * 1.498, baseFreq * 2.0].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.985, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.18);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(280, t);
      filt.frequency.exponentialRampToValueAtTime(1650, t + dur * 0.35);
      filt.frequency.exponentialRampToValueAtTime(340, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainPeak / (i * 0.55 + 1), t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const ws = this.ctx.createWaveShaper();
      ws.curve = this.driveCurve;
      o.connect(ws).connect(filt).connect(g).connect(this.sfxGain);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }

  playUIHover() { this._tone('triangle', 720, 980, 0.06, 0.15, 'ui'); }
  playUIClick() {
    this._tone('sine', 420, 880, 0.09, 0.26, 'ui');
    this._tone('triangle', 1040, 1480, 0.13, 0.16, 'ui', 0.025);
  }

  // Unique intense Boss Entrance soundtracks!
  playBossEntrance(bossId) {
    this.duckMusic(2.6, 0.1);
    if (bossId === 'vaelor') {
      // Sunken Prelate: Drowned seismic rumble + double bronze cathedral bell + low horn
      this._tone('sine', 120, 26, 1.8, 0.65, 'sfx', 0, true);
      this._noiseBurst(1.4, 380, 75, 0.45, 'lowpass', 0.9, 0);
      this._cathedralBell(110.0, 0.28, 0.12, 2.8);
      this._warHorn(73.42, 1.8, 0.22, 0.45);
      this._cathedralBell(146.83, 0.26, 1.15, 2.4);
    } else if (bossId === 'seraiah') {
      // Eclipse Seraph: Screaming comet descent + crimson chord slam + glass wing unfurl
      this._noiseBurst(1.1, 4600, 180, 0.52, 'bandpass', 1.6, 0);
      this._tone('sawtooth', 880, 146.83, 0.95, 0.24, 'sfx', 0.05, true);
      this._warHorn(110.0, 1.9, 0.26, 0.85);
      this._tone('sine', 190, 28, 1.1, 0.68, 'sfx', 0.9, true);
      this._noiseBurst(0.65, 6200, 400, 0.48, 'highpass', 1.1, 0.92);
    } else {
      // Malakor: Rising void tension + 4 thunderous obelisk slams + apocalyptic sovereign bell
      this._tone('sawtooth', 55, 110, 1.4, 0.18, 'sfx', 0, true);
      [0.2, 0.5, 0.8, 1.1].forEach((d, i) => {
        this._tone('sine', 160 + i * 18, 28, 0.45, 0.58, 'sfx', d, true);
        this._noiseBurst(0.28, 1800, 140, 0.46, 'lowpass', 1.0, d);
      });
      this._warHorn(55.0, 2.3, 0.3, 1.35);
      this._cathedralBell(98.0, 0.34, 1.4, 3.0);
    }
  }

  playBossSlamImpact() {
    this._tone('sine', 175, 28, 0.62, 0.72, 'sfx', 0, true);
    this._noiseBurst(0.45, 1600, 95, 0.55, 'lowpass', 0.8);
    this._cathedralBell(146.83, 0.16, 0.02, 1.4);
  }

  playSlash(comboIdx = 0) {
    const pitch = [1.0, 1.18, 1.46][comboIdx % 3] * (0.97 + Math.random() * 0.06);
    this._noiseBurst(0.2, 3400 * pitch, 480 * pitch, 0.46, 'bandpass', 1.4);
    this._tone('sawtooth', 360 * pitch, 95 * pitch, 0.18, 0.24, 'sfx', 0, true);
    this._tone('sine', 145, 38, 0.18, 0.34);
    this._tone('triangle', 1080 * pitch, 1760 * pitch, 0.2, 0.18, 'sfx', 0.01);
  }

  playChargePull() {
    this._tone('sawtooth', 90, 520, 0.44, 0.22, 'sfx', 0, true);
    this._noiseBurst(0.45, 180, 2400, 0.28, 'bandpass', 2.4);
  }

  playCrimsonLance() {
    this.duckMusic(0.65, 0.2);
    this._noiseBurst(0.55, 5200, 120, 0.62, 'lowpass', 0.9);
    this._tone('sine', 220, 32, 0.72, 0.68, 'sfx', 0, true);
    this._tone('sawtooth', 620, 98, 0.42, 0.32, 'sfx', 0, true);
    this._cathedralBell(220, 0.18, 0.02, 1.1);
  }

  playSanctum() {
    [293.66, 440.0, 587.33, 880.0, 1174.66].forEach((f, i) => {
      this._tone('triangle', f, f * 1.004, 1.15, 0.16, 'sfx', i * 0.055);
      this._tone('sine', f * 2, f * 2, 0.8, 0.08, 'sfx', i * 0.055 + 0.02);
    });
    this._tone('sine', 146.83, 293.66, 0.75, 0.28);
  }

  playFinaleCharge() {
    this.duckMusic(1.8, 0.12);
    this._warHorn(73.42, 1.45, 0.25, 0);
    this._noiseBurst(1.0, 260, 4400, 0.28, 'bandpass', 2.1);
  }

  playFinaleSwordSpawn(idx) {
    const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
    const f = scale[idx % scale.length];
    this._tone('triangle', f, f * 1.01, 0.38, 0.18);
    this._noiseBurst(0.08, 5200, 1800, 0.14, 'highpass', 1.4);
  }

  playFinaleImpact() {
    this.duckMusic(1.5, 0.1);
    this._tone('sine', 180, 24, 1.65, 0.82, 'sfx', 0, true);
    this._noiseBurst(1.25, 4800, 80, 0.72, 'lowpass', 0.8);
    this._cathedralBell(146.83, 0.34, 0.02, 2.8);
    this._warHorn(146.83, 1.5, 0.24, 0.05);
  }

  playTelegraph(beatIndex = 0, type = 'parry') {
    const base = type === 'dodge' ? 620 : type === 'jump' ? 520 : type === 'strike' ? 920 : 780;
    const f = base * Math.pow(1.1, beatIndex);
    this._tone(type === 'dodge' ? 'triangle' : 'sine', f, f * (type === 'jump' ? 1.85 : 1.38), 0.16, 0.2);
    this._tone('triangle', f * 1.95, f * 1.7, 0.12, 0.1);
  }

  playFeintTick() {
    this._tone('square', 340, 180, 0.09, 0.18, 'sfx', 0, true);
    this._tone('sine', 960, 480, 0.11, 0.14, 'sfx', 0.02);
  }

  playDodge(isPerfect = true) {
    this.duckMusic(0.32, 0.4);
    this._noiseBurst(0.24, 3800, 420, isPerfect ? 0.52 : 0.34, 'bandpass', 1.8);
    this._tone('triangle', isPerfect ? 520 : 380, isPerfect ? 980 : 620, 0.22, 0.22);
    if (isPerfect) this._tone('sine', 1320, 1980, 0.26, 0.14, 'sfx', 0.03);
  }

  playJump(isPerfect = true) {
    this.duckMusic(0.32, 0.4);
    this._tone('sine', 190, isPerfect ? 680 : 520, 0.26, 0.34);
    this._noiseBurst(0.18, 900, 3200, 0.28, 'highpass', 1.2);
    if (isPerfect) this._tone('triangle', 880, 1320, 0.22, 0.16, 'sfx', 0.04);
  }

  playStrikeBoost(isPerfect = true) {
    this._tone('triangle', isPerfect ? 1174.66 : 880, isPerfect ? 1760 : 1046.5, 0.18, 0.24);
    if (isPerfect) this._tone('sine', 2349.3, 2637, 0.22, 0.16, 'sfx', 0.02);
  }

  playLyraDuo() {
    this.duckMusic(0.95, 0.18);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone('triangle', f, f * 1.01, 0.55, 0.16, 'sfx', i * 0.045);
      this._tone('sine', f * 2, f * 2, 0.42, 0.08, 'sfx', i * 0.045);
    });
    this._noiseBurst(0.32, 4200, 1200, 0.34, 'bandpass', 1.5, 0.06);
  }

  playSigilShatter(isHymn = false) {
    const base = isHymn ? 880 : 620;
    this._noiseBurst(0.28, 6800, 900, 0.42, 'highpass', 1.4);
    [1, 1.25, 1.5, 2.0].forEach((m, i) => {
      this._tone('triangle', base * m, base * m * (isHymn ? 1.03 : 0.85), 0.34, 0.16, 'sfx', i * 0.03);
    });
  }

  playInterrupt() {
    this.duckMusic(1.1, 0.12);
    this._tone('sine', 240, 28, 0.85, 0.72, 'sfx', 0, true);
    this._cathedralBell(220, 0.26, 0.02, 1.9);
    this._noiseBurst(0.45, 5800, 260, 0.56, 'bandpass', 1.2);
  }

  playChannelStart() {
    this._tone('sawtooth', 110, 220, 0.85, 0.16, 'sfx', 0, true);
    this._cathedralBell(146.83, 0.2, 0.04, 1.8);
  }

  playRelicPick() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this._tone('triangle', f, f, 0.45, 0.18, 'ui', i * 0.055);
    });
  }

  // Brutal, dopamine-soaked PARRY CLANG!
  playParry(isPerfect = true, streak = 1) {
    const mult = Math.pow(1.065, Math.min(streak, 10));
    this.duckMusic(isPerfect ? 0.6 : 0.28, isPerfect ? 0.14 : 0.45);
    if (isPerfect) {
      // Chest-thumping sub drop
      this._tone('sine', 210, 32, 0.52, 0.74, 'sfx', 0, true);
      // Overdriven steel clash + shimmering metallic ring harmonics
      [587.33, 1174.66, 1760, 2489, 3520].forEach((f, i) => {
        this._tone(i < 2 ? 'sawtooth' : 'sine', f * mult, f * mult * 0.985, 0.92 - i * 0.09, 0.24 / (i * 0.48 + 1), 'sfx', 0, i < 2);
      });
      this._noiseBurst(0.22, 6800, 900, 0.62, 'highpass', 1.0);
    } else {
      this._tone('sine', 160, 48, 0.26, 0.42, 'sfx', 0, true);
      this._tone('triangle', 460 * mult, 340 * mult, 0.34, 0.24, 'sfx', 0, true);
      this._noiseBurst(0.14, 3000, 620, 0.34, 'bandpass', 1.5);
    }
  }

  playRiposte() {
    this.duckMusic(0.8, 0.12);
    this._noiseBurst(0.32, 6200, 360, 0.62, 'bandpass', 1.2);
    this._tone('sine', 260, 34, 0.78, 0.72, 'sfx', 0, true);
    this._cathedralBell(293.66, 0.24, 0.02, 1.8);
    [587.33, 880, 1174.66, 1760].forEach((f, i) => {
      this._tone('sawtooth', f, f * 1.02, 0.55, 0.13, 'sfx', i * 0.022, true);
    });
  }

  playBossHit() {
    this._tone('sine', 165, 28, 0.42, 0.62, 'sfx', 0, true);
    this._noiseBurst(0.32, 1200, 110, 0.56, 'lowpass', 0.8);
    this._tone('sawtooth', 160, 52, 0.28, 0.26, 'sfx', 0, true);
  }

  playBossHeavyWhoosh(low = false) {
    this._noiseBurst(0.34, low ? 820 : 1850, low ? 150 : 260, 0.48, 'bandpass', 1.0);
    this._tone('sawtooth', low ? 120 : 240, 48, 0.34, 0.24, 'sfx', 0, true);
  }

  playPoiseBreak() {
    this.duckMusic(1.3, 0.12);
    this._tone('sine', 190, 26, 1.15, 0.76, 'sfx', 0, true);
    this._noiseBurst(0.68, 7200, 620, 0.6, 'highpass', 1.1);
    this._cathedralBell(196.0, 0.28, 0.04, 2.2);
    [1046.5, 1396.9, 1760, 2349.3].forEach((f, i) => {
      this._tone('triangle', f, f * 0.86, 0.62, 0.16, 'sfx', i * 0.03);
    });
  }

  playPhaseShift() {
    this.duckMusic(1.4, 0.1);
    this._warHorn(98.0, 1.85, 0.28, 0);
    this._tone('sine', 120, 28, 1.45, 0.72, 'sfx', 0, true);
    this._cathedralBell(146.83, 0.26, 0.2, 2.4);
  }

  playVictory() {
    this.duckMusic(2.0, 0.22);
    this._cathedralBell(293.66, 0.28, 0, 3.0);
    [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      this._tone('triangle', f, f, 2.1, 0.16, 'sfx', i * 0.09);
      this._tone('sine', f * 0.5, f * 0.5, 1.8, 0.12, 'sfx', i * 0.09);
    });
  }

  playDefeat() {
    this.duckMusic(1.6, 0.22);
    this._cathedralBell(110.0, 0.28, 0, 3.0);
    [293.66, 261.63, 220.0, 174.61, 146.83].forEach((f, i) => {
      this._tone('sawtooth', f, f * 0.96, 1.35, 0.11, 'sfx', i * 0.18);
    });
  }

  dispose() {
    if (this._musicTimer) clearTimeout(this._musicTimer);
    if (this.ctx) this.ctx.close().catch(() => {});
  }
}
