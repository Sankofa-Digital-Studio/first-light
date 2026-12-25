import type { SoundscapeId } from './storage'

export interface SoundscapePreset {
  id: SoundscapeId
  label: string
  description: string
  freqs: number[]
  type: OscillatorType
  filterHz: number
  lfoHz: number
  withTideNoise?: boolean
}

export const SOUNDSCAPES: SoundscapePreset[] = [
  {
    id: 'dawn',
    label: 'Dawn Warmth',
    description: 'Warm Dmaj9 harmonic chord pad',
    freqs: [146.83, 220, 293.66, 369.99, 440.4],
    type: 'sine',
    filterHz: 920,
    lfoHz: 0.08,
  },
  {
    id: 'water',
    label: 'Still Water',
    description: 'Pentatonic swell with soft tide hush',
    freqs: [130.81, 196, 261.63, 329.63, 392],
    type: 'sine',
    filterHz: 680,
    lfoHz: 0.055,
    withTideNoise: true,
  },
  {
    id: 'night',
    label: 'Night Watch',
    description: 'Quiet open fifths in low register',
    freqs: [110, 164.81, 220, 329.63],
    type: 'triangle',
    filterHz: 480,
    lfoHz: 0.04,
  },
]

function getPreset(id: SoundscapeId): SoundscapePreset {
  return SOUNDSCAPES.find((item) => item.id === id) ?? SOUNDSCAPES[0]
}

function createSoftNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 3
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    b0 = 0.997 * b0 + white * 0.029
    b1 = 0.985 * b1 + white * 0.032
    b2 = 0.95 * b2 + white * 0.048
    data[i] = (b0 + b1 + b2 + white * 0.018) * 0.45
  }
  return buffer
}

export class AmbientAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private stopTimer: number | null = null
  private currentId: SoundscapeId = 'dawn'
  private currentVolume = 0.65
  private running = false

  isPlaying(): boolean {
    return this.running
  }

  private clearStopTimer(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer)
      this.stopTimer = null
    }
  }

  start(id: SoundscapeId = this.currentId, volume = this.currentVolume): boolean {
    const AudioCtx = window.AudioContext
    if (!AudioCtx) return false

    this.dispose()
    this.currentId = id
    this.currentVolume = Math.max(0.05, Math.min(1, volume))

    const preset = getPreset(id)
    const ctx = new AudioCtx()
    this.ctx = ctx
    void ctx.resume()

    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, ctx.currentTime)
    master.gain.linearRampToValueAtTime(0.11 * this.currentVolume, ctx.currentTime + 1.2)
    master.connect(ctx.destination)
    this.masterGain = master

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(preset.filterHz, ctx.currentTime)
    filter.Q.setValueAtTime(0.65, ctx.currentTime)
    filter.connect(master)

    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.type = 'sine'
    lfo.frequency.value = preset.lfoHz
    lfoGain.gain.value = preset.filterHz * 0.22
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()

    const voiceWeight = 0.85 / preset.freqs.length
    for (const freq of preset.freqs) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = preset.type
      osc.frequency.value = freq
      gain.gain.value = voiceWeight
      osc.connect(gain).connect(filter)
      osc.start()
    }

    if (preset.withTideNoise) {
      const noise = ctx.createBufferSource()
      noise.buffer = createSoftNoiseBuffer(ctx)
      noise.loop = true
      const noiseFilter = ctx.createBiquadFilter()
      noiseFilter.type = 'bandpass'
      noiseFilter.frequency.value = 340
      noiseFilter.Q.value = 0.45
      const noiseGain = ctx.createGain()
      noiseGain.gain.value = 0.16
      noise.connect(noiseFilter).connect(noiseGain).connect(master)
      noise.start()
    }

    this.running = true
    return true
  }

  setVolume(volume: number): void {
    this.currentVolume = Math.max(0.05, Math.min(1, volume))
    if (this.ctx && this.masterGain && this.running) {
      this.masterGain.gain.setTargetAtTime(0.11 * this.currentVolume, this.ctx.currentTime, 0.12)
    }
  }

  switchSoundscape(id: SoundscapeId): void {
    this.currentId = id
    if (this.running) {
      this.start(id, this.currentVolume)
    }
  }

  stop(): void {
    this.clearStopTimer()
    const ctx = this.ctx
    const master = this.masterGain
    this.running = false
    this.ctx = null
    this.masterGain = null
    if (!ctx) return

    if (master) {
      const now = ctx.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now)
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
      this.stopTimer = window.setTimeout(() => {
        void ctx.close()
        this.stopTimer = null
      }, 480)
    } else {
      void ctx.close()
    }
  }

  dispose(): void {
    this.clearStopTimer()
    this.running = false
    const ctx = this.ctx
    this.ctx = null
    this.masterGain = null
    if (ctx) {
      void ctx.close()
    }
  }
}
