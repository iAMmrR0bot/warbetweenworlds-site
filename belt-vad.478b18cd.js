/* BELTONLINE1 voice: who is talking. Runs on the audio thread (AudioWorklet), never on the page.
   It posts to the page only when talking starts or stops, so the page does no work while someone talks. */
class BeltVad extends AudioWorkletProcessor {
  constructor() { super(); this.floor = 0.004; this.on = false; this.loud = 0; this.quiet = 0; }
  process(inputs) {
    var ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    var s = 0;
    for (var i = 0; i < ch.length; i++) s += ch[i] * ch[i];
    var rms = Math.sqrt(s / ch.length);
    // the room's own noise, learned slowly while nobody talks
    if (!this.on) this.floor = rms < this.floor ? this.floor * 0.9 + rms * 0.1 : this.floor * 0.999 + rms * 0.001;
    var gate = Math.max(0.012, this.floor * 3);
    if (rms > gate) { this.loud++; this.quiet = 0; } else { this.quiet++; this.loud = 0; }
    // a block is 128 samples (under 3 ms): 20 loud blocks in a row start it, 150 quiet ones (about 0.4 s) stop it
    if (!this.on && this.loud >= 20) { this.on = true; this.port.postMessage(1); }
    else if (this.on && this.quiet >= 150) { this.on = false; this.port.postMessage(0); }
    return true;
  }
}
registerProcessor('belt-vad', BeltVad);
