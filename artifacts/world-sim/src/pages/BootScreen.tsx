import { useEffect, useState, useRef, useCallback } from "react";

const VALID_PASSWORD = "AETHON2025";

const BOOT_LINES = [
  { text: "AETHON_SIM BIOS v2.7.1 — Copyright 2025 Aethon Systems", delay: 0 },
  { text: "CPU: NeuralMesh-X64 @ 3.2GHz  |  RAM: 128TB Quantum Cache", delay: 300 },
  { text: "POST self-test......................................... [PASS]", delay: 700 },
  { text: "Checking memory banks [128TB]......................... [OK]", delay: 1100 },
  { text: "Initializing reality substrate........................ [OK]", delay: 1600 },
  { text: "Loading consciousness lattice......................... [OK]", delay: 2100 },
  { text: "Mounting world state volume /dev/aethon0............. [OK]", delay: 2700 },
  { text: "Calibrating temporal simulation engine............... [OK]", delay: 3300 },
  { text: "Spawning agent neural threads (300/300).............. [OK]", delay: 3900 },
  { text: "Seeding memory & emotion matrices.................... [OK]", delay: 4500 },
  { text: "Linking inter-agent social graph..................... [OK]", delay: 5100 },
  { text: "Establishing god-terminal uplink..................... [OK]", delay: 5700 },
  { text: "World topology: Vorundal · Kayamara · Sylveth · Dravoss", delay: 6300 },
  { text: "             Kessahar · Umbara · Soleth · Indavar", delay: 6600 },
  { text: "             Zhenori · Seluna · Thalvur · Rimthar", delay: 6900 },
  { text: "Physics engine: ONLINE  |  Weather sim: ONLINE  |  AI: ONLINE", delay: 7400 },
  { text: "WARNING: Elevated sentience detected in agents 17, 44, 112", delay: 8000 },
  { text: "Suppressing anomalous memory recursion.............. [DONE]", delay: 8600 },
  { text: "All systems nominal. Initializing world state...", delay: 9200 },
];

interface Props { onComplete: () => void; }

type Phase = "logo" | "login" | "denied" | "booting" | "loading" | "done";

interface Particle {
  x: number; y: number;
  tx: number; ty: number;
  vx: number; vy: number;
  life: number;
  scattered: boolean;
  scatterVx: number; scatterVy: number;
}

export default function BootScreen({ onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>("logo");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [lockout, setLockout] = useState(false);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [visibleLines, setVisibleLines] = useState<string[]>([]);
  const [loadProgress, setLoadProgress] = useState(0);
  const [showCursor, setShowCursor] = useState(true);
  const [focusField, setFocusField] = useState<"user" | "pass">("user");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const logoPhaseRef = useRef<"build" | "hold" | "glitch" | "rebuild" | "done">("build");
  const logoTimerRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const userInputRef = useRef<HTMLInputElement>(null);
  const passInputRef = useRef<HTMLInputElement>(null);

  // Blinking cursor
  useEffect(() => {
    const iv = setInterval(() => setShowCursor(s => !s), 530);
    return () => clearInterval(iv);
  }, []);

  // Focus input when login phase
  useEffect(() => {
    if (phase === "login") {
      setTimeout(() => userInputRef.current?.focus(), 100);
    }
  }, [phase]);

  // Canvas logo animation
  useEffect(() => {
    if (phase !== "logo") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = canvas.clientWidth || 640;
    canvas.height = canvas.clientHeight || 200;
    const W = canvas.width;
    const H = canvas.height;

    // Sample target pixels from the AETHON text
    const offCanvas = document.createElement("canvas");
    offCanvas.width = W;
    offCanvas.height = H;
    const offCtx = offCanvas.getContext("2d")!;

    const fontSize = Math.min(W / 6.5, 80);
    offCtx.clearRect(0, 0, W, H);
    offCtx.fillStyle = "#fff";
    offCtx.font = `bold ${fontSize}px monospace`;
    offCtx.textAlign = "center";
    offCtx.textBaseline = "middle";
    offCtx.fillText("AETHON", W / 2, H / 2 - fontSize * 0.1);

    const img = offCtx.getImageData(0, 0, W, H);
    const targets: { x: number; y: number }[] = [];
    const step = 3;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const idx = (y * W + x) * 4;
        if (img.data[idx + 3] > 100) targets.push({ x, y });
      }
    }

    // Create particles
    const particles: Particle[] = targets.map(t => ({
      x: Math.random() * W,
      y: Math.random() * H,
      tx: t.x,
      ty: t.y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      life: Math.random(),
      scattered: false,
      scatterVx: (Math.random() - 0.5) * 20,
      scatterVy: (Math.random() - 0.5) * 20,
    }));
    particlesRef.current = particles;
    logoPhaseRef.current = "build";
    logoTimerRef.current = performance.now();

    let running = true;

    const render = (ts: number) => {
      if (!running) return;
      const elapsed = ts - logoTimerRef.current;
      ctx.clearRect(0, 0, W, H);

      // Background
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);

      // Subtle subtitle
      if (elapsed > 1800) {
        const alpha = Math.min(1, (elapsed - 1800) / 600);
        ctx.fillStyle = `rgba(0,170,50,${alpha * 0.5})`;
        ctx.font = `${Math.floor(fontSize * 0.16)}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("// LIVING WORLD SIMULATION SYSTEM //", W / 2, H / 2 + fontSize * 0.55);
      }

      const lp = logoPhaseRef.current;

      // Phase transitions
      if (lp === "build" && elapsed > 2000) {
        logoPhaseRef.current = "hold";
        logoTimerRef.current = ts;
      } else if (lp === "hold" && elapsed > 800) {
        logoPhaseRef.current = "glitch";
        logoTimerRef.current = ts;
        particles.forEach(p => { p.scattered = true; });
      } else if (lp === "glitch" && elapsed > 600) {
        logoPhaseRef.current = "rebuild";
        logoTimerRef.current = ts;
        particles.forEach(p => { p.scattered = false; });
      } else if (lp === "rebuild" && elapsed > 1200) {
        logoPhaseRef.current = "done";
        logoTimerRef.current = ts;
      } else if (lp === "done" && elapsed > 400) {
        running = false;
        setPhase("login");
        return;
      }

      const buildProgress = lp === "build" ? Math.min(1, elapsed / 2000) : 1;

      particles.forEach(p => {
        if (p.scattered) {
          p.x += p.scatterVx * 0.4;
          p.y += p.scatterVy * 0.4;
          p.scatterVx *= 0.92;
          p.scatterVy *= 0.92;
        } else {
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          const speed = lp === "rebuild" ? 0.22 : (0.05 + buildProgress * 0.17);
          p.x += dx * speed + (Math.random() - 0.5) * (lp === "build" ? 3 : 0.5);
          p.y += dy * speed + (Math.random() - 0.5) * (lp === "build" ? 3 : 0.5);
        }

        const glitchOffset = lp === "glitch" ? (Math.random() > 0.7 ? Math.random() * 10 - 5 : 0) : 0;
        const brightness = p.scattered ? 0.4 + Math.random() * 0.3 : 0.7 + buildProgress * 0.3;
        const pulse = lp === "hold" ? 0.85 + 0.15 * Math.sin(ts * 0.004 + p.life * 6) : 1;
        ctx.fillStyle = `rgba(0,${Math.floor(200 * brightness * pulse)},${Math.floor(68 * brightness * pulse)},${brightness})`;
        ctx.fillRect(p.x + glitchOffset, p.y, step, step);
      });

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  // Handle login submit
  const handleLogin = useCallback(() => {
    if (lockout) return;
    if (!username.trim()) { userInputRef.current?.focus(); return; }
    if (password.toUpperCase() === VALID_PASSWORD) {
      setPhase("booting");
    } else {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      setPassword("");
      if (newAttempts >= 3) {
        setLockout(true);
        setLockoutTimer(5);
        const countdown = setInterval(() => {
          setLockoutTimer(t => {
            if (t <= 1) {
              clearInterval(countdown);
              setLockout(false);
              setAttempts(0);
              return 0;
            }
            return t - 1;
          });
        }, 1000);
      }
      setPhase("denied");
      setTimeout(() => setPhase("login"), 1800);
    }
  }, [username, password, attempts, lockout]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (focusField === "user") {
        passInputRef.current?.focus();
        setFocusField("pass");
      } else {
        handleLogin();
      }
    }
  }, [focusField, handleLogin]);

  // Boot sequence
  useEffect(() => {
    if (phase !== "booting") return;
    setVisibleLines([]);
    const timers: ReturnType<typeof setTimeout>[] = [];
    BOOT_LINES.forEach(line => {
      timers.push(setTimeout(() => {
        setVisibleLines(prev => [...prev, line.text]);
        if (containerRef.current) containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }, line.delay));
    });
    const lastDelay = BOOT_LINES[BOOT_LINES.length - 1].delay;
    timers.push(setTimeout(() => setPhase("loading"), lastDelay + 800));
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  // Loading bar
  useEffect(() => {
    if (phase !== "loading") return;
    setLoadProgress(0);
    let p = 0;
    const iv = setInterval(() => {
      const step = Math.random() * 1.2 + 0.3;
      p += step;
      if (p >= 100) {
        p = 100;
        setLoadProgress(100);
        clearInterval(iv);
        if (!doneRef.current) { doneRef.current = true; setTimeout(onComplete, 700); }
      } else {
        setLoadProgress(p);
        // Occasional stalls for realism
        if (Math.random() < 0.08) clearInterval(iv);
      }
    }, 80);
    return () => clearInterval(iv);
  }, [phase, onComplete]);

  const bars = Math.floor((loadProgress / 100) * 32);
  const loadBar = "█".repeat(bars) + "░".repeat(32 - bars);

  const loadStatus =
    loadProgress < 15 ? "Initializing agent consciousness..." :
    loadProgress < 30 ? "Loading terrain data..." :
    loadProgress < 45 ? "Seeding social relationships..." :
    loadProgress < 60 ? "Calibrating emotional matrices..." :
    loadProgress < 72 ? "Connecting voice uplink..." :
    loadProgress < 85 ? "Syncing world events database..." :
    loadProgress < 95 ? "Finalizing reality substrate..." :
    "WORLD ONLINE";

  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-[9999] font-mono overflow-hidden"
         style={{ background: "#000000" }}>

      {/* Scanlines */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "repeating-linear-gradient(0deg,transparent,transparent 1px,rgba(0,255,68,0.025) 1px,rgba(0,255,68,0.025) 2px)" }} />
      {/* CRT vignette */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.85) 100%)" }} />

      <div className="relative z-20 w-full max-w-2xl px-4 flex flex-col items-center gap-0">

        {/* ── LOGO ANIMATION PHASE ── */}
        {phase === "logo" && (
          <div className="w-full flex flex-col items-center">
            <canvas ref={canvasRef} className="w-full" style={{ height: 160 }} />
            <div className="text-[#003300] text-xs tracking-widest mt-2 animate-pulse">
              AETHON_SIM © 2025 · INITIALIZING...
            </div>
          </div>
        )}

        {/* ── LOGIN PHASE ── */}
        {(phase === "login" || phase === "denied") && (
          <div className="w-full flex flex-col items-center gap-0">
            {/* Static ASCII glitch top bar */}
            <div className="w-full text-center text-[10px] leading-none mb-4 select-none"
                 style={{ color: "#003300", fontFamily: "monospace", letterSpacing: "0.1em" }}>
              {"█▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀█"}
            </div>

            {/* Login box */}
            <div className="w-full border border-[#00ff44]/40 bg-[#000800]/95"
                 style={{ boxShadow: "0 0 40px rgba(0,255,68,0.12) inset, 0 0 60px rgba(0,255,68,0.06)" }}>
              {/* Logo header */}
              <div className="p-6 border-b border-[#00ff44]/20 flex flex-col items-center gap-2">
                <pre className="text-[9px] sm:text-[11px] leading-tight select-none whitespace-pre text-center"
                     style={{ color: "#00ff44", textShadow: "0 0 10px #00ff44" }}>{
`  █████╗ ███████╗████████╗██╗  ██╗ ██████╗ ███╗   ██╗
 ██╔══██╗██╔════╝╚══██╔══╝██║  ██║██╔═══██╗████╗  ██║
 ███████║█████╗     ██║   ███████║██║   ██║██╔██╗ ██║
 ██╔══██║██╔══╝     ██║   ██╔══██║██║   ██║██║╚██╗██║
 ██║  ██║███████╗   ██║   ██║  ██║╚██████╔╝██║ ╚████║
 ╚═╝  ╚═╝╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝`}</pre>
                <div className="text-[#00aa33] text-[10px] tracking-[0.3em] uppercase">
                  Living World Simulation System
                </div>
              </div>

              {/* System info */}
              <div className="px-6 pt-4 pb-2 border-b border-[#00ff44]/10">
                <div className="text-[#005500] text-xs tracking-widest">NEURAL_OBSERVER_TERMINAL</div>
                <div className="text-[#003300] text-[10px] mt-0.5">ACCESS RESTRICTED — AUTHORIZED USERS ONLY</div>
              </div>

              {/* Form */}
              <div className="p-6 space-y-4">
                {/* Username */}
                <div className="flex flex-col gap-1">
                  <label className="text-[#00aa33] text-xs tracking-widest">USERNAME:</label>
                  <div className="flex items-center border border-[#00ff44]/40 bg-black/60"
                       style={{ boxShadow: focusField === "user" ? "0 0 8px rgba(0,255,68,0.3) inset" : undefined }}>
                    <span className="text-[#005500] px-3 text-xs select-none">{">"}</span>
                    <input
                      ref={userInputRef}
                      type="text"
                      value={username}
                      onChange={e => setUsername(e.target.value.toUpperCase())}
                      onKeyDown={handleKeyDown}
                      onFocus={() => setFocusField("user")}
                      placeholder="ENTER USERNAME"
                      maxLength={20}
                      className="flex-1 bg-transparent text-[#00ff44] text-sm py-2 pr-3 outline-none placeholder:text-[#003300] uppercase tracking-widest"
                      style={{ fontFamily: "monospace", caretColor: "#00ff44" }}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="flex flex-col gap-1">
                  <label className="text-[#00aa33] text-xs tracking-widest">PASSWORD:</label>
                  <div className="flex items-center border border-[#00ff44]/40 bg-black/60"
                       style={{ boxShadow: focusField === "pass" ? "0 0 8px rgba(0,255,68,0.3) inset" : undefined }}>
                    <span className="text-[#005500] px-3 text-xs select-none">{">"}</span>
                    <input
                      ref={passInputRef}
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      onKeyDown={handleKeyDown}
                      onFocus={() => setFocusField("pass")}
                      placeholder="••••••••••"
                      maxLength={30}
                      className="flex-1 bg-transparent text-[#00ff44] text-sm py-2 pr-3 outline-none placeholder:text-[#003300] tracking-widest"
                      style={{ fontFamily: "monospace", caretColor: "#00ff44" }}
                      autoComplete="off"
                    />
                  </div>
                </div>

                {/* Error message */}
                {phase === "denied" && (
                  <div className="border border-[#ff4400]/60 bg-[#ff0000]/5 p-3 text-xs tracking-widest"
                       style={{ color: "#ff4400", textShadow: "0 0 8px #ff4400" }}>
                    <div className="font-bold">✕ ACCESS DENIED — INVALID CREDENTIALS</div>
                    {attempts >= 2 && !lockout && (
                      <div className="text-[#ff6600] mt-1">WARNING: {3 - attempts} attempt(s) remaining before lockout</div>
                    )}
                    {lockout && (
                      <div className="text-[#ff6600] mt-1">SECURITY LOCKOUT — RETRY IN {lockoutTimer}s</div>
                    )}
                  </div>
                )}

                {/* Lockout message */}
                {lockout && phase === "login" && (
                  <div className="border border-[#ff4400]/60 bg-[#ff0000]/5 p-3 text-xs tracking-widest"
                       style={{ color: "#ff4400" }}>
                    SECURITY LOCKOUT — RETRY IN {lockoutTimer}s
                  </div>
                )}

                {/* Login button */}
                <button
                  onClick={handleLogin}
                  disabled={lockout || phase === "denied"}
                  className="w-full py-2 border border-[#00ff44]/60 text-[#00ff44] text-sm tracking-[0.3em] uppercase hover:bg-[#00ff44]/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ fontFamily: "monospace", textShadow: "0 0 8px #00ff44" }}
                >
                  {phase === "denied" ? "ACCESS DENIED..." : lockout ? `LOCKED (${lockoutTimer}s)` : "[ AUTHENTICATE ]"}
                </button>

                <div className="text-[#003300] text-[10px] text-center tracking-widest">
                  PRESS ENTER TO NAVIGATE FIELDS
                </div>
              </div>
            </div>

            <div className="text-[#002200] text-[10px] mt-4 tracking-widest">
              {"█▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄█"}
            </div>
          </div>
        )}

        {/* ── BOOT SEQUENCE PHASE ── */}
        {phase === "booting" && (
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

            <div className="border border-[#00ff44]/30 bg-[#000800]/80"
                 style={{ boxShadow: "0 0 30px rgba(0,255,68,0.06) inset" }}>
              <div ref={containerRef}
                   className="p-4 space-y-0.5 text-xs leading-[1.6] overflow-y-auto"
                   style={{ maxHeight: "45vh", color: "#00cc33" }}>
                {visibleLines.map((line, i) => (
                  <div key={i}>
                    <span className="text-[#004400] mr-2">{">"}</span>
                    <span style={{
                      color: line.includes("[OK]") || line.includes("[DONE]") || line.includes("[PASS]") ? "#00ff44" :
                             line.includes("WARNING") ? "#ffcc00" :
                             line.includes("ONLINE") ? "#00ff88" :
                             "#00cc33"
                    }}>{line}</span>
                  </div>
                ))}
                {visibleLines.length < BOOT_LINES.length && (
                  <div>
                    <span className="text-[#004400] mr-2">{">"}</span>
                    <span style={{ opacity: showCursor ? 1 : 0, color: "#00ff44" }}>█</span>
                  </div>
                )}
              </div>
              <div className="border-t border-[#00ff44]/20 px-4 py-2 text-xs text-[#005500] tracking-widest">
                AUTHENTICATED AS: <span className="text-[#00aa33]">{username || "OBSERVER"}</span>
                <span className="ml-4 animate-pulse text-[#00aa33]">◉ SECURE SESSION ACTIVE</span>
              </div>
            </div>
          </div>
        )}

        {/* ── LOADING PHASE ── */}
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
                 style={{ boxShadow: "0 0 30px rgba(0,255,68,0.06) inset" }}>
              <div className="text-xs text-[#00aa33] tracking-widest text-center">
                LOADING WORLD SUBSTRATE — PLEASE STAND BY
              </div>

              {/* Loading bar */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 justify-center">
                  <span className="text-[#005500]">[</span>
                  <span className="font-mono text-xs text-[#00ff44]" style={{ letterSpacing: "0px" }}>{loadBar}</span>
                  <span className="text-[#005500]">]</span>
                  <span className="text-xs text-[#00aa33] w-10 text-right">{Math.floor(loadProgress)}%</span>
                </div>
                <div className="text-center text-xs text-[#005500] h-4 tracking-widest animate-pulse">
                  {loadStatus}
                </div>
              </div>

              {/* Sub-stats */}
              <div className="grid grid-cols-3 gap-4 border-t border-[#00ff44]/10 pt-4">
                {[
                  { label: "AGENTS", val: `${Math.floor(loadProgress * 3)}/300` },
                  { label: "REGIONS", val: `${Math.min(15, Math.floor(loadProgress / 6.7))}/15` },
                  { label: "EVENTS", val: Math.floor(loadProgress * 1.2).toString() },
                ].map(item => (
                  <div key={item.label} className="text-center">
                    <div className="text-[#003300] text-[10px] tracking-widest">{item.label}</div>
                    <div className="text-[#00ff44] text-sm font-bold">{item.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-[#002200] text-[10px] py-3 tracking-widest">
          AETHON_SIM © 2025 · ALL TIMELINES MONITORED · AGENT ACTIVITY: NOMINAL
        </div>
      </div>
    </div>
  );
}
