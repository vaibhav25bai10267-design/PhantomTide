export type SoundEffect = "sweep" | "ping" | "missile" | "blast" | "emp" | "alarm";

export function playSound(effect: SoundEffect) {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  const context = new AudioContextClass();
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  filter.type = effect === "blast" ? "lowpass" : "bandpass";
  filter.frequency.value = effect === "blast" ? 420 : effect === "alarm" ? 1000 : 1800;
  const settings: Record<SoundEffect, [number, number, number]> = {
    sweep: [780, 430, .09], ping: [980, 620, .24], missile: [250, 90, .34],
    blast: [140, 28, .52], emp: [620, 110, .32], alarm: [520, 880, .42],
  };
  const [from, to, duration] = settings[effect];
  oscillator.type = effect === "blast" ? "sawtooth" : "sine";
  oscillator.frequency.setValueAtTime(from, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
  gain.gain.setValueAtTime(.0001, now);
  gain.gain.exponentialRampToValueAtTime(effect === "ping" ? .12 : .08, now + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
  oscillator.connect(filter).connect(gain).connect(context.destination);
  oscillator.start(now); oscillator.stop(now + duration + .02);
  window.setTimeout(() => void context.close(), Math.ceil((duration + .1) * 1000));
}
