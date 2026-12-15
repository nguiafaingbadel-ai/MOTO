export class MotoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private trafficOsc: OscillatorNode | null = null;
  private trafficFilter: BiquadFilterNode | null = null;
  private trafficGain: GainNode | null = null;

  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private muted = false;
  private initialized = false;
  private lastBlinkerTick = 0;
  private radioTimer: number | null = null;
  private radioStep = 0;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.42;
    masterGain.connect(ctx.destination);

    // Player 4-stroke single cylinder motorcycle voice
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;
    engineFilter.Q.value = 3.2;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.08;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 28;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 56;

    osc1.connect(engineFilter);
    osc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    osc1.start();
    osc2.start();

    // Spatialized passing traffic diesel/petrol rumble
    const trafficFilter = ctx.createBiquadFilter();
    trafficFilter.type = 'lowpass';
    trafficFilter.frequency.value = 180;
    const trafficGain = ctx.createGain();
    trafficGain.gain.value = 0;
    const trafficOsc = ctx.createOscillator();
    trafficOsc.type = 'sawtooth';
    trafficOsc.frequency.value = 46;
    trafficOsc.connect(trafficFilter);
    trafficFilter.connect(trafficGain);
    trafficGain.connect(masterGain);
    trafficOsc.start();

    // Dual-tone motorcycle horn
    const hornGain = ctx.createGain();
    hornGain.gain.value = 0;

    const hornOsc1 = ctx.createOscillator();
    hornOsc1.type = 'sawtooth';
    hornOsc1.frequency.value = 420;

    const hornOsc2 = ctx.createOscillator();
    hornOsc2.type = 'square';
    hornOsc2.frequency.value = 525;

    const hornFilter = ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.value = 1800;

    hornOsc1.connect(hornFilter);
    hornOsc2.connect(hornFilter);
    hornFilter.connect(hornGain);
    hornGain.connect(masterGain);

    hornOsc1.start();
    hornOsc2.start();

    // Continuous heavy rain & wind ambience loop
    const rainBufSize = ctx.sampleRate * 2;
    const rainBuf = ctx.createBuffer(1, rainBufSize, ctx.sampleRate);
    const rainData = rainBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < rainBufSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      rainData[i] = white * 0.45 + lastOut * 1.8;
    }
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = rainBuf;
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1100;
    rainFilter.Q.value = 0.55;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);
    rainSource.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;
    this.trafficOsc = trafficOsc;
    this.trafficFilter = trafficFilter;
    this.trafficGain = trafficGain;
    this.hornOsc1 = hornOsc1;
    this.hornOsc2 = hornOsc2;
    this.hornGain = hornGain;
    this.rainSource = rainSource;
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;
    this.initialized = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
  }

  public updateEngine(
    rpm: number,
    throttle: number,
    hornActive: boolean,
    isOnFoot: boolean,
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineOsc1 ||
      !this.engineOsc2 ||
      !this.engineFilter ||
      !this.engineGain ||
      !this.hornGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const baseFreq = Math.max(22, (rpm / 60) * 0.55);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.04);

    const cutoff = 200 + (rpm / 9500) * 1400 + throttle * 450;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const vol = isOnFoot ? 0.02 : 0.09 + (rpm / 10000) * 0.13 + throttle * 0.09;
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);

    if (this.hornOsc1 && this.hornOsc2) {
      this.hornGain.gain.setTargetAtTime(hornActive && !isOnFoot ? 0.22 : 0, now, 0.02);
    }
  }

  public updateTrafficRumble(nearestDist: number, nearestSpeed: number, isBus: boolean): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.trafficOsc ||
      !this.trafficFilter ||
      !this.trafficGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (nearestDist > 36) {
      this.trafficGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const prox = Math.max(0, 1 - nearestDist / 36);
    const freq = (isBus ? 34 : 52) + nearestSpeed * 1.4;
    this.trafficOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.trafficFilter.frequency.setTargetAtTime(160 + prox * 260, now, 0.08);
    this.trafficGain.gain.setTargetAtTime(prox * prox * (isBus ? 0.16 : 0.09), now, 0.08);
  }

  public updateRainAmbience(rainIntensity: number): void {
    if (!this.initialized || !this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    const targetVol = this.muted ? 0 : rainIntensity * 0.34;
    this.rainGain.gain.setTargetAtTime(targetVol, now, 0.15);
    this.rainFilter.frequency.setTargetAtTime(850 + rainIntensity * 750, now, 0.2);
  }

  public playTrafficHorn(isBus: boolean, distance: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    if (distance > 48) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.03, 0.18 * (1 - distance / 48));

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(isBus ? 215 : 370, now);
    osc2.frequency.setValueAtTime(isBus ? 268 : 465, now);

    const dur = isBus ? 0.42 : 0.22;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  public playRepairWrench(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.25, 0.55].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now + offset);
      osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.08);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  public playGearShift(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSuspensionThud(intensity = 0.6): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    g.gain.setValueAtTime(Math.min(0.45, 0.22 * intensity), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSplash(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.22;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  }

  public playBlinkerRelay(active: boolean): void {
    if (!active || !this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBlinkerTick < 420) return;
    this.lastBlinkerTick = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playCashChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      g.gain.setValueAtTime(0.18, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });
  }

  public playPunchImpact(blocked: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = blocked ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(blocked ? 240 : 150, now);
    osc.frequency.exponentialRampToValueAtTime(blocked ? 90 : 38, now + 0.12);
    g.gain.setValueAtTime(blocked ? 0.16 : 0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBrawlKo(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(0.18, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  }

  public playPoliceWhistle(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, now);
    osc.frequency.setValueAtTime(2880, now + 0.08);
    osc.frequency.setValueAtTime(2650, now + 0.16);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public setRadioEnabled(enabled: boolean): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (!enabled) return;
    this.init();
    const bassNotes = [110, 110, 146.83, 130.81, 164.81, 146.83, 130.81, 98];
    const leadNotes = [440, 0, 523.25, 587.33, 0, 659.25, 587.33, 523.25];
    this.radioTimer = window.setInterval(() => {
      if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
      const now = this.ctx.currentTime;
      const idx = this.radioStep % bassNotes.length;
      this.radioStep++;

      // Warm Makossa guitar/bass pulse
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassNotes[idx], now);
      bGain.gain.setValueAtTime(0.09, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      bOsc.connect(bGain);
      bGain.connect(this.masterGain);
      bOsc.start(now);
      bOsc.stop(now + 0.19);

      const lead = leadNotes[idx];
      if (lead > 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'sine';
        lOsc.frequency.setValueAtTime(lead, now);
        lGain.gain.setValueAtTime(0.055, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        lOsc.connect(lGain);
        lGain.connect(this.masterGain);
        lOsc.start(now);
        lOsc.stop(now + 0.15);
      }
    }, 210);
  }

  public playThunder(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 1.6);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (this.ctx.sampleRate * 0.55));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(175, now);
    filter.frequency.exponentialRampToValueAtTime(52, now + 1.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  }

  public playCarWashSpray(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.65);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  }

  public playFoodRefresh(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.13, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.18);
    });
  }

  public dispose(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    try {
      this.rainSource?.stop();
    } catch {
      // Ignore already stopped
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
