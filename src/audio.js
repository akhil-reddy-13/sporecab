// Synthesised SFX + an original chiptune soundtrack, all WebAudio.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const freq = (n) => 440 * Math.pow(2, (n - 69) / 12);
function midi(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  return NOTE[m[1]] + (+m[2] + 1) * 12;
}
const CHORD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus: [0, 5, 7], dim: [0, 3, 6], add9: [0, 4, 7, 14] };
function chord(name, oct = 3) {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  const root = NOTE[m[1]] + (oct + 1) * 12;
  return (CHORD[m[2]] || CHORD['']).map((i) => root + i);
}

// ------------------------------------------------------------ songs (original)
// Each bar is 16 sixteenth-steps. Lead tokens: note, '.' rest, '-' hold.
// Bass tokens: R root, F fifth, O octave, '.' rest. Drums: k kick, s snare, h hat, o open hat.
const SONGS = {
  title: {
    bpm: 84, lead: 'bell', sections: [
      {
        chords: ['Dm7', 'G', 'Dm7', 'G', 'Fmaj7', 'C', 'Am7', 'G'],
        bass: ['R - - - - - - - F - - - - - - -'],
        drums: ['. . . . . . . . . . . . . . . .'],
        pad: true,
        lead: [
          'D5 . . F5 . . A5 . . G5 . . F5 . E5 .',
          'D5 - - - - - B4 . . D5 . . G5 - - .',
          'A5 . . G5 . . F5 . . E5 . . F5 - - .',
          'D5 - - - - - - - . . . . . . . .',
          'C5 . . F5 . . A5 . . C6 . . A5 - - .',
          'G5 . . E5 . . C5 . . E5 . . G5 - - .',
          'A5 . . E5 . . C5 . . A4 . . C5 . E5 .',
          'D5 - - - - - - - B4 - - - . . . .',
        ],
      },
      {
        chords: ['Dm7', 'G', 'Dm7', 'G', 'Bb', 'F', 'C', 'C'],
        bass: ['R - - - - - - - R - - - O - - -'],
        drums: ['k . . . . . h . . . k . . . h .'],
        pad: true, arp: true,
        lead: [
          'F5 - - - E5 - D5 - - - . . A4 - - -',
          'B4 - - - D5 - G5 - - - . . . . . .',
          'F5 - - - G5 - A5 - - - C6 - A5 - - -',
          'G5 - - - - - - - . . . . . . . .',
          'D6 - - - C6 - Bb5 - - - A5 - F5 - - -',
          'A5 - - - G5 - F5 - - - C5 - - - . .',
          'E5 - - - G5 - C6 - - - Bb5 - A5 - G5 -',
          'E5 - - - - - - - . . . . . . . .',
        ],
      },
    ],
  },
  cave: {
    bpm: 116, lead: 'square', sections: [
      {
        chords: ['Am', 'F', 'C', 'G'],
        bass: ['R . . R . . R . R . . R . R O .'],
        drums: ['k . h . s . h . k . h k s . h h'],
      },
      {
        chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'E'],
        bass: ['R . . R . . R . R . . R . R O .'],
        drums: ['k . h . s . h . k . h k s . h h', 'k . h . s . h . k . h k s . o .'],
        arp: true,
        lead: [
          'A4 . C5 . E5 - D5 C5 . . A4 . G4 A4 . .',
          'F4 . A4 . C5 - D5 . C5 . A4 . F4 . . .',
          'E4 . G4 . C5 - E5 . D5 . C5 . G4 . . .',
          'D5 - - . B4 . G4 . A4 . B4 . D5 . . .',
          'E5 - . E5 D5 . C5 . D5 - E5 . A4 . . .',
          'F5 - . E5 D5 . C5 . A4 - . . C5 . D5 .',
          'E5 . . G5 E5 . D5 . C5 . . D5 E5 . . .',
          'D5 - - - B4 - - - G#4 - - - . . . .',
        ],
      },
      {
        chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'Esus', 'E'],
        bass: ['R . R . F . R . R . R . O . F .'],
        drums: ['k . h h s . h . k k h . s . h o'],
        arp: true, pad: true,
        lead: [
          'C6 - - . A5 . . F5 . . A5 . C6 . . .',
          'B5 - - . G5 . . D5 . . G5 . B5 . . .',
          'G5 - . E5 . . B4 . E5 . . G5 . B5 . .',
          'A5 - - - - - . . E5 . . . C5 . . .',
          'A5 . C6 . A5 . F5 . A5 . C6 . F6 - - .',
          'D6 . B5 . G5 . D5 . G5 . B5 . D6 - - .',
          'E6 - - - - - - - D6 - - - B5 - - -',
          'G#5 - - - - - - - . . . . . . . .',
        ],
      },
    ],
  },
  deep: {
    bpm: 100, lead: 'square', sections: [
      {
        chords: ['Em', 'C', 'Am', 'B7'],
        bass: ['R . R R . R . R R . R R . R O .'],
        drums: ['k . . h . . s . . h k . s . h .'],
        pad: true,
      },
      {
        chords: ['Em', 'C', 'Am', 'B7', 'Em', 'C', 'Am', 'B7'],
        bass: ['R . R R . R . R R . R R . R O .'],
        drums: ['k . . h . . s . . h k . s . h .', 'k . . h . . s . k h k . s s s s'],
        pad: true, arp: true,
        lead: [
          'E5 . . . G5 . F#5 . E5 . . . B4 . . .',
          'C5 . . . E5 . D5 . C5 . . . G4 . . .',
          'A4 . C5 . E5 . A5 . G5 . E5 . C5 . . .',
          'B4 - - - D#5 - - - F#5 - - - B5 - . .',
          'G5 . . . B5 . A5 . G5 . . . E5 . . .',
          'E5 . . . G5 . F#5 . E5 . . . C5 . . .',
          'C5 . E5 . A5 . C6 . B5 . A5 . E5 . . .',
          'F#5 - - - - - D#5 - - - B4 - - - . .',
        ],
      },
    ],
  },
  drive: {
    bpm: 132, lead: 'square', sections: [
      {
        chords: ['Dm', 'Bb', 'C', 'A'],
        bass: ['R R O R R R O R R R O R R O R O'],
        drums: ['k . h . s . h k k . h . s . h h'],
        arp: true,
      },
      {
        chords: ['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A7'],
        bass: ['R R O R R R O R R R O R R O R O'],
        drums: ['k . h . s . h k k . h . s . h h', 'k . h . s . h k k . s . s s s s'],
        arp: true,
        lead: [
          'D5 . D5 . F5 . A5 . G5 . F5 . E5 . D5 .',
          'D5 - - . C5 . Bb4 . A4 - - - F4 . . .',
          'G4 . A4 . C5 . E5 . G5 . E5 . C5 . A4 .',
          'C#5 - - - E5 - - - A5 - - - . . . .',
          'F5 . F5 . A5 . D6 . C6 . A5 . F5 . D5 .',
          'F5 - - . E5 . D5 . F5 - - - D5 . . .',
          'Bb4 . D5 . G5 . Bb5 . A5 . G5 . F5 . E5 .',
          'E5 - - - C#5 - - - A4 - - - . . . .',
        ],
      },
    ],
  },
};

const JINGLES = {
  complete: { bpm: 150, notes: ['C5', 'E5', 'G5', 'C6', '.', 'G5', 'C6', '-', '-', '-'] },
  fail: { bpm: 120, notes: ['G4', '.', 'F#4', '.', 'F4', '.', 'E4', '-', '-', '-'] },
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.musicOn = true; this.sfxOn = true;
    this.song = null; this.want = null;
    this.thrustLevel = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.musicOn ? 0.32 : 0; this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfxOn ? 0.55 : 0; this.sfxBus.connect(this.master);
    // echo for bells / lead
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = 0.32;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dl = ctx.createGain(); dl.gain.value = 0.28;
    this.delay.connect(fb); fb.connect(this.delay); this.delay.connect(dl); dl.connect(this.musicBus);
    // noise buffer
    const len = ctx.sampleRate * 1.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const real = new Float32Array(32), imag = new Float32Array(32);
    for (let n = 1; n < 32; n++) imag[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25);
    this.pulse = ctx.createPeriodicWave(real, imag);
    // thrust loop
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 520; bp.Q.value = 0.7;
    this.thrustGain = ctx.createGain(); this.thrustGain.gain.value = 0;
    src.connect(bp); bp.connect(this.thrustGain); this.thrustGain.connect(this.sfxBus); src.start();
    this.thrustFilter = bp;
    this.timer = setInterval(() => this.schedule(), 25);
    if (this.want) this.play(this.want, true);
  }
  setMusic(on) { this.musicOn = on; if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.05); }
  setSfx(on) { this.sfxOn = on; if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.05); }
  setThrust(level) {
    if (!this.ctx) return;
    const v = Math.min(1, level) * 0.5;
    if (Math.abs(v - this.thrustLevel) < 0.01) return;
    this.thrustLevel = v;
    this.thrustGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    this.thrustFilter.frequency.setTargetAtTime(380 + v * 900, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------ music
  play(name, force = false) {
    this.want = name;
    if (!this.ctx) return;
    if (!force && this.song && this.song.name === name) return;
    const def = SONGS[name];
    if (!def) { this.song = null; return; }
    this.song = { name, def, step: 0, next: this.ctx.currentTime + 0.1 };
  }
  stopMusic() { this.song = null; this.want = null; }
  schedule() {
    const ctx = this.ctx, s = this.song;
    if (!s) return;
    const stepDur = 60 / s.def.bpm / 4;
    while (s.next < ctx.currentTime + 0.12) {
      this.playStep(s, s.step, s.next, stepDur);
      s.step++;
      s.next += stepDur;
    }
  }
  playStep(s, step, time, sd) {
    const secs = s.def.sections;
    const barsPer = secs.map((x) => (x.lead ? x.lead.length : x.chords.length) || 4);
    const totalBars = barsPer.reduce((a, b) => a + b, 0);
    let bar = Math.floor(step / 16) % totalBars, st = step % 16, si = 0;
    while (bar >= barsPer[si]) { bar -= barsPer[si]; si++; }
    const sec = secs[si];
    const ch = chord(sec.chords[bar % sec.chords.length], 2);
    // drums
    const dp = sec.drums[bar % sec.drums.length].split(' ')[st];
    if (dp && dp.includes('k')) this.kick(time);
    if (dp && dp.includes('s')) this.snare(time);
    if (dp && dp.includes('h')) this.hat(time, 0.04);
    if (dp && dp.includes('o')) this.hat(time, 0.2);
    // bass
    const bp = sec.bass[bar % sec.bass.length].split(' ');
    const bt = bp[st];
    if (bt && bt !== '.' && bt !== '-') {
      let len = 1; while (bp[st + len] === '-') len++;
      const n = bt === 'R' ? ch[0] : bt === 'F' ? ch[0] + 7 : ch[0] + 12;
      this.tone('triangle', freq(n), time, Math.max(sd * len * 0.92, 0.08), 0.5, this.musicBus, 0.005, 0.05);
    }
    // pad
    if (sec.pad && st === 0) for (const n of chord(sec.chords[bar % sec.chords.length], 3)) this.padNote(freq(n), time, sd * 16);
    // arp
    if (sec.arp && st % 2 === 0) {
      const tones = chord(sec.chords[bar % sec.chords.length], 4);
      const seq = [0, 1, 2, 1, 0, 1, 2, 3];
      const n = tones[seq[(st / 2) % seq.length] % tones.length];
      this.tone(this.pulse, freq(n), time, sd * 0.9, 0.075, this.musicBus, 0.003, 0.04);
    }
    // lead
    if (sec.lead) {
      const lp = sec.lead[bar].split(' ');
      const tok = lp[st];
      const m = tok && midi(tok);
      if (m) {
        let len = 1; while (lp[st + len] === '-') len++;
        if (s.def.lead === 'bell') this.bell(freq(m), time, sd * len);
        else this.leadNote(freq(m), time, sd * len * 0.95);
      }
    }
  }
  jingle(name) {
    if (!this.ctx) return;
    const j = JINGLES[name];
    const sd = 60 / j.bpm / 2;
    let t = this.ctx.currentTime + 0.05;
    const prev = this.song; this.song = null;
    j.notes.forEach((n, i) => {
      const m = midi(n);
      if (m) {
        let len = 1; while (j.notes[i + len] === '-') len++;
        this.leadNote(freq(m), t + i * sd, sd * len * 0.95, this.sfxBus, 0.18);
        this.leadNote(freq(m - 12), t + i * sd, sd * len * 0.95, this.sfxBus, 0.1);
      }
    });
    setTimeout(() => { if (!this.song && prev && this.want === prev.name) this.play(prev.name, true); }, j.notes.length * sd * 1000 + 600);
  }

  // ------------------------------------------------------------ instruments
  tone(type, f, t, dur, vol, bus, a = 0.01, r = 0.08) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, dur - r));
    g.gain.linearRampToValueAtTime(0, t + dur + 0.01);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  leadNote(f, t, dur, bus = this.musicBus, vol = 0.12) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = f;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 5.5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setTargetAtTime(vol * 0.6, t + 0.05, 0.1);
    g.gain.setValueAtTime(vol * 0.6, t + Math.max(0.02, dur - 0.04));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(lp); lp.connect(g); g.connect(bus);
    if (bus === this.musicBus) g.connect(this.delay);
    o.start(t); o.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  bell(f, t, dur) {
    const ctx = this.ctx;
    for (const [mul, vol] of [[1, 0.22], [2, 0.07], [3.01, 0.03]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mul;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(0.6, dur * 1.6));
      o.connect(g); g.connect(this.musicBus); g.connect(this.delay);
      o.start(t); o.stop(t + Math.max(0.6, dur * 1.6) + 0.05);
    }
  }
  padNote(f, t, dur) {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0, t + dur);
    lp.connect(g); g.connect(this.musicBus);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  kick(t) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.22);
  }
  noiseHit(t, dur, type, f, vol, bus = this.musicBus, q = 1) {
    const ctx = this.ctx, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(bus);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
    return { fl, g };
  }
  snare(t) { this.noiseHit(t, 0.14, 'bandpass', 1900, 0.4); this.tone('triangle', 190, t, 0.06, 0.25, this.musicBus, 0.002, 0.04); }
  hat(t, dur) { this.noiseHit(t, dur, 'highpass', 7500, 0.16); }

  // ------------------------------------------------------------ sfx
  sfx(name) {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime + 0.005, B = this.sfxBus;
    const sweep = (type, f0, f1, dur, vol) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(B); o.start(t); o.stop(t + dur + 0.02);
    };
    switch (name) {
      case 'coin':
        this.tone('square', 988, t, 0.06, 0.12, B, 0.002, 0.02);
        this.tone('square', 1319, t + 0.06, 0.12, 0.12, B, 0.002, 0.08); break;
      case 'pickup':
        sweep('sine', 500, 1100, 0.12, 0.3);
        setTimeout(() => this.ctx && this.tone('sine', 1300, this.ctx.currentTime, 0.1, 0.2, B, 0.005, 0.06), 110); break;
      case 'deliver':
        ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => this.tone('square', freq(midi(n)), t + i * 0.07, 0.09, 0.1, B, 0.002, 0.05)); break;
      case 'hey':
        sweep('triangle', 700, 1200, 0.09, 0.22);
        setTimeout(() => this.ctx && (() => { const tt = this.ctx.currentTime; const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1250, tt); o.frequency.exponentialRampToValueAtTime(800, tt + 0.14); g.gain.setValueAtTime(0.22, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.15); o.connect(g); g.connect(B); o.start(tt); o.stop(tt + 0.16); })(), 100); break;
      case 'land': this.noiseHit(t, 0.12, 'lowpass', 400, 0.5, B); this.tone('sine', 90, t, 0.08, 0.3, B, 0.002, 0.06); break;
      case 'crash':
        this.noiseHit(t, 0.7, 'lowpass', 1200, 0.9, B);
        sweep('sawtooth', 220, 30, 0.5, 0.35); break;
      case 'respawn': ['G5', 'D6', 'G6'].forEach((n, i) => this.tone('sine', freq(midi(n)), t + i * 0.06, 0.1, 0.15, B)); break;
      case 'shoot': sweep('square', 600, 120, 0.15, 0.12); break;
      case 'key': ['E6', 'B6', 'E7'].forEach((n, i) => this.tone('sine', freq(midi(n)), t + i * 0.05, 0.25, 0.14, B)); break;
      case 'door': this.noiseHit(t, 0.5, 'bandpass', 600, 0.4, B, 4); sweep('sine', 200, 600, 0.4, 0.2); break;
      case 'join': ['C5', 'G5', 'C6'].forEach((n, i) => this.tone('triangle', freq(midi(n)), t + i * 0.05, 0.12, 0.18, B)); break;
      case 'click': this.tone('square', 1500, t, 0.03, 0.08, B, 0.001, 0.02); break;
      case 'buy': ['A5', 'C#6', 'E6', 'A6'].forEach((n, i) => this.tone('square', freq(midi(n)), t + i * 0.05, 0.08, 0.1, B)); break;
      case 'deny': this.tone('square', 160, t, 0.15, 0.15, B); break;
      case 'lowfuel': this.tone('square', 880, t, 0.07, 0.08, B); this.tone('square', 660, t + 0.1, 0.07, 0.08, B); break;
      case 'complete': this.jingle('complete'); break;
      case 'fail': this.jingle('fail'); break;
    }
  }
}
