// Synthesised rink sound: stone rumble that follows the running
// stone, granite clacks, brush swish and a small score chime.
// No audio files; everything is WebAudio, started on first input.

export function createRinkAudio() {
  let ctx = null, master = null, rumbleGain = null, rumbleFilter = null;
  let sweepGain = null, muted = false;

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brown-ish, like granite on pebble
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    const rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuffer(2.5); rumble.loop = true;
    rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 240;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(rumbleFilter).connect(rumbleGain).connect(master);
    rumble.start();
    const sweep = ctx.createBufferSource();
    sweep.buffer = noiseBuffer(1.5); sweep.loop = true; sweep.playbackRate.value = 2.6;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass'; sweepFilter.frequency.value = 2600; sweepFilter.Q.value = 0.7;
    sweepGain = ctx.createGain(); sweepGain.gain.value = 0;
    sweep.connect(sweepFilter).connect(sweepGain).connect(master);
    sweep.start();
    return true;
  }

  return {
    unlock() { ensure(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    isMuted() { return muted; },
    // speed 0..575 px/s of the fastest running stone.
    rumble(speed, sweeping) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const level = Math.min(0.5, speed / 900);
      rumbleGain.gain.setTargetAtTime(level, t, 0.08);
      rumbleFilter.frequency.setTargetAtTime(160 + speed * 0.9, t, 0.1);
      sweepGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.16 : 0, t, 0.05);
    },
    clack(strength) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
      const gain = ctx.createGain();
      const level = Math.min(0.55, 0.08 + strength / 620);
      gain.gain.setValueAtTime(level, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(master);
      osc.start(t); osc.stop(t + 0.18);
    },
    release() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain).connect(master);
      osc.start(t); osc.stop(t + 0.26);
    },
    chime(points) {
      if (!ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < Math.min(4, Math.max(1, points)); i++) {
        const t = ctx.currentTime + i * 0.13;
        const osc = ctx.createOscillator();
        osc.type = 'sine'; osc.frequency.value = notes[i];
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain).connect(master);
        osc.start(t); osc.stop(t + 0.6);
      }
    },
  };
}
