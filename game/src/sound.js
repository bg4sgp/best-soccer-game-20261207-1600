// All sounds are synthesized with WebAudio: no audio files, no network.
// The context is created on the first user gesture, so browsers allow it.

let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function unlockSound() {
  const ac = audio();
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** A short low thump: a boot meeting the ball. */
export function playKick(hard) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hard ? 150 : 110, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.09);
  gain.gain.setValueAtTime(hard ? 0.5 : 0.3, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + 0.13);
}

/** Two blasts of the referee's whistle. */
export function playWhistle(long) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const blasts = long ? [0, 0.55, 1.1] : [0];
  for (const start of blasts) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, ac.currentTime + start);
    // A referee's whistle wobbles: a slow tremolo on the gain.
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.frequency.value = 28;
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain).connect(gain.gain);
    gain.gain.setValueAtTime(0.12, ac.currentTime + start);
    gain.gain.setValueAtTime(0.12, ac.currentTime + start + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + 0.38);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + start);
    osc.stop(ac.currentTime + start + 0.4);
    lfo.start(ac.currentTime + start);
    lfo.stop(ac.currentTime + start + 0.4);
  }
}

/** A rising little fanfare for a goal: four notes up the scale. */
export function playGoal() {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const t = ac.currentTime + i * 0.11;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

/** A soft click for the bounce off a post. */
export function playPost() {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.14, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.07);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + 0.08);
}
