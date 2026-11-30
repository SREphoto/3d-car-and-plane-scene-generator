export class MusicEngine {
  constructor() {
    this.audio = typeof Audio !== 'undefined' ? new Audio() : null;
    if (this.audio) {
      this.audio.crossOrigin = 'anonymous';
      this.audio.preload = 'metadata';
    }

    this.ctx = null;
    this.analyser = null;
    this.gainNode = null;
    this.streamDestination = null;
    this.freqData = new Uint8Array(256);
    this.displayBars = new Uint8Array(32);

    this.isPlaying = false;
    this.volume = 0.8;
    this.beatSyncEnabled = true;
    this.musicReactiveEnabled = true;
    this.reactivitySensitivity = 1.0;
    this.reactivitySmoothing = 0.72;

    this.prevBassEnergy = 0;
    this.prevSubBass = 0;
    this.beatImpulse = 0;
    this.lastBeatTimeMs = 0;
    this.smoothedBands = {
      subBass: 0,
      lowMid: 0,
      mid: 0,
      treble: 0,
    };

    this.onStateChange = null;
    this.onTrackEnded = null;

    if (this.audio) {
      this.audio.addEventListener('play', () => {
        this.isPlaying = true;
        this._emit();
      });
      this.audio.addEventListener('pause', () => {
        this.isPlaying = false;
        this._emit();
      });
      this.audio.addEventListener('timeupdate', () => this._emit());
      this.audio.addEventListener('loadedmetadata', () => this._emit());
      this.audio.addEventListener('ended', () => {
        this.isPlaying = false;
        this._emit();
        if (this.onTrackEnded) this.onTrackEnded();
      });
    }
  }

  _ensureContext() {
    if (!this.audio || typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    const source = this.ctx.createMediaElementSource(this.audio);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.74;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = this.volume;

    this.streamDestination = this.ctx.createMediaStreamDestination();

    source.connect(this.analyser);
    this.analyser.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);
    this.gainNode.connect(this.streamDestination);
  }

  _emit() {
    if (this.onStateChange && this.audio) {
      this.onStateChange({
        isPlaying: this.isPlaying,
        currentTime: this.audio.currentTime || 0,
        duration: this.audio.duration || 0,
        volume: this.volume,
      });
    }
  }

  async loadAndPlay(url, autoPlay = true) {
    if (!this.audio || !url) return;
    try {
      this._ensureContext();
      if (/^(blob:|data:)/i.test(url)) {
        this.audio.removeAttribute('crossOrigin');
      } else {
        this.audio.crossOrigin = 'anonymous';
      }
      this.audio.src = url;
      this.audio.load();
      if (autoPlay) {
        await this.audio.play();
      }
    } catch (err) {
      console.warn('Audio playback awaits user gesture:', err);
    }
  }

  async togglePlay() {
    if (!this.audio) return;
    this._ensureContext();
    if (this.audio.paused) {
      await this.audio.play();
    } else {
      this.audio.pause();
    }
  }

  seek(timeSec) {
    if (this.audio && Number.isFinite(timeSec)) {
      this.audio.currentTime = timeSec;
      this._emit();
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.gainNode) {
      this.gainNode.gain.value = this.volume;
    } else if (this.audio) {
      this.audio.volume = this.volume;
    }
    this._emit();
  }

  getAudioStreamTrack() {
    this._ensureContext();
    if (!this.streamDestination) return null;
    const tracks = this.streamDestination.stream.getAudioTracks();
    return tracks.length > 0 ? tracks[0] : null;
  }

  _bandAverage(freqData, startBin, endBin) {
    const len = freqData?.length || 0;
    if (len === 0) return 0;
    const s = Math.max(0, Math.min(len - 1, startBin));
    const e = Math.max(s, Math.min(len - 1, endBin));
    let sum = 0;
    for (let i = s; i <= e; i++) {
      sum += freqData[i];
    }
    return sum / ((e - s + 1) * 255);
  }

  /**
   * Pure 4-band perceptual FFT analyzer + transient beat detector.
   * Safe to invoke directly in unit tests with synthetic Uint8Array frequency buffers.
   */
  analyzeFrequencyBins(
    freqData,
    dt = 0.016,
    nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  ) {
    const sensitivity = Math.max(0.1, Math.min(2.5, this.reactivitySensitivity ?? 1.0));
    const smoothBase = Math.max(0, Math.min(0.94, this.reactivitySmoothing ?? 0.72));
    const displayBars = this.displayBars instanceof Uint8Array ? this.displayBars : new Uint8Array(32);
    const smoothed = this.smoothedBands || { subBass: 0, lowMid: 0, mid: 0, treble: 0 };

    if (!freqData || freqData.length === 0) {
      displayBars.fill(0);
      return {
        bars: displayBars,
        subBass: 0,
        lowMid: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        bassPulse: 0,
        beatImpulse: 0,
        isBeatHit: false,
      };
    }

    const rawSubBass = this._bandAverage(freqData, 1, 3);
    const rawLowMid = this._bandAverage(freqData, 4, 10);
    const rawMid = this._bandAverage(freqData, 11, 36);
    const rawTreble = this._bandAverage(freqData, 37, 120);

    const targetSub = Math.min(1.5, rawSubBass * sensitivity);
    const targetLowMid = Math.min(1.5, rawLowMid * sensitivity);
    const targetMid = Math.min(1.5, rawMid * sensitivity);
    const targetTreble = Math.min(1.5, rawTreble * sensitivity);

    const frameFactor = Math.max(0.25, Math.min(3.0, (dt || 0.016) / 0.016));
    const releaseAlpha = 1 - Math.pow(smoothBase, frameFactor);
    const attackAlpha = Math.min(1.0, Math.max(0.58, releaseAlpha * 2.2));

    smoothed.subBass += (targetSub - smoothed.subBass) * (targetSub > smoothed.subBass ? attackAlpha : releaseAlpha);
    smoothed.lowMid += (targetLowMid - smoothed.lowMid) * (targetLowMid > smoothed.lowMid ? attackAlpha : releaseAlpha);
    smoothed.mid += (targetMid - smoothed.mid) * (targetMid > smoothed.mid ? attackAlpha : releaseAlpha);
    smoothed.treble += (targetTreble - smoothed.treble) * (targetTreble > smoothed.treble ? attackAlpha : releaseAlpha);

    const subBass = smoothed.subBass;
    const lowMid = smoothed.lowMid;
    const mid = smoothed.mid;
    const treble = smoothed.treble;
    const energy = subBass * 0.38 + lowMid * 0.28 + mid * 0.22 + treble * 0.12;

    const prevSub = this.prevSubBass ?? 0;
    const delta = rawSubBass - prevSub;
    const activeBeat = this.beatSyncEnabled !== false || Boolean(this.musicReactiveEnabled);
    const lastBeatMs = this.lastBeatTimeMs ?? 0;
    const isBeatHit =
      activeBeat &&
      rawSubBass * sensitivity > 0.52 &&
      delta * sensitivity > 0.095 &&
      nowMs - lastBeatMs > 185;

    this.prevSubBass = rawSubBass * 0.72 + prevSub * 0.28;
    this.prevBassEnergy = this.prevSubBass;

    if (isBeatHit) {
      this.beatImpulse = 1.0;
      this.lastBeatTimeMs = nowMs;
    } else {
      const prevImpulse = this.beatImpulse ?? 0;
      this.beatImpulse = prevImpulse * Math.exp(-Math.max(0, dt) * 7.5);
    }

    // Perceptual log-spaced 32-bar aggregation across bins 1..180
    const maxBin = Math.min(180, freqData.length - 1);
    for (let b = 0; b < 32; b++) {
      const bStart = Math.max(1, Math.round(1 + Math.max(0, maxBin - 1) * Math.pow(b / 32, 1.85)));
      const bEnd = Math.max(bStart, Math.round(1 + Math.max(0, maxBin - 1) * Math.pow((b + 1) / 32, 1.85)));
      let peak = 0;
      let sum = 0;
      const count = bEnd - bStart + 1;
      for (let k = bStart; k <= bEnd; k++) {
        const v = freqData[k] || 0;
        if (v > peak) peak = v;
        sum += v;
      }
      const blended = peak * 0.7 + (sum / count) * 0.3;
      displayBars[b] = Math.min(255, Math.round(blended * sensitivity));
    }

    const bassPulse = activeBeat ? Math.pow(Math.min(1.5, subBass), 1.35) : 0;

    return {
      bars: displayBars,
      subBass,
      lowMid,
      mid,
      treble,
      energy,
      bassPulse,
      beatImpulse: this.beatImpulse,
      isBeatHit,
    };
  }

  /**
   * Samples FFT spectrum and detects bass transients for Beat-Sync lighting & reactive elements
   */
  sampleAudioFrame(dt = 0.016) {
    if (!this.analyser || !this.isPlaying) {
      this.displayBars.fill(0);
      this.prevSubBass = 0;
      this.beatImpulse = 0;
      this.smoothedBands.subBass = 0;
      this.smoothedBands.lowMid = 0;
      this.smoothedBands.mid = 0;
      this.smoothedBands.treble = 0;
      return {
        bars: this.displayBars,
        subBass: 0,
        lowMid: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        bassPulse: 0,
        beatImpulse: 0,
        isBeatHit: false,
      };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    return this.analyzeFrequencyBins(this.freqData, dt);
  }

  /**
   * Synthesizes a realistic low-frequency thunder clap when lightning strikes in Thunderstorm mode
   */
  playThunderRumble() {
    try {
      this._ensureContext();
      const duration = 2.6;
      const bufferSize = this.ctx.sampleRate * duration;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.exp(-i / (this.ctx.sampleRate * 0.75));
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(145, this.ctx.currentTime);

      const thunderGain = this.ctx.createGain();
      thunderGain.gain.setValueAtTime(0.45 * this.volume, this.ctx.currentTime);
      thunderGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(thunderGain);
      thunderGain.connect(this.ctx.destination);
      if (this.streamDestination) {
        thunderGain.connect(this.streamDestination);
      }
      noise.start();
    } catch {
      // Ignore if AudioContext not yet unlocked
    }
  }
}
