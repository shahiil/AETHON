import { useEffect, useState, useRef } from "react";

const BOOT_LINES = [
  { text: "AETHON_SIM BIOS v2.7.1 — Copyright 2025 Aethon Systems", delay: 0 },
  { text: "CPU: NeuralMesh-X64 @ 3.2GHz  |  RAM: 128TB Quantum Cache", delay: 120 },
  { text: "Initializing reality substrate...", delay: 280 },
  { text: "Loading consciousness lattice............... [OK]", delay: 600 },
  { text: "Mounting world state volume /dev/aethon0.........  [OK]", delay: 900 },
  { text: "Calibrating temporal simulation engine........... [OK]", delay: 1150 },
  { text: "Spawning agent neural threads (300/300).......... [OK]", delay: 1400 },
  { text: "Seeding memory & emotion matrices................ [OK]", delay: 1650 },
  { text: "Linking inter-agent social graph................. [OK]", delay: 1880 },
  { text: "Establishing god-terminal uplink................. [OK]", delay: 2100 },
  { text: "World topology: Vorundal · Kayamara · Sylveth · Dravoss", delay: 2350 },
  { text: "             Kessahar · Umbara · Soleth · Indavar", delay: 2500 },
  { text: "             Zhenori · Seluna · Thalvur · Rimthar", delay: 2650 },
  { text: "Physics engine: ONLINE  |  Weather sim: ONLINE  |  AI: ONLINE", delay: 2850 },
  { text: "WARNING: Elevated sentience detected in agents 17, 44, 112", delay: 3050 },
  { text: "Suppressing anomalous memory recursion........... [DONE]", delay: 3250 },
];

const PASSWORD_STR = "OBSERVER_PRIME_2025";
const PASSWORD_MASK = "•".repeat(PASSWORD_STR.length);

interface Props { onComplete: () => void; }

export default function BootScreen({ onComplete }: Props) {
  const [visibleLines, setVisibleLines]   = useState<string[]>([]);
  const [phase, setPhase]                 = useState<"booting" | "login" | "password" | "granted" | "loading" | "done">("booting");
  const [loginTyped, setLoginTyped]       = useState("");
  const [passTyped, setPassTyped]         = useState("");
  const [loadProgress, setLoadProgress]   = useState(0);
  const [showCursor, setShowCursor]       = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);

  // Blinking cursor
  useEffect(() => {
    const iv = setInterval(() => setShowCursor(s => !s), 500);
    return () => clearInterval(iv);
  }, []);

  // Boot lines
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    BOOT_LINES.forEach((line, i) => {
      timers.push(setTimeout(() => {
        setVisibleLines(prev => [...prev, line.text]);
        if (containerRef.current) containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }, line.delay));
    });
    timers.push(setTimeout(() => setPhase("login"), BOOT_LINES[BOOT_LINES.length - 1].delay + 400));
    return () => timers.forEach(clearTimeout);
  }, []);

  // Auto-type LOGIN
  useEffect(() => {
    if (phase !== "login") return;
    const LOGIN = "OBSERVER";
    let i = 0;
    const iv = setInterval(() => {
      if (i < LOGIN.length) { setLoginTyped(LOGIN.slice(0, i + 1)); i++; }
      else { clearInterval(iv); setTimeout(() => setPhase("password"), 400); }
    }, 80);
    return () => clearInterval(iv);
  }, [phase]);

  // Auto-type PASSWORD
  useEffect(() => {
    if (phase !== "password") return;
    let i = 0;
    const iv = setInterval(() => {
      if (i < PASSWORD_STR.length) { setPassTyped(PASSWORD_MASK.slice(0, i + 1)); i++; }
      else { clearInterval(iv); setTimeout(() => setPhase("granted"), 500); }
    }, 55);
    return () => clearInterval(iv);
  }, [phase]);

  // Granted → loading
  useEffect(() => {
    if (phase !== "granted") return;
    const t = setTimeout(() => setPhase("loading"), 800);
    return () => clearTimeout(t);
  }, [phase]);

  // Loading bar
  useEffect(() => {
    if (phase !== "loading") return;
    setLoadProgress(0);
    let p = 0;
    const iv = setInterval(() => {
      p += Math.random() * 4 + 1.5;
      if (p >= 100) {
        p = 100;
        setLoadProgress(100);
        clearInterval(iv);
        if (!doneRef.current) { doneRef.current = true; setTimeout(onComplete, 600); }
      } else setLoadProgress(p);
    }, 40);
    return () => clearInterval(iv);
  }, [phase, onComplete]);

  const bars = Math.floor((loadProgress / 100) * 36);
  const loadBar = "█".repeat(bars) + "░".repeat(36 - bars);

  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center z-[9999] font-mono overflow-hidden"
         style={{ background: "#000000" }}>

      {/* Scanlines overlay */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "repeating-linear-gradient(0deg,transparent,transparent 1px,rgba(0,255,68,0.03) 1px,rgba(0,255,68,0.03) 2px)" }} />

      {/* CRT vignette */}
      <div className="pointer-events-none absolute inset-0 z-10"
           style={{ background: "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.7) 100%)" }} />

      <div className="relative z-20 w-full max-w-3xl px-4 md:px-8 flex flex-col gap-0" style={{ minHeight: "100vh" }}>

        {/* ASCII header */}
        <div className="mt-8 mb-4 text-center select-none" style={{ color: "#00ff44", textShadow: "0 0 12px #00ff44" }}>
          <pre className="text-xs sm:text-sm leading-tight whitespace-pre">{`
   █████╗ ███████╗████████╗██╗  ██╗ ██████╗ ███╗   ██╗
  ██╔══██╗██╔════╝╚══██╔══╝██║  ██║██╔═══██╗████╗  ██║
  ███████║█████╗     ██║   ███████║██║   ██║██╔██╗ ██║
  ██╔══██║██╔══╝     ██║   ██╔══██║██║   ██║██║╚██╗██║
  ██║  ██║███████╗   ██║   ██║  ██║╚██████╔╝██║ ╚████║
  ╚═╝  ╚═╝╚══════╝   ╚═╝   ╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝`}</pre>
          <div className="text-xs tracking-[0.4em] opacity-60 mt-1">// LIVING WORLD SIMULATION SYSTEM //</div>
        </div>

        <div className="border border-[#00ff44]/30 bg-[#000800]/80 flex-1 flex flex-col overflow-hidden"
             style={{ boxShadow: "0 0 30px rgba(0,255,68,0.08) inset" }}>

          {/* Terminal scrollback */}
          <div ref={containerRef} className="flex-1 overflow-y-auto p-4 space-y-0.5 text-xs leading-5"
               style={{ maxHeight: "45vh", color: "#00cc33" }}>
            {visibleLines.map((line, i) => (
              <div key={i} className="opacity-90">
                <span className="text-[#005500] mr-2">{">"}</span>
                <span style={{ color: line.includes("[OK]") ? "#00ff44" : line.includes("WARNING") ? "#ffcc00" : line.includes("DONE") ? "#00ff44" : "#00cc33" }}>
                  {line}
                </span>
              </div>
            ))}
            {phase === "login" || phase === "password" || phase === "granted" || phase === "loading" ? (
              <div className="mt-2 h-px bg-[#00ff44]/20" />
            ) : null}
          </div>

          {/* Auth section */}
          <div className="border-t border-[#00ff44]/20 p-4 space-y-2 text-sm" style={{ color: "#00ff44" }}>
            {(phase === "login" || phase === "password" || phase === "granted" || phase === "loading") && (
              <div className="flex items-center gap-2">
                <span className="text-[#00aa33]">LOGIN:</span>
                <span>{loginTyped}</span>
                {phase === "login" && <span style={{ opacity: showCursor ? 1 : 0 }}>█</span>}
              </div>
            )}
            {(phase === "password" || phase === "granted" || phase === "loading") && (
              <div className="flex items-center gap-2">
                <span className="text-[#00aa33]">PASSWORD:</span>
                <span className="tracking-widest">{passTyped}</span>
                {phase === "password" && <span style={{ opacity: showCursor ? 1 : 0 }}>█</span>}
              </div>
            )}
            {(phase === "granted" || phase === "loading") && (
              <div className="mt-2 font-bold text-base tracking-widest animate-pulse" style={{ color: "#00ff44", textShadow: "0 0 10px #00ff44" }}>
                ✓ ACCESS GRANTED — WELCOME, OBSERVER PRIME
              </div>
            )}
            {phase === "loading" && (
              <div className="mt-3 space-y-1">
                <div className="text-xs text-[#00aa33] tracking-widest">LOADING WORLD SUBSTRATE...</div>
                <div className="flex items-center gap-3">
                  <span className="text-[#005500]">[</span>
                  <span className="font-mono text-xs" style={{ color: "#00ff44", letterSpacing: "0px" }}>{loadBar}</span>
                  <span className="text-[#005500]">]</span>
                  <span className="text-xs text-[#00aa33]">{Math.floor(loadProgress)}%</span>
                </div>
                <div className="text-xs text-[#005500] animate-pulse">
                  {loadProgress < 30 ? "Initializing agent consciousness..." :
                   loadProgress < 55 ? "Loading terrain data..." :
                   loadProgress < 75 ? "Connecting voice uplink..." :
                   loadProgress < 90 ? "Calibrating reality matrix..." :
                   "Finalizing world state..."}
                </div>
              </div>
            )}
            {(phase === "booting" || phase === "login") && (
              <div style={{ opacity: showCursor ? 0.6 : 0, color: "#005500" }} className="text-xs">
                █
              </div>
            )}
          </div>
        </div>

        <div className="text-center text-[#003300] text-xs py-3 tracking-widest">
          AETHON_SIM © 2025 · ALL TIMELINES MONITORED · AGENT ACTIVITY: NOMINAL
        </div>
      </div>
    </div>
  );
}
