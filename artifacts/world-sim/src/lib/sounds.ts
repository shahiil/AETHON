let _ctx: AudioContext | null = null;
let _muted: boolean = (() => {
  try { return localStorage.getItem("aethon_muted") === "1"; } catch { return false; }
})();

function getCtx(): AudioContext | null {
  if (_muted) return null;
  if (!_ctx) {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      _ctx = new AC();
    } catch { return null; }
  }
  if (_ctx.state === "suspended") _ctx.resume().catch(() => {});
  return _ctx;
}

function tone(freq: number, dur: number, vol = 0.11, type: OscillatorType = "square") {
  const ac = getCtx();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + dur + 0.02);
  } catch { /* ignore */ }
}

export function playKeyClick()      { tone(650, 0.022, 0.06); }
export function playPasswordChar()  { tone(950, 0.028, 0.05); }
export function playAccessGranted() {
  tone(523, 0.09, 0.14);
  setTimeout(() => tone(659, 0.09, 0.14), 110);
  setTimeout(() => tone(784, 0.2,  0.17), 220);
}
export function playAccessDenied()  {
  tone(440, 0.07, 0.14);
  setTimeout(() => tone(330, 0.07, 0.14), 85);
  setTimeout(() => tone(220, 0.2,  0.16), 170);
}
export function playTerminalLine()  { tone(660, 0.03, 0.055); }
export function playBootBeep()      { tone(880, 0.055, 0.09); }
export function playLoadingTick()   { tone(1320, 0.011, 0.032); }
export function playEnterKey()      { tone(440, 0.06, 0.09); }

export function isMuted() { return _muted; }
export function setMuted(v: boolean) {
  _muted = v;
  try { localStorage.setItem("aethon_muted", v ? "1" : "0"); } catch { /* ignore */ }
}
export function toggleMute(): boolean {
  setMuted(!_muted);
  return _muted;
}
