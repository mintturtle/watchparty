import type { MeshVoice } from '../data/voice';
import { diagnosticEvent, nextOperationId } from '../data/sessionLog';
import { clamp, distance, type Actor, type Pose } from './contracts';

export function spatialMix(listener: Pose, speaker: Actor, doorOpen: boolean) {
  const d = distance(listener, speaker);
  const sx = speaker.x - listener.x,
    sz = speaker.z - listener.z;
  const pan = d ? clamp((sx * Math.cos(listener.yaw) - sz * Math.sin(listener.yaw)) / d, -1, 1) * 0.86 : 0;
  let gain = speaker.view === 'classic' && listener.z < 0 ? 0.9 : clamp(1 - (d - 2) / 18, 0, 1) ** 1.35;
  let cutoff = 18000;
  if (listener.z < 0 !== speaker.z < 0) {
    const nearDoor = Math.abs(listener.x) < 3 && Math.abs(speaker.x) < 3;
    gain *= doorOpen && nearDoor ? 0.6 : 0;
    cutoff = 1200;
  }
  if (listener.z > 10.4 !== speaker.z > 10.4) {
    gain *= Math.abs(listener.x) < 3 && Math.abs(speaker.x) < 3 ? 0.55 : 0.02;
    cutoff = 1700;
  }
  return { gain, pan, cutoff };
}
type Channel = {
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  pan: StereoPannerNode;
  stream: MediaStream;
  volume: number;
};
type Cue = 'step' | 'scan' | 'purchase' | 'toss' | 'impact' | 'sip' | 'crunch' | 'door' | 'show' | 'phone';

/** A short-lived local mix from already-authorized remote audio tracks.
 * No recording, speech processing or microphone capture. */
export class CinemaAudio {
  private ctx?: AudioContext;
  private effects?: GainNode;
  private noise?: AudioBuffer;
  private channels = new Map<HTMLAudioElement, Channel>();
  private fallback = new Map<HTMLAudioElement, number>();
  private focus = false;
  private nextMix = 0;
  private denied = false;
  private closed = false;
  private lastStep = 0;
  private operation = 0;
  private since = 0;
  private lastState = '';
  private record(phase: string) {
    if (this.lastState === phase) return;
    this.lastState = phase;
    diagnosticEvent('cinema.audio', {
      operation: this.operation,
      phase,
      elapsedMs: Math.round(performance.now() - this.since),
    });
  }

  resume = () => {
    if (this.closed || this.denied || typeof AudioContext === 'undefined') return;
    try {
      if (!this.ctx) {
        this.operation = nextOperationId();
        this.since = performance.now();
        this.record('started');
        const c = new AudioContext();
        this.ctx = c;
        c.onstatechange = () => {
          if (!this.closed) this.record(c.state === 'running' ? 'active' : 'inactive');
        };
        this.effects = c.createGain();
        this.effects.gain.value = this.focus ? 0 : 0.38;
        this.effects.connect(c.destination);
        const noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.45), c.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noise = noise;
        if (c.state === 'running') this.record('active');
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => this.error());
    } catch {
      this.error();
    }
  };
  private error() {
    if (!this.denied) this.record('failed');
    this.denied = true;
  }
  private release(el: HTMLAudioElement) {
    const ch = this.channels.get(el);
    if (ch) {
      ch.source.disconnect();
      ch.gain.disconnect();
      ch.pan.disconnect();
      ch.filter.disconnect();
      el.volume = ch.volume;
      this.channels.delete(el);
    }
    const original = this.fallback.get(el);
    if (original !== undefined) {
      el.volume = original;
      this.fallback.delete(el);
    }
  }
  private releaseAll() {
    for (const el of this.channels.keys()) this.release(el);
    for (const el of this.fallback.keys()) this.release(el);
  }
  update(voice: MeshVoice | null, pose: Pose, actors: Actor[], focus: boolean, doorOpen: boolean) {
    const now = performance.now();
    if (focus === this.focus && now < this.nextMix) return;
    this.nextMix = now + 50;
    if (this.focus !== focus) {
      this.focus = focus;
      if (this.ctx) this.effects?.gain.setTargetAtTime(focus ? 0 : 0.38, this.ctx.currentTime, 0.015);
      this.record(focus ? 'focus' : 'active');
    }
    if (focus || !voice) {
      this.releaseAll();
      return;
    }
    const used = new Set<HTMLAudioElement>();
    voice.forEachRemoteAudio((id, el) => {
      const actor = actors.find(a => a.id === id);
      if (!actor || !el.srcObject || el.muted) {
        this.release(el);
        return;
      }
      used.add(el);
      const mix = spatialMix(pose, actor, doorOpen);
      const c = this.ctx;
      if (this.channels.get(el)?.stream !== el.srcObject && this.channels.has(el)) this.release(el);
      if (c?.state === 'running' && !this.denied && el.srcObject instanceof MediaStream) {
        try {
          let ch = this.channels.get(el);
          if (!ch) {
            this.release(el);
            const source = c.createMediaStreamSource(el.srcObject);
            const gain = c.createGain(),
              pan = c.createStereoPanner(),
              filter = c.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = mix.cutoff;
            gain.gain.value = mix.gain * el.volume;
            pan.pan.value = mix.pan;
            source.connect(filter).connect(pan).connect(gain).connect(c.destination);
            ch = { source, gain, pan, filter, stream: el.srcObject, volume: el.volume };
            this.channels.set(el, ch);
            el.volume = 0;
          }
          ch.gain.gain.setTargetAtTime(mix.gain * ch.volume, c.currentTime, 0.055);
          ch.pan.pan.setTargetAtTime(mix.pan, c.currentTime, 0.045);
          ch.filter.frequency.setTargetAtTime(mix.cutoff, c.currentTime, 0.05);
          return;
        } catch {
          this.error();
        }
      }
      if (this.channels.has(el)) this.release(el);
      if (!this.fallback.has(el)) this.fallback.set(el, el.volume);
      el.volume = clamp(mix.gain * this.fallback.get(el)!, 0, 1);
    });
    for (const el of this.channels.keys()) if (!used.has(el)) this.release(el);
    for (const el of this.fallback.keys()) if (!used.has(el)) this.release(el);
  }
  step(sprint: boolean) {
    if (performance.now() - this.lastStep < (sprint ? 245 : 410)) return;
    this.lastStep = performance.now();
    this.cue('step');
  }
  cue(name: Cue, strength = 1) {
    const c = this.ctx;
    if (this.focus || !c || !this.effects || c.state !== 'running') return;
    const time = c.currentTime;
    const params: Record<Cue, [number, number, number, number, boolean]> = {
      step: [180, 70, 0.115, 0.32, true],
      scan: [990, 1260, 0.11, 0.21, false],
      purchase: [1500, 1950, 0.18, 0.18, false],
      toss: [630, 2200, 0.19, 0.15, true],
      impact: [470, 95, 0.24, 0.62, true],
      sip: [940, 320, 0.29, 0.12, true],
      crunch: [6200, 2400, 0.18, 0.1, true],
      door: [160, 380, 0.39, 0.2, true],
      show: [610, 480, 0.46, 0.12, false],
      phone: [810, 960, 0.09, 0.13, false],
    };
    const [from, to, duration, level, noise] = params[name];
    const g = c.createGain();
    g.gain.value = 0.0001;
    g.gain.linearRampToValueAtTime(level * strength, time + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    g.connect(this.effects);
    if (noise && this.noise) {
      const n = c.createBufferSource(),
        filter = c.createBiquadFilter();
      n.buffer = this.noise;
      filter.type = 'bandpass';
      filter.Q.value = 0.75;
      filter.frequency.value = from;
      filter.frequency.exponentialRampToValueAtTime(to, time + duration);
      n.connect(filter).connect(g);
      n.start();
      n.stop(time + duration);
    } else {
      const tone = c.createOscillator();
      tone.frequency.value = from;
      tone.frequency.exponentialRampToValueAtTime(to, time + duration);
      tone.connect(g);
      tone.start();
      tone.stop(time + duration);
    }
  }
  dispose() {
    this.closed = true;
    this.releaseAll();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx
        .close()
        .then(() => this.record('closed'))
        .catch(() => this.error());
    }
  }
}
