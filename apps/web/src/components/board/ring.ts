const RATE = 8000;

/** Three bell notes and a gap. The urgent one is higher and hardly stops. */
function bell(urgent: boolean): string {
  const notes = urgent ? [1319, 1047, 1319, 1047, 1319, 1047] : [880, 1109, 1319];
  const noteLength = urgent ? 0.18 : 0.28;
  const seconds = notes.length * noteLength + (urgent ? 0.35 : 1.1);
  const samples = new Int16Array(Math.round(seconds * RATE));
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE;
    const n = Math.floor(t / noteLength);
    const note = notes[n];
    if (!note) continue;
    const into = t - n * noteLength;
    const fade = Math.min(1, into * 200) * Math.exp(-into * 5);
    const wave =
      Math.sin(2 * Math.PI * note * t) +
      0.5 * Math.sin(4 * Math.PI * note * t) +
      0.25 * Math.sin(6 * Math.PI * note * t);
    samples[i] = Math.max(-1, Math.min(1, wave * 0.75 * fade)) * 32767;
  }
  const header = new DataView(new ArrayBuffer(44));
  const word = (at: number, s: string) =>
    [...s].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF");
  header.setUint32(4, 36 + samples.byteLength, true);
  word(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, RATE, true);
  header.setUint32(28, RATE * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  word(36, "data");
  header.setUint32(40, samples.byteLength, true);
  return URL.createObjectURL(new Blob([header.buffer, samples.buffer], { type: "audio/wav" }));
}

/**
 * The order bell. It is an ordinary audio element, because an iPad set to silent still plays
 * those. Browsers only allow sound after a tap, so start() has to be called from one.
 */
export class Ring {
  private readonly audio = new Audio();
  private readonly sounds = { calm: bell(false), urgent: bell(true) };
  private playing: "calm" | "urgent" | null = null;

  /** Rings once as a test. Rejects when the browser refuses to play sound. */
  async start(): Promise<void> {
    this.audio.loop = false;
    this.audio.src = this.sounds.calm;
    await this.audio.play();
  }

  /** Called again and again, so a bell that something else stopped starts again. */
  async set(sound: "calm" | "urgent" | null): Promise<void> {
    if (sound === null) {
      if (this.playing) this.audio.pause();
      this.playing = null;
      return;
    }
    if (sound === this.playing && !this.audio.paused) return;
    this.playing = sound;
    this.audio.loop = true;
    this.audio.src = this.sounds[sound];
    try {
      await this.audio.play();
    } catch (error) {
      // Interrupted by our own next call, which is not a refusal.
      if ((error as Error).name !== "AbortError") throw error;
    }
  }

  stop() {
    this.audio.pause();
    URL.revokeObjectURL(this.sounds.calm);
    URL.revokeObjectURL(this.sounds.urgent);
  }
}
