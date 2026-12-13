// Tiny WebAudio synth: no audio files, every sound is an oscillator envelope.

let ctx = null;
function audio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

export const sfx = {
  select: () => tone(660, 0.07, 'sine', 0.05),
  move: () => tone(220, 0.12, 'triangle', 0.05, 330),
  hit: () => { tone(160, 0.16, 'square', 0.08, 70); tone(90, 0.2, 'sine', 0.1, 50); },
  crit: () => { tone(880, 0.2, 'square', 0.07, 1320); tone(140, 0.25, 'sawtooth', 0.08, 60); },
  miss: () => tone(500, 0.18, 'sine', 0.05, 240),
  heal: () => { tone(523, 0.18, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 90); },
  shield: () => tone(392, 0.25, 'triangle', 0.07, 587),
  fire: () => tone(300, 0.35, 'sawtooth', 0.06, 80),
  death: () => tone(220, 0.5, 'triangle', 0.09, 55),
  turn: () => tone(440, 0.1, 'sine', 0.05, 554),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.08), i * 160)),
};
