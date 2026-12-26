// Turns the microphone into 16 kHz, 16-bit chunks of 80 ms, with the loudness of each.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.step = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.out = new Int16Array(1280); this.at = 0; this.power = 0; }
  process([input]) {
    const x = input[0];
    if (!x) return true;
    for (const v of x) {
      this.sum += v; this.n++; this.pos++;
      if (this.pos < this.step) continue;
      this.pos -= this.step;
      const s = Math.max(-1, Math.min(1, this.sum / this.n)); // averaging keeps high sounds from turning into noise
      this.sum = 0; this.n = 0; this.power += s * s;
      this.out[this.at++] = s * 32767;
      if (this.at === 1280) {
        this.port.postMessage({ pcm: this.out.buffer, level: Math.sqrt(this.power / 1280) }, [this.out.buffer]);
        this.out = new Int16Array(1280); this.at = 0; this.power = 0;
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
