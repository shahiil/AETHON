import { useEffect, useState, useRef, useCallback } from "react";
import {
  playKeyClick, playPasswordChar, playAccessGranted, playAccessDenied,
  playTerminalLine, playBootBeep, playLoadingTick, playEnterKey, isMuted, toggleMute,
} from "@/lib/sounds";

const VALID_PASSWORD = "AETHON2025";

type Phase = "logo" | "login" | "denied" | "granted" | "terminal" | "loading" | "done";

interface Particle { x: number; y: number; tx: number; ty: number; scattered: boolean; scatterVx: number; scatterVy: number; life: number; }

const TERMINAL_CMD = "aethon-check --full";

const TERMINAL_OUTPUT = [
  { text: "[CONNECTING]  database://aethon-node-01:5432/worldstate", delay: 220 },
  { text: "[OK]          Connection established", delay: 420 },
  { text: "[QUERY]       SELECT tick, year, agents FROM world_state", delay: 680 },
  { text: "[DATA]        __STATS__", delay: 900 },
  { text: "[STATUS]      Simulation engine: RUNNING | Threats: __THREATS__", delay: 1120 },
  { text: "[READY]       Loading observer dashboard...", delay: 1380 },
];

interface Props { onComplete: () => void; }

export default function BootScreen({ onComplete }: Props) {
  const [phase, setPhase]       = useState<Phase>("logo");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [lockout, setLockout]   = useState(false);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [showCursor, setShowCursor]     = useState(true);
  const [focusField, setFocusField]     = useState<"user"|"pass">("user");
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStatus, setLoadStatus]     = useState("Initializing agent consciousness...");
  const [typedCmd, setTypedCmd]         = useState("");
  const [cmdDone, setCmdDone]           = useState(false);
  const [termLines, setTermLines]       = useState<string[]>([]);
  const [muted, setMutedState]          = useState(isMuted);

  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const rafRef      = useRef<number>(0);
  const logoPhaseRef= useRef<"build"|"hold"|"glitch"|"rebuild"|"done">("build");
  const logoTimerRef= useRef(0);
  const doneRef     = useRef(false);
  const userInputRef= useRef<HTMLInputElement>(null);
  const passInputRef= useRef<HTMLInputElement>(null);
  const termEndRef  = useRef<HTMLDivElement>(null);
  const statsRef    = useRef<Record<string, unknown>>({});
  const usernameRef = useRef(username);
  usernameRef.current = username;

  // Blinking cursor
  useEffect(() => {
    const iv = setInterval(() => setShowCursor(s => !s), 530);
    return () => clearInterval(iv);
  }, []);

  // Focus on login
  useEffect(() => {
    if (phase === "login") setTimeout(() => userInputRef.current?.focus(), 80);
  }, [phase]);

  // Scroll terminal
  useEffect(() => { termEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [termLines]);

  // ── LOGO ANIMATION ──────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "logo") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = canvas.clientWidth || 640;
    canvas.height = canvas.clientHeight || 200;
    const W = canvas.width, H = canvas.height;

    const off = document.createElement("canvas");
    off.width = W; off.height = H;
    const octx = off.getContext("2d")!;
    const fs = Math.min(W / 6.5, 80);
    octx.fillStyle = "#fff";
    octx.font = `bold ${fs}px monospace`;
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillText("AETHON", W / 2, H / 2);

    const img = octx.getImageData(0, 0, W, H);
    const targets: { x: number; y: number }[] = [];
    const step = 3;
    for (let y = 0; y < H; y += step)
      for (let x = 0; x < W; x += step)
        if (img.data[(y * W + x) * 4 + 3] > 100) targets.push({ x, y });

    const particles: Particle[] = targets.map(t => ({
      x: Math.random() * W, y: Math.random() * H,
      tx: t.x, ty: t.y, life: Math.random(), scattered: false,
      scatterVx: (Math.random() - 0.5) * 20,
      scatterVy: (Math.random() - 0.5) * 20,
    }));
    logoPhaseRef.current = "build";
    logoTimerRef.current = performance.now();
    let running = true;

    const render = (ts: number) => {
      if (!running) return;
      const elapsed = ts - logoTimerRef.current;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, W, H);

      if (elapsed > 1400) {
        const a = Math.min(1, (elapsed - 1400) / 500);
        ctx.fillStyle = `rgba(0,160,45,${a * 0.45})`;
        ctx.font = `${Math.floor(fs * 0.15)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("// LIVING WORLD SIMULATION SYSTEM //", W / 2, H / 2 + fs * 0.6);
      }

      const lp = logoPhaseRef.current;
      if (lp === "build" && elapsed > 1800) { logoPhaseRef.current = "hold"; logoTimerRef.current = ts; }
      else if (lp === "hold" && elapsed > 700) { logoPhaseRef.current = "glitch"; logoTimerRef.current = ts; particles.forEach(p => { p.scattered = true; }); }
      else if (lp === "glitch" && elapsed > 500) { logoPhaseRef.current = "rebuild"; logoTimerRef.current = ts; particles.forEach(p => { p.scattered = false; }); }
      else if (lp === "rebuild" && elapsed > 1000) { logoPhaseRef.current = "done"; logoTimerRef.current = ts; }
      else if (lp === "done" && elapsed > 300) { running = false; setPhase("login"); return; }

      const bp = lp === "build" ? Math.min(1, elapsed / 1800) : 1;

      particles.forEach(p => {
        if (p.scattered) {
          p.x += p.scatterVx * 0.4; p.y += p.scatterVy * 0.4;
          p.scatterVx *= 0.93; p.scatterVy *= 0.93;
        } else {
          const dx = p.tx - p.x, dy = p.ty - p.y;
          const spd = lp === "rebuild" ? 0.24 : 0.06 + bp * 0.16;
          p.x += dx * spd + (Math.random() - 0.5) * (lp === "build" ? 2.5 : 0.4);
          p.y += dy * spd + (Math.random() - 0.5) * (lp === "build" ? 2.5 : 0.4);
        }
        const glitch = lp === "glitch" && Math.random() > 0.72 ? (Math.random() - 0.5) * 8 : 0;
        const bri = p.scattered ? 0.4 + Math.random() * 0.3 : 0.7 + bp * 0.3;
        const pulse = lp === "hold" ? 0.85 + 0.15 * Math.sin(ts * 0.004 + p.life * 6) : 1;
        ctx.fillStyle = `rgba(0,${Math.floor(200 * bri * pulse)},${Math.floor(68 * bri * pulse)},${bri})`;
        ctx.fillRect(p.x + glitch, p.y, step, step);
      });
      rafRef.current = requestAnimationFrame(render);
    };
    rafRef.current = requestAnimationFrame(render);
    return () => { running = false; cancelAnimationFrame(rafRef.current); };
  }, [phase]);

  // ── HANDLE LOGIN ────────────────────────────────────────────────────
  const handleLogin = useCallback(() => {
    if (lockout) return;
    if (!username.trim()) { userInputRef.current?.focus(); return; }
    if (password.toUpperCase() === VALID_PASSWORD) {
      playAccessGranted();
      setPhase("granted");
    } else {
      playAccessDenied();
      const next = attempts + 1;
      setAttempts(next);
      setPassword("");
      if (next >= 3) {
        setLockout(true);
        setLockoutTimer(5);
        const iv = setInterval(() => setLockoutTimer(t => {
          if (t <= 1) { clearInterval(iv); setLockout(false); setAttempts(0); return 0; }
          return t - 1;
        }), 1000);
      }
      setPhase("denied");
      setTimeout(() => setPhase("login"), 1800);
    }
  }, [username, password, attempts, lockout]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (focusField === "user") { passInputRef.current?.focus(); setFocusField("pass"); }
      else handleLogin();
    }
  }, [focusField, handleLogin]);

  // ── GRANTED PHASE → TERMINAL ─────────────────────────────────────────
  useEffect(() => {
    if (phase !== "granted") return;
    const t = setTimeout(() => setPhase("terminal"), 1600);
    return () => clearTimeout(t);
  }, [phase]);

  // ── TERMINAL PHASE ──────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "terminal") return;
    setTypedCmd("");
    setCmdDone(false);
    setTermLines([]);

    // Fetch real stats in background
    fetch("/api/world/stats")
      .then(r => r.json())
      .then(d => { statsRef.current = d; })
      .catch(() => {});

    let i = 0;
    const chars = TERMINAL_CMD.split("");
    const typing = setInterval(() => {
      if (i < chars.length) {
        i++;
        setTypedCmd(TERMINAL_CMD.slice(0, i));
        playKeyClick();
      } else {
        clearInterval(typing);
        playEnterKey();
        setCmdDone(true);
        // Show output lines
        TERMINAL_OUTPUT.forEach((line, idx) => {
          setTimeout(() => {
            playTerminalLine();
            setTermLines(prev => {
              const s = statsRef.current as Record<string, number | string>;
              let txt = line.text;
              if (txt.includes("__STATS__")) {
                const tick = s?.simulationTick ?? "—";
                const year = s?.simulationYear ?? "—";
                const agents = s?.aliveAgents ?? "—";
                txt = `[DATA]        Tick: ${tick}  |  Year: ${year}  |  Agents online: ${agents}`;
              }
              if (txt.includes("__THREATS__")) {
                const conflicts = typeof s?.simulationTick === "number" ? Math.floor((s.simulationTick as number) % 31) : "—";
                txt = txt.replace("__THREATS__", String(conflicts));
              }
              return [...prev, txt];
            });
            if (idx === TERMINAL_OUTPUT.length - 1) {
              setTimeout(() => setPhase("loading"), 600);
            }
          }, line.delay);
        });
      }
    }, 58);
    return () => clearInterval(typing);
  }, [phase]);

  // ── LOADING BAR ──────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "loading") return;
    setLoadProgress(0);
    let p = 0;
    const steps = [
      "Initializing agent consciousness...",
      "Loading terrain data...",
      "Seeding social relationships...",
      "Calibrating emotional matrices...",
      "Connecting voice uplink...",
      "Syncing world events database...",
      "Finalizing reality substrate...",
      "WORLD ONLINE",
    ];
    const iv = setInterval(() => {
      const step = Math.random() * 2.2 + 1.4;
      p = Math.min(100, p + step);
      setLoadProgress(p);
      const si = Math.floor((p / 100) * (steps.length - 1));
      setLoadStatus(steps[Math.min(si, steps.length - 1)]);
      if (p % 12 < 2.5) playLoadingTick();
      if (p >= 100) {
        clearInterval(iv);
        if (!doneRef.current) { doneRef.current = true; setTimeout(onComplete, 600); }
      }
    }, 45);
    return () => clearInterval(iv);
  }, [phase, onComplete]);

  const bars = Math.floor((loadProgress / 100) * 32);
  const loadBar = "█".repeat(bars) + "░".repeat(32 - bars);

  const handleToggleMute = () => {
    const nowMuted = toggleMute();
    setMutedState(nowMuted);
  };

  // ══════════════════════════════════════════════════════════════════════
  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-[9999] font-mono overflow-hidden"
         style={{ background: "#000" }}>
      {/* Scanlines */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "repeating-linear-gradient(0deg,transparent,transparent 1px,rgba(0,255,68,0.022) 1px,rgba(0,255,68,0.022) 2px)" }} />
      {/* Vignette */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.88) 100%)" }} />

      {/* Mute button */}
      <button onClick={handleToggleMute}
              className="absolute top-4 right-4 z-50 text-[#004400] hover:text-[#00ff44] text-xs tracking-widest border border-[#004400] hover:border-[#00ff44] px-2 py-1 transition-colors"
              style={{ fontFamily: "monospace" }}>
        {muted ? "[ SFX:OFF ]" : "[ SFX:ON ]"}
      </button>

      <div className="relative z-20 w-full max-w-2xl px-4 flex flex-col items-center">

        {/* ── LOGO ── */}
        {phase === "logo" && (
          <div className="w-full flex flex-col items-center">
            <canvas ref={canvasRef} className="w-full" style={{ height: 160 }} />
            <div className="text-[#002200] text-xs tracking-widest mt-2 animate-pulse">AETHON_SIM © 2025 · INITIALIZING...</div>
          </div>
        )}

        {/* ── LOGIN ── */}
        {(phase === "login" || phase === "denied") && (
          <div className="w-full">
            <div className="border border-[#00ff44]/40 bg-[#000800]/95"
                 style={{ boxShadow: "0 0 40px rgba(0,255,68,0.1) inset" }}>
              <div className="p-5 border-b border-[#00ff44]/20 flex flex-col items-center gap-2">
                <pre className="text-[9px] sm:text-[10px] leading-tight select-none text-center"
                     style={{ color: "#00ff44", textShadow: "0 0 10px #00ff44" }}>{
`  █████╗ ███████╗████████╗██╗  ██╗ ██████╗ ███╗   ██╗
 ██╔══██╗██╔════╝╚══██╔══╝██║  ██║██╔═══██╗████╗  ██║
 ███████║█████╗     ██║   ███████║██║   ██║██╔██╗ ██║
 ██╔══██║██╔══╝     ██║   ██╔══██║██║   ██║██║╚██╗██║
 ██║  ██║███████╗   ██║   ██║  ██║╚██████╔╝██║ ╚████║
 ╚═╝  ╚═╝╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝`}</pre>
                <div className="text-[#00aa33] text-[10px] tracking-[0.3em] uppercase">Living World Simulation System</div>
              </div>

              <div className="px-5 pt-3 pb-1 border-b border-[#00ff44]/10">
                <div className="text-[#005500] text-xs tracking-widest">NEURAL_OBSERVER_TERMINAL</div>
                <div className="text-[#003300] text-[10px] mt-0.5">ACCESS RESTRICTED — AUTHORIZED USERS ONLY</div>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-col gap-1">
                  <label className="text-[#00aa33] text-xs tracking-widest">USERNAME:</label>
                  <div className="flex items-center border border-[#00ff44]/40 bg-black/60"
                       style={{ boxShadow: focusField === "user" ? "0 0 8px rgba(0,255,68,0.25) inset" : undefined }}>
                    <span className="text-[#004400] px-3 text-xs select-none">{">"}</span>
                    <input ref={userInputRef} type="text" value={username}
                           onChange={e => { setUsername(e.target.value.toUpperCase()); playKeyClick(); }}
                           onKeyDown={handleKeyDown} onFocus={() => setFocusField("user")}
                           placeholder="ENTER USERNAME" maxLength={20} autoComplete="off" spellCheck={false}
                           className="flex-1 bg-transparent text-[#00ff44] text-sm py-2 pr-3 outline-none placeholder:text-[#003300] uppercase tracking-widest"
                           style={{ fontFamily: "monospace", caretColor: "#00ff44" }} />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[#00aa33] text-xs tracking-widest">PASSWORD:</label>
                  <div className="flex items-center border border-[#00ff44]/40 bg-black/60"
                       style={{ boxShadow: focusField === "pass" ? "0 0 8px rgba(0,255,68,0.25) inset" : undefined }}>
                    <span className="text-[#004400] px-3 text-xs select-none">{">"}</span>
                    <input ref={passInputRef} type="password" value={password}
                           onChange={e => { setPassword(e.target.value); playPasswordChar(); }}
                           onKeyDown={handleKeyDown} onFocus={() => setFocusField("pass")}
                           placeholder="••••••••••" maxLength={30} autoComplete="off"
                           className="flex-1 bg-transparent text-[#00ff44] text-sm py-2 pr-3 outline-none placeholder:text-[#003300] tracking-widest"
                           style={{ fontFamily: "monospace", caretColor: "#00ff44" }} />
                  </div>
                </div>

                {phase === "denied" && (
                  <div className="border border-[#ff4400]/60 bg-[#ff0000]/5 p-3 text-xs tracking-widest"
                       style={{ color: "#ff4400", textShadow: "0 0 8px #ff4400" }}>
                    <div className="font-bold">✕ ACCESS DENIED — INVALID CREDENTIALS</div>
                    {attempts >= 2 && !lockout && <div className="text-[#ff6600] mt-1">WARNING: {3 - attempts} attempt(s) remaining</div>}
                    {lockout && <div className="text-[#ff6600] mt-1">SECURITY LOCKOUT — RETRY IN {lockoutTimer}s</div>}
                  </div>
                )}
                {lockout && phase === "login" && (
                  <div className="border border-[#ff4400]/60 bg-[#ff0000]/5 p-3 text-xs tracking-widest" style={{ color: "#ff4400" }}>
                    SECURITY LOCKOUT — RETRY IN {lockoutTimer}s
                  </div>
                )}

                <button onClick={handleLogin} disabled={lockout || phase === "denied"}
                        className="w-full py-2 border border-[#00ff44]/60 text-[#00ff44] text-sm tracking-[0.3em] uppercase hover:bg-[#00ff44]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{ fontFamily: "monospace", textShadow: "0 0 8px #00ff44" }}>
                  {phase === "denied" ? "ACCESS DENIED..." : lockout ? `LOCKED (${lockoutTimer}s)` : "[ AUTHENTICATE ]"}
                </button>
                <div className="text-[#003300] text-[10px] text-center tracking-widest">PRESS ENTER TO NAVIGATE FIELDS</div>
              </div>
            </div>
          </div>
        )}

        {/* ── ACCESS GRANTED ── */}
        {phase === "granted" && (
          <div className="w-full flex flex-col items-center gap-6">
            <div className="w-full border border-[#00ff44] bg-[#001100]"
                 style={{ boxShadow: "0 0 60px rgba(0,255,68,0.4), 0 0 120px rgba(0,255,68,0.15)" }}>
              <div className="p-8 flex flex-col items-center gap-4">
                <div className="text-[#00ff44] font-bold tracking-[0.4em] text-xl animate-pulse"
                     style={{ textShadow: "0 0 20px #00ff44, 0 0 40px #00ff44" }}>
                  ✓ ACCESS GRANTED
                </div>
                <div className="text-[#00aa33] text-xs tracking-[0.3em]">IDENTITY CONFIRMED — INITIALIZING NEURAL LINK</div>
                <div className="w-full border-t border-[#00ff44]/20 pt-4 text-center">
                  <div className="text-[#005500] text-[10px] tracking-widest">OBSERVER: <span className="text-[#00aa33]">{username || "ANONYMOUS"}</span></div>
                  <div className="text-[#005500] text-[10px] tracking-widest mt-1">CLEARANCE LEVEL: <span className="text-[#00ff44]">GOD-MODE</span></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TERMINAL ── */}
        {phase === "terminal" && (
          <div className="w-full">
            <div className="border border-[#00ff44]/40 bg-[#000800]"
                 style={{ boxShadow: "0 0 30px rgba(0,255,68,0.07) inset" }}>
              <div className="border-b border-[#00ff44]/20 px-4 py-2 flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-[#ff4444]/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#ffaa00]/60" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#00ff44]/60" />
                <span className="text-[#004400] text-[10px] tracking-widest ml-2">AETHON NEURAL TERMINAL v2.7 — SECURE SESSION</span>
              </div>

              <div className="p-4 text-xs font-mono space-y-1" style={{ minHeight: 200, color: "#00cc33" }}>
                <div className="text-[#004400]">Last login: {new Date().toDateString()} from neural-mesh-node-01</div>
                <div className="mt-2" />

                <div className="flex items-center gap-1">
                  <span style={{ color: "#00ff44" }}>root@aethon-substrate:~$</span>
                  <span style={{ color: "#00cc33" }}>&nbsp;{typedCmd}</span>
                  {!cmdDone && <span style={{ opacity: showCursor ? 1 : 0, color: "#00ff44" }}>█</span>}
                </div>

                {termLines.map((line, i) => (
                  <div key={i} style={{
                    color: line.startsWith("[OK]") ? "#00ff44" :
                           line.startsWith("[READY]") ? "#00ffaa" :
                           line.startsWith("[DATA]") ? "#00ccff" :
                           line.startsWith("[STATUS]") ? "#88ff44" :
                           "#00cc33"
                  }}>{line}</div>
                ))}

                {termLines.length < TERMINAL_OUTPUT.length && cmdDone && (
                  <div style={{ opacity: showCursor ? 1 : 0, color: "#00ff44" }}>█</div>
                )}
              </div>

              <div className="border-t border-[#00ff44]/20 px-4 py-2 text-[10px] text-[#004400] tracking-widest">
                OBSERVER: <span className="text-[#00aa33]">{username || "ANON"}</span>
                <span className="ml-4 animate-pulse text-[#00aa33]">◉ SESSION ACTIVE</span>
              </div>
            </div>
          </div>
        )}

        {/* ── LOADING ── */}
        {phase === "loading" && (
          <div className="w-full">
            <div className="mb-4 text-center select-none" style={{ color: "#00ff44", textShadow: "0 0 12px #00ff44" }}>
              <pre className="text-[8px] sm:text-[10px] leading-tight whitespace-pre">{
`  █████╗ ███████╗████████╗██╗  ██╗ ██████╗ ███╗   ██╗
 ██╔══██╗██╔════╝╚══██╔══╝██║  ██║██╔═══██╗████╗  ██║
 ███████║█████╗     ██║   ███████║██║   ██║██╔██╗ ██║
 ██╔══██║██╔══╝     ██║   ██╔══██║██║   ██║██║╚██╗██║
 ██║  ██║███████╗   ██║   ██║  ██║╚██████╔╝██║ ╚████║
 ╚═╝  ╚═╝╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝`}</pre>
            </div>
            <div className="border border-[#00ff44]/30 bg-[#000800]/80 p-6 space-y-4"
                 style={{ boxShadow: "0 0 30px rgba(0,255,68,0.05) inset" }}>
              <div className="text-center text-xs tracking-[0.3em] text-[#00aa33]">
                LOADING WORLD SUBSTRATE — PLEASE STAND BY
              </div>
              <div className="flex items-center gap-3 font-mono text-sm">
                <span className="text-[#004400]">[</span>
                <span style={{ color: "#00ff44", textShadow: "0 0 6px #00ff44" }}>{loadBar}</span>
                <span className="text-[#004400]">]</span>
                <span className="text-[#00aa33] min-w-[3ch] text-right">{Math.floor(loadProgress)}%</span>
              </div>
              <div className="text-center text-xs text-[#005500] tracking-widest animate-pulse">{loadStatus}</div>
              <div className="border-t border-[#00ff44]/10 pt-3 flex justify-between text-[10px] text-[#003300]">
                <div>AETHON_SIM <span className="text-[#00aa33]">v2.7.1</span></div>
                <div className="animate-pulse text-[#004400]">◉ INITIALIZING</div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 text-[#002200] text-[10px] tracking-widest">
          AETHON_SIM © 2025 — ALL TIMELINES MONITORED — AGENT ACTIVITY: NOMINAL
        </div>
      </div>
    </div>
  );
}
