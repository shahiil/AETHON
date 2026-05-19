import { useEffect, useRef, useState, useCallback } from "react";

type AgentSprite = {
  id: number; name: string; lat: number; lng: number;
  status: string; health: number; region: string;
  gender: string; mood: string; occupation: string; age: number;
  partner: string | null; children: number;
  wx: number; wz: number;
};
type ChatMsg = { role: "self" | "other"; text: string };

const SCALE       = 4;
const CAM_H       = 1.7;
const AGENT_H     = 1.9;
const FOV         = Math.PI * 0.56;
const RENDER_DIST = 180;
const MOVE_SPEED  = 16;
const TURN_SPEED  = 1.9;
const LOOK_SPEED  = 0.0022;
const PITCH_LIMIT = 0.42;
const INTERACT_DIST = 9;

function latLngToWorld(lat: number, lng: number) { return { wx: lng * SCALE, wz: -lat * SCALE }; }
function worldToLatLng(wx: number, wz: number)   { return { lat: -wz / SCALE, lng: wx / SCALE }; }

// ── Terrain noise (multi-octave sine waves) ────────────────────────
function terrainH(wx: number, wz: number): number {
  return (
    Math.sin(wx * 0.0028 + 0.5)  * 28 +
    Math.sin(wz * 0.0022 + 1.1)  * 22 +
    Math.sin((wx + wz) * 0.006 + 2.3) * 14 +
    Math.sin(wx * 0.012 - 0.7)   * 7  +
    Math.sin(wz * 0.018 + 0.4)   * 5  +
    Math.sin((wx - wz) * 0.009 + 3.1) * 4
  );
}
function getTerrainColorShift(wx: number, wz: number): number {
  const h = terrainH(wx, wz);
  return Math.max(0, Math.min(1, (h + 40) / 80));
}

const REGION_BOUNDS = [
  { native: "VORUNDAL",  latMin: 25,  latMax: 60,  lngMin: -130, lngMax: -60 },
  { native: "KAYAMARA",  latMin: -55, latMax: 15,  lngMin: -80,  lngMax: -35 },
  { native: "SYLVETH",   latMin: 36,  latMax: 60,  lngMin: -10,  lngMax: 20  },
  { native: "DRAVOSS",   latMin: 44,  latMax: 65,  lngMin: 20,   lngMax: 45  },
  { native: "KESSAHAR",  latMin: 15,  latMax: 42,  lngMin: 32,   lngMax: 65  },
  { native: "UMBARA",    latMin: -35, latMax: 15,  lngMin: -18,  lngMax: 50  },
  { native: "SOLETH",    latMin: 15,  latMax: 38,  lngMin: -18,  lngMax: 40  },
  { native: "INDAVAR",   latMin: 5,   latMax: 35,  lngMin: 60,   lngMax: 95  },
  { native: "ZHENORI",   latMin: 20,  latMax: 55,  lngMin: 95,   lngMax: 145 },
  { native: "THALVUR",   latMin: -47, latMax: -10, lngMin: 110,  lngMax: 180 },
];
function getRegion(lat: number, lng: number) {
  return REGION_BOUNDS.find(r => lat >= r.latMin && lat <= r.latMax && lng >= r.lngMin && lng <= r.lngMax);
}

// ── World objects (deterministic seeding) ─────────────────────────
type WorldObj = { wx: number; wz: number; type: "tree" | "pine" | "rock" | "bigrock" | "campfire" | "ruin"; scale: number };
const WORLD_OBJECTS: WorldObj[] = (() => {
  const list: WorldObj[] = [];
  let s = 987654321;
  const rng = () => { s = (s * 1664525 + 1013904223) & 0x7fffffff; return (s >>> 0) / 0x7fffffff; };
  for (let i = 0; i < 700; i++) {
    const lat = rng() * 155 - 77, lng = rng() * 358 - 179;
    const t = rng() < 0.5 ? "tree" : "pine";
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: t, scale: 0.5 + rng() * 1.3 });
  }
  for (let i = 0; i < 400; i++) {
    const lat = rng() * 155 - 77, lng = rng() * 358 - 179;
    const t = rng() < 0.7 ? "rock" : "bigrock";
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: t, scale: 0.3 + rng() * 0.9 });
  }
  for (let i = 0; i < 80; i++) {
    const lat = rng() * 155 - 77, lng = rng() * 358 - 179;
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: "campfire", scale: 0.6 + rng() * 0.4 });
  }
  for (let i = 0; i < 50; i++) {
    const lat = rng() * 155 - 77, lng = rng() * 358 - 179;
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: "ruin", scale: 0.8 + rng() * 1.4 });
  }
  return list;
})();

// Stars
const STARS = Array.from({ length: 280 }, (_, i) => ({
  nx: Math.random(), y: Math.random() * 0.88,
  r: i < 20 ? 2 : Math.random() < 0.12 ? 1.5 : 0.8,
  b: 0.2 + Math.random() * 0.8,
  twinkle: Math.random() * Math.PI * 2,
}));

// Mood greetings
function getMoodGreeting(agent: AgentSprite): string {
  const fn = agent.name.split(" ")[0];
  const occ = agent.occupation.toLowerCase();
  const isChild = agent.age <= 12;
  const isElder = agent.age >= 65;
  const partnerHint = agent.partner ? ` My ${agent.age < 30 ? "partner" : "spouse"} ${agent.partner} was just asking about strangers on the road.` : "";
  const map: Record<string, string> = {
    happy:    `*looks up brightly* "Well met! I'm ${fn}. Fine day, isn't it?"${partnerHint}`,
    angry:    `*eyes you warily* "${isElder ? "State your business." : `What do you want? I'm mid-${occ}.`}"`,
    sad:      `*sighs* "...Hello. I'm ${fn}. Forgive me — it's been one of those days."`,
    anxious:  `*startles* "Oh! Sorry — I'm ${fn}. Is something wrong on the road?"`,
    excited:  `*waves eagerly* "A traveler! Come, come — I'm ${fn}. You picked a fine time!"`,
    lovesick: `*snaps out of a daydream* "Hmm? Oh, forgive me. I'm ${fn}. My thoughts were... elsewhere."`,
    bored:    `*perks up immediately* "Oh, someone to talk to. Name's ${fn}. Sit down if you like."`,
    proud:    `*stands tall* "Greetings. ${fn} is the name. ${isChild ? "I just learned something amazing!" : occ.charAt(0).toUpperCase() + occ.slice(1) + " of this region."}"`,
    grieving: `*looks up with tired eyes* "${fn}. It's been... a hard time. Do you bring news?"`,
    content:  `*nods* "Afternoon. I'm ${fn}. Just passing through, are you?"`,
    hopeful:  `*smiles warmly* "Good day! I'm ${fn}. Are you perhaps from the east road?"`,
    fearful:  `*steps back* "I mean no trouble. I'm ${fn}. Just a simple ${occ}."`,
    tired:    `*yawns, rubbing eyes* "Hm? Oh, hello. ${fn}. Haven't slept well."`,
  };
  return map[agent.mood] ?? `*looks up* "Hello there. I'm ${fn}."`;
}

// ── Drawing functions ──────────────────────────────────────────────
function drawHuman(ctx: CanvasRenderingContext2D, sx: number, headY: number, feetY: number, alpha: number, agent: AgentSprite, ts: number) {
  const h = feetY - headY;
  if (h < 4) return;
  const health = agent.health;
  const isChild = agent.age <= 12;
  const isElder = agent.age >= 65;

  const gVal = Math.min(240, Math.floor((health / 100) * 220 * alpha));
  const glowA = Math.min(0.6, alpha * 0.5);

  ctx.strokeStyle = `rgba(0,${gVal},${Math.floor(gVal * 0.3)},${alpha})`;
  ctx.lineWidth = Math.max(0.6, h * (isChild ? 0.022 : 0.024));
  ctx.shadowColor = `rgba(0,${gVal},${Math.floor(gVal * 0.2)},${glowA})`;
  ctx.shadowBlur  = Math.min(10, h * 0.32);

  const scale  = isChild ? 0.72 : isElder ? 0.92 : 1.0;
  const headR  = h * 0.1 * scale;
  const headCY = headY + headR;
  const neckY  = headCY + headR;
  const shouldY = neckY + h * 0.05 * scale;
  const hipY   = shouldY + h * 0.28 * scale;
  const sw     = h * (agent.gender === "Female" ? 0.11 : 0.16) * scale;
  const hw     = h * (agent.gender === "Female" ? 0.095 : 0.08) * scale;

  const sway   = Math.sin(ts * 0.001 + agent.id * 1.37) * h * 0.008;
  const armSw  = Math.sin(ts * 0.0014 + agent.id * 0.9) * h * 0.042;
  const legSw  = Math.sin(ts * 0.0018 + agent.id * 1.1) * h * 0.025;

  // Head
  ctx.beginPath();
  ctx.arc(sx + sway, headCY, headR, 0, Math.PI * 2);
  ctx.stroke();

  // Hair dots for female / child
  if (agent.gender === "Female" || isChild) {
    ctx.fillStyle = `rgba(0,${Math.floor(gVal * 0.7)},0,${alpha * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx + sway, headCY - headR * 0.6, headR * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spine
  ctx.beginPath();
  ctx.moveTo(sx + sway, neckY);
  ctx.lineTo(sx, hipY);
  ctx.stroke();

  // Shoulders
  ctx.beginPath();
  ctx.moveTo(sx + sway - sw, shouldY);
  ctx.lineTo(sx + sway + sw, shouldY);
  ctx.stroke();

  // Arms
  ctx.beginPath();
  ctx.moveTo(sx + sway - sw, shouldY);
  ctx.lineTo(sx - sw * 0.6 - armSw, hipY - h * 0.03);
  ctx.moveTo(sx + sway + sw, shouldY);
  ctx.lineTo(sx + sw * 0.6 + armSw, hipY - h * 0.03);
  ctx.stroke();

  // Female hip
  if (agent.gender === "Female") {
    ctx.beginPath();
    ctx.moveTo(sx - hw * 1.15, hipY);
    ctx.lineTo(sx + hw * 1.15, hipY);
    ctx.stroke();
  }

  // Legs
  ctx.beginPath();
  ctx.moveTo(sx - hw, hipY);
  ctx.lineTo(sx - hw * 0.3 - legSw * 0.5, feetY);
  ctx.moveTo(sx + hw, hipY);
  ctx.lineTo(sx + hw * 0.3 + legSw * 0.5, feetY);
  ctx.stroke();

  ctx.shadowBlur = 0;
}

function drawTree(ctx: CanvasRenderingContext2D, sx: number, headY: number, feetY: number, alpha: number, scale: number) {
  const h = feetY - headY;
  if (h < 4) return;
  const w       = h * (0.5 + scale * 0.1);
  const trunkH  = h * 0.32;
  const tg      = Math.floor(60 + scale * 30);

  ctx.strokeStyle = `rgba(0,${Math.floor(30 * alpha)},0,${alpha * 0.9})`;
  ctx.lineWidth   = Math.max(1, h * 0.045);
  ctx.beginPath(); ctx.moveTo(sx, feetY); ctx.lineTo(sx, feetY - trunkH); ctx.stroke();

  ctx.fillStyle = `rgba(0,${Math.floor(tg * alpha)},0,${alpha * 0.82})`;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.52, feetY - trunkH + h * 0.06);
  ctx.lineTo(sx + w * 0.52, feetY - trunkH + h * 0.06);
  ctx.lineTo(sx, headY + h * 0.18); ctx.closePath(); ctx.fill();

  ctx.fillStyle = `rgba(0,${Math.floor(tg * 0.72 * alpha)},0,${alpha * 0.72})`;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.35, feetY - trunkH - h * 0.08);
  ctx.lineTo(sx + w * 0.35, feetY - trunkH - h * 0.08);
  ctx.lineTo(sx, headY); ctx.closePath(); ctx.fill();
}

function drawPine(ctx: CanvasRenderingContext2D, sx: number, headY: number, feetY: number, alpha: number, scale: number) {
  const h = feetY - headY;
  if (h < 4) return;
  const trunkH = h * 0.2;
  ctx.strokeStyle = `rgba(0,${Math.floor(22 * alpha)},0,${alpha * 0.85})`;
  ctx.lineWidth   = Math.max(0.8, h * 0.035);
  ctx.beginPath(); ctx.moveTo(sx, feetY); ctx.lineTo(sx, feetY - trunkH); ctx.stroke();

  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const ly   = feetY - trunkH - (i / layers) * (h - trunkH);
    const lw   = (1 - i / layers * 0.7) * h * 0.32 * scale;
    const gv   = Math.floor((50 + i * 10) * alpha);
    ctx.fillStyle = `rgba(0,${gv},0,${alpha * (0.85 - i * 0.05)})`;
    ctx.beginPath();
    ctx.moveTo(sx - lw, ly + h * 0.06);
    ctx.lineTo(sx + lw, ly + h * 0.06);
    ctx.lineTo(sx, ly - h * 0.14); ctx.closePath(); ctx.fill();
  }
}

function drawRock(ctx: CanvasRenderingContext2D, sx: number, feetY: number, projSize: number, alpha: number, scale: number, big = false) {
  const rw = projSize * scale * (big ? 0.75 : 0.5);
  const rh = rw * (big ? 0.55 : 0.4);
  if (rw < 2) return;
  const gv = Math.floor(40 * alpha);
  ctx.fillStyle   = `rgba(0,${gv},0,${alpha * 0.7})`;
  ctx.strokeStyle = `rgba(0,${Math.floor(gv * 1.8)},0,${alpha * 0.4})`;
  ctx.lineWidth   = Math.max(0.4, rw * 0.045);
  ctx.beginPath();
  ctx.ellipse(sx, feetY - rh * 0.4, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  if (big) {
    ctx.fillStyle = `rgba(0,${Math.floor(gv * 0.6)},0,${alpha * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(sx - rw * 0.15, feetY - rh * 0.7, rw * 0.3, rh * 0.35, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx: CanvasRenderingContext2D, sx: number, feetY: number, projSize: number, alpha: number, ts: number, id: number) {
  const s = projSize * 0.22;
  if (s < 2) return;
  const flicker = 0.7 + Math.sin(ts * 0.008 + id * 2.3) * 0.3;

  // Logs
  ctx.strokeStyle = `rgba(0,${Math.floor(28 * alpha)},0,${alpha * 0.8})`;
  ctx.lineWidth = Math.max(1, s * 0.3);
  ctx.beginPath();
  ctx.moveTo(sx - s * 0.6, feetY); ctx.lineTo(sx + s * 0.3, feetY - s * 0.4);
  ctx.moveTo(sx + s * 0.6, feetY); ctx.lineTo(sx - s * 0.3, feetY - s * 0.4);
  ctx.stroke();

  // Flame glow
  const grd = ctx.createRadialGradient(sx, feetY - s, 0, sx, feetY - s, s * 1.8 * flicker);
  grd.addColorStop(0, `rgba(0,255,80,${alpha * 0.6})`);
  grd.addColorStop(0.4, `rgba(0,180,40,${alpha * 0.25})`);
  grd.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(sx, feetY - s, s * 1.8 * flicker, 0, Math.PI * 2);
  ctx.fill();

  // Flame core
  ctx.fillStyle = `rgba(0,255,100,${alpha * 0.7 * flicker})`;
  ctx.beginPath();
  ctx.moveTo(sx, feetY - s * 2.5 * flicker);
  ctx.lineTo(sx - s * 0.4, feetY - s * 0.3);
  ctx.lineTo(sx + s * 0.4, feetY - s * 0.3);
  ctx.closePath(); ctx.fill();
}

function drawRuin(ctx: CanvasRenderingContext2D, sx: number, headY: number, feetY: number, alpha: number, scale: number) {
  const h = feetY - headY;
  if (h < 5) return;
  const w = h * 0.55 * scale;
  ctx.strokeStyle = `rgba(0,${Math.floor(60 * alpha)},0,${alpha * 0.65})`;
  ctx.fillStyle   = `rgba(0,${Math.floor(12 * alpha)},0,${alpha * 0.5})`;
  ctx.lineWidth   = Math.max(0.8, h * 0.03);

  // Left wall
  ctx.beginPath();
  ctx.rect(sx - w, headY + h * 0.3, w * 0.25, h * 0.7);
  ctx.fill(); ctx.stroke();

  // Right partial wall
  ctx.beginPath();
  ctx.rect(sx + w * 0.6, headY + h * 0.55, w * 0.22, h * 0.45);
  ctx.fill(); ctx.stroke();

  // Rubble
  ctx.fillStyle = `rgba(0,${Math.floor(25 * alpha)},0,${alpha * 0.4})`;
  ctx.beginPath();
  ctx.ellipse(sx, feetY - h * 0.05, w * 0.5, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ── Component ───────────────────────────────────────────────────────
export default function World3D() {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase]           = useState<"start" | "playing" | "paused">("start");
  const [playerRegion, setPlayerRegion] = useState("AETHON");
  const [nearbyAgent, setNearbyAgent]   = useState<AgentSprite | null>(null);
  const [chatOpen, setChatOpen]         = useState(false);
  const [chatAgent, setChatAgent]       = useState<AgentSprite | null>(null);
  const [chatMsgs, setChatMsgs]         = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput]       = useState("");
  const [chatStreaming, setChatStreaming] = useState(false);
  const [isMobile, setIsMobile]         = useState(false);

  const cam         = useRef({ x: 5 * SCALE, z: -20 * SCALE, angle: 0, pitch: 0 });
  const keys        = useRef(new Set<string>());
  const agentsRef   = useRef<AgentSprite[]>([]);
  const nearbyRef   = useRef<AgentSprite | null>(null);
  const chatOpenRef = useRef(false);
  const chatAgentRef= useRef<AgentSprite | null>(null);
  const chatMsgsRef = useRef<ChatMsg[]>([]);
  const chatStreamAcc = useRef("");
  const rafRef      = useRef(0);
  const lastTime    = useRef(0);
  const mouseRef    = useRef({ active: false });
  const chatInputRef= useRef<HTMLInputElement>(null);
  const chatEndRef  = useRef<HTMLDivElement>(null);

  // Touch state
  const joystickRef = useRef<{ active: boolean; startX: number; startY: number; dx: number; dy: number }>({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });
  const lookTouchRef= useRef<{ active: boolean; lastX: number; lastY: number; id: number }>({ active: false, lastX: 0, lastY: 0, id: -1 });
  const joystickUIRef = useRef<{ cx: number; cy: number; visible: boolean }>({ cx: 0, cy: 0, visible: false });

  chatOpenRef.current  = chatOpen;
  chatAgentRef.current = chatAgent;
  chatMsgsRef.current  = chatMsgs;

  useEffect(() => {
    setIsMobile(window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768);
  }, []);

  const fetchAgents = useCallback(() => {
    fetch("/api/world/map")
      .then(r => r.json())
      .then((data: (AgentSprite & { isAlive?: boolean })[]) => {
        agentsRef.current = data.map(a => ({ ...a, ...latLngToWorld(a.lat, a.lng) }));
      }).catch(() => {});
  }, []);

  useEffect(() => { fetchAgents(); const iv = setInterval(fetchAgents, 5000); return () => clearInterval(iv); }, [fetchAgents]);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatMsgs]);

  const openChat = useCallback((agent: AgentSprite) => {
    const greeting = getMoodGreeting(agent);
    setChatAgent(agent);
    setChatMsgs([{ role: "other", text: greeting }]);
    setChatInput("");
    setChatOpen(true);
    setTimeout(() => chatInputRef.current?.focus(), 80);
  }, []);

  const closeChat = useCallback(() => {
    setChatOpen(false);
    setChatStreaming(false);
    chatStreamAcc.current = "";
  }, []);

  const sendSpeak = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const text  = chatInput.trim();
    const agent = chatAgentRef.current;
    if (!text || !agent || chatStreaming) return;
    setChatInput("");
    const history = chatMsgsRef.current.map(m => ({ role: m.role === "self" ? "user" : "assistant" as "user" | "assistant", content: m.text }));
    setChatMsgs(prev => [...prev, { role: "self", text }, { role: "other", text: "" }]);
    setChatStreaming(true);
    chatStreamAcc.current = "";
    try {
      const resp = await fetch(`/api/agents/${agent.id}/speak`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const reader = resp.body?.getReader();
      if (!reader) throw new Error("no reader");
      const dec = new TextDecoder(); let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const p = JSON.parse(line.slice(6));
            if (p.content) { chatStreamAcc.current += p.content; const acc = chatStreamAcc.current; setChatMsgs(prev => [...prev.slice(0, -1), { role: "other", text: acc }]); }
            if (p.done) { const final = chatStreamAcc.current; setChatMsgs(prev => [...prev.slice(0, -1), { role: "other", text: final }]); setChatStreaming(false); chatStreamAcc.current = ""; }
          } catch { /* skip */ }
        }
      }
    } catch { setChatStreaming(false); }
  }, [chatInput, chatStreaming]);

  // ── Main render loop ────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") { cancelAnimationFrame(rafRef.current); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let nearbyTimer = 0;

    const loop = (ts: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min((ts - lastTime.current) / 1000, 0.05);
      lastTime.current = ts;
      const W = canvas.width, H = canvas.height;
      if (W === 0 || H === 0) return;

      const pitchPixels = cam.current.pitch * (W / 2) / Math.tan(FOV / 2);
      const H2 = Math.floor(H / 2) + pitchPixels;
      const focal = (W / 2) / Math.tan(FOV / 2);

      // ── Movement ─────────────────────────────────────────────
      if (!chatOpenRef.current) {
        const ks   = keys.current;
        const cos  = Math.cos(cam.current.angle);
        const sin  = Math.sin(cam.current.angle);
        const jx   = joystickRef.current.dx;
        const jy   = joystickRef.current.dy;

        // Forward = W or joystick up
        if (ks.has("w") || ks.has("arrowup") || jy < -0.15) {
          const m = jy < -0.15 ? Math.abs(jy) : 1;
          cam.current.x -= cos * MOVE_SPEED * dt * m;
          cam.current.z -= sin * MOVE_SPEED * dt * m;
        }
        // Backward = S or joystick down
        if (ks.has("s") || ks.has("arrowdown") || jy > 0.15) {
          const m = jy > 0.15 ? jy : 1;
          cam.current.x += cos * MOVE_SPEED * dt * m;
          cam.current.z += sin * MOVE_SPEED * dt * m;
        }
        // Strafe left = A (perpendicular left of forward)
        if (ks.has("a") || jx < -0.15) {
          const m = jx < -0.15 ? Math.abs(jx) : 1;
          cam.current.x += sin * MOVE_SPEED * dt * 0.78 * m;
          cam.current.z -= cos * MOVE_SPEED * dt * 0.78 * m;
        }
        // Strafe right = D (perpendicular right of forward)
        if (ks.has("d") || jx > 0.15) {
          const m = jx > 0.15 ? jx : 1;
          cam.current.x -= sin * MOVE_SPEED * dt * 0.78 * m;
          cam.current.z += cos * MOVE_SPEED * dt * 0.78 * m;
        }
        // Arrow key turning
        if (ks.has("arrowleft"))  cam.current.angle -= TURN_SPEED * dt;
        if (ks.has("arrowright")) cam.current.angle += TURN_SPEED * dt;
        // Clamp pitch
        cam.current.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, cam.current.pitch));
      }

      // ── Sky ───────────────────────────────────────────────────
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H2);
      skyGrad.addColorStop(0, "#000000");
      skyGrad.addColorStop(0.5, "#000801");
      skyGrad.addColorStop(0.8, "#010d01");
      skyGrad.addColorStop(1, "#021402");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, Math.max(0, H2 + 20));

      // Stars (scroll with yaw)
      const angleOff = ((cam.current.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      for (const s of STARS) {
        const twink = 0.3 + Math.abs(Math.sin(ts * 0.001 + s.twinkle)) * 0.7;
        const sx2 = ((s.nx + angleOff / (Math.PI * 2)) % 1) * W;
        const sy2 = s.y * H2 - pitchPixels * 0.4;
        if (sy2 < 0 || sy2 > H2) continue;
        ctx.fillStyle = `rgba(0,255,80,${s.b * 0.45 * twink})`;
        ctx.fillRect(sx2, sy2, s.r, s.r);
      }

      // Nebula bands
      const neb = ctx.createLinearGradient(0, H2 * 0.25, W, H2 * 0.55);
      neb.addColorStop(0, "rgba(0,30,5,0)");
      neb.addColorStop(0.4, "rgba(0,18,3,0.06)");
      neb.addColorStop(0.6, "rgba(0,30,5,0.04)");
      neb.addColorStop(1, "rgba(0,30,5,0)");
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, W, H2);

      // Moon
      const moonX = W * 0.8 - (angleOff / (Math.PI * 2)) * W * 0.18;
      const moonY = Math.max(H * 0.06, H2 * 0.22 - pitchPixels * 0.3);
      const mr = Math.max(12, W * 0.016);
      const mg = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, mr * 2.5);
      mg.addColorStop(0,   "rgba(0,200,0,0.28)");
      mg.addColorStop(0.4, "rgba(0,120,0,0.14)");
      mg.addColorStop(1,   "rgba(0,0,0,0)");
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(moonX, moonY, mr * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(0,180,0,0.18)";
      ctx.beginPath(); ctx.arc(moonX, moonY, mr, 0, Math.PI * 2); ctx.fill();

      // ── Terrain horizon ─────────────────────────────────────
      const camTerrainH = terrainH(cam.current.x, cam.current.z);

      // Ground gradient
      const grdGrad = ctx.createLinearGradient(0, H2, 0, H);
      grdGrad.addColorStop(0,   "#011001");
      grdGrad.addColorStop(0.25,"#021502");
      grdGrad.addColorStop(0.7, "#041d04");
      grdGrad.addColorStop(1,   "#071f07");
      ctx.fillStyle = grdGrad;
      ctx.fillRect(0, 0, W, H);

      // Terrain silhouette — trace horizon line per column
      ctx.beginPath();
      ctx.moveTo(-1, -1);
      const STEP = 3;
      for (let col = 0; col <= W + STEP; col += STEP) {
        const screenX = col - W / 2;
        const rayAng  = Math.atan2(screenX, focal) + cam.current.angle;
        const sampleDist = 90;
        const tx = cam.current.x + Math.cos(rayAng) * sampleDist;
        const tz = cam.current.z + Math.sin(rayAng) * sampleDist;
        const th  = terrainH(tx, tz) - camTerrainH;
        const hy  = H2 - (th / sampleDist) * focal * 0.55;
        ctx.lineTo(col, Math.max(0, Math.min(H * 0.95, hy)));
      }
      ctx.lineTo(W + 1, -1);
      ctx.closePath();
      ctx.fillStyle = "#000000";
      ctx.fill();

      // Redraw sky gradient over terrain sky portion
      const skyGrad2 = ctx.createLinearGradient(0, 0, 0, H2);
      skyGrad2.addColorStop(0, "rgba(0,0,0,0.85)");
      skyGrad2.addColorStop(0.9, "rgba(0,12,1,0.3)");
      skyGrad2.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = skyGrad2;
      ctx.fillRect(0, 0, W, Math.max(0, H2));

      // Horizon glow
      const hgr = ctx.createLinearGradient(0, H2 - 10, 0, H2 + 18);
      hgr.addColorStop(0, "rgba(0,0,0,0)");
      hgr.addColorStop(0.5, "rgba(0,65,0,0.22)");
      hgr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hgr;
      ctx.fillRect(0, H2 - 10, W, 28);

      // Ground depth lines
      for (const d of [6, 18, 40, 90]) {
        if (d >= RENDER_DIST) continue;
        const yLine = H2 + (CAM_H * focal) / d;
        if (yLine >= H || yLine <= H2 - 30) continue;
        const fog = 1 - d / RENDER_DIST;
        ctx.strokeStyle = `rgba(0,${Math.floor(fog * 32)},0,${fog * 0.38})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(0, yLine); ctx.lineTo(W, yLine); ctx.stroke();
      }

      // ── Build + sort sprites ──────────────────────────────────
      const camCos = Math.cos(-cam.current.angle);
      const camSin = Math.sin(-cam.current.angle);
      const halfFov = FOV / 2 + 0.28;

      type Sprite = { dist: number; type: string; agent?: AgentSprite; scale?: number; objType?: string; sx: number; headY: number; feetY: number; projSize: number };
      const sprites: Sprite[] = [];

      const project = (wx: number, wz: number) => {
        const dx = wx - cam.current.x, dz = wz - cam.current.z;
        const rx = dx * camCos - dz * camSin;
        const rz = dx * camSin + dz * camCos;
        return { rx, rz };
      };
      const projectY = (worldY: number, rz: number) => H2 + ((CAM_H - worldY) / rz) * focal;

      // Agents
      for (const agent of agentsRef.current) {
        const { rx, rz } = project(agent.wx, agent.wz);
        if (rz < 0.5) continue;
        const dist = Math.sqrt((agent.wx - cam.current.x) ** 2 + (agent.wz - cam.current.z) ** 2);
        if (dist > RENDER_DIST || Math.abs(Math.atan2(rx, rz)) > halfFov) continue;
        const sx2 = W / 2 + (rx / rz) * focal;
        const agentTH = terrainH(agent.wx, agent.wz) - camTerrainH;
        const groundOff = Math.max(0, agentTH / rz) * focal * 0.2;
        const feetY2 = projectY(0, rz) + groundOff;
        const headY2 = projectY(AGENT_H, rz) + groundOff;
        sprites.push({ dist, type: "agent", agent, sx: sx2, headY: headY2, feetY: feetY2, projSize: feetY2 - H2 });
      }

      // World objects
      for (const obj of WORLD_OBJECTS) {
        const { rx, rz } = project(obj.wx, obj.wz);
        if (rz < 0.5) continue;
        const dist = Math.sqrt((obj.wx - cam.current.x) ** 2 + (obj.wz - cam.current.z) ** 2);
        if (dist > RENDER_DIST * 0.88 || Math.abs(Math.atan2(rx, rz)) > halfFov) continue;
        const sx2 = W / 2 + (rx / rz) * focal;
        const objH = obj.type === "tree" || obj.type === "pine" ? 2.6 * obj.scale : obj.type === "ruin" ? 3.5 * obj.scale : 0.7 * obj.scale;
        const objTH = terrainH(obj.wx, obj.wz) - camTerrainH;
        const groundOff = Math.max(0, objTH / rz) * focal * 0.2;
        const feetY2 = projectY(0, rz) + groundOff;
        const headY2 = projectY(objH, rz) + groundOff;
        sprites.push({ dist, type: "obj", objType: obj.type, scale: obj.scale, sx: sx2, headY: headY2, feetY: feetY2, projSize: feetY2 - H2 });
      }

      sprites.sort((a, b) => b.dist - a.dist);

      // ── Draw sprites ──────────────────────────────────────────
      for (const sp of sprites) {
        const fog   = Math.max(0, 1 - sp.dist / RENDER_DIST);
        const alpha = Math.min(1, fog * fog * 2.4);
        if (alpha < 0.03) continue;

        if (sp.type === "agent" && sp.agent) {
          const a = sp.agent;
          drawHuman(ctx, sp.sx, sp.headY, sp.feetY, alpha, a, ts);

          const sprH = sp.feetY - sp.headY;
          if (sp.dist < 90 && sprH > 10) {
            const fs = Math.min(13, Math.max(7, sprH * 0.18));
            ctx.font = `bold ${fs}px monospace`;
            ctx.textAlign = "center";
            ctx.fillStyle = `rgba(0,255,80,${alpha * 0.9})`;
            ctx.shadowColor = `rgba(0,255,68,${alpha * 0.35})`;
            ctx.shadowBlur = 5;
            ctx.fillText(a.name.split(" ")[0].toUpperCase(), sp.sx, sp.headY - 3);
            if (sp.dist < 50 && sprH > 18) {
              ctx.font = `${Math.max(6, fs * 0.76)}px monospace`;
              ctx.fillStyle = `rgba(0,200,68,${alpha * 0.6})`;
              ctx.fillText(a.occupation.toUpperCase(), sp.sx, sp.headY - fs - 4);
            }
            ctx.shadowBlur = 0;
          }
        } else if (sp.type === "obj") {
          const { objType: t, scale: sc = 1 } = sp;
          if (t === "tree")     drawTree(ctx, sp.sx, sp.headY, sp.feetY, alpha, sc);
          else if (t === "pine") drawPine(ctx, sp.sx, sp.headY, sp.feetY, alpha, sc);
          else if (t === "rock") drawRock(ctx, sp.sx, sp.feetY, sp.projSize, alpha, sc, false);
          else if (t === "bigrock") drawRock(ctx, sp.sx, sp.feetY, sp.projSize, alpha, sc, true);
          else if (t === "campfire") drawCampfire(ctx, sp.sx, sp.feetY, sp.projSize, alpha, ts, Math.floor(sp.sx));
          else if (t === "ruin") drawRuin(ctx, sp.sx, sp.headY, sp.feetY, alpha, sc);
        }
      }

      // ── Scanlines ────────────────────────────────────────────
      ctx.fillStyle = "rgba(0,0,0,0.09)";
      for (let y = 0; y < H; y += 2) ctx.fillRect(0, y, W, 1);

      // ── Nearby agent detection ────────────────────────────────
      nearbyTimer += dt;
      if (nearbyTimer > 0.25) {
        nearbyTimer = 0;
        let nearest: AgentSprite | null = null, nearestD = INTERACT_DIST;
        for (const a of agentsRef.current) {
          const d = Math.sqrt((a.wx - cam.current.x) ** 2 + (a.wz - cam.current.z) ** 2);
          if (d < nearestD) { nearestD = d; nearest = a; }
        }
        if (nearest !== nearbyRef.current) { nearbyRef.current = nearest; setNearbyAgent(nearest); }
        const { lat, lng } = worldToLatLng(cam.current.x, cam.current.z);
        setPlayerRegion(getRegion(lat, lng)?.native ?? "OPEN SEA");
      }

      // ── HUD ──────────────────────────────────────────────────
      ctx.shadowBlur = 0;
      const { lat, lng } = worldToLatLng(cam.current.x, cam.current.z);

      ctx.font = "bold 11px monospace"; ctx.textAlign = "left";
      ctx.fillStyle = "rgba(0,255,68,0.9)";
      ctx.fillText("AETHON // WORLD VIEW", 14, 22);
      ctx.font = "9px monospace";
      ctx.fillStyle = "rgba(0,185,68,0.55)";
      ctx.fillText(`${playerRegion}  ·  ${lat.toFixed(1)}°N  ${lng.toFixed(1)}°E  ·  ↑${(cam.current.pitch * 57).toFixed(0)}°`, 14, 36);

      // Crosshair
      const cx2 = W / 2, cy2 = H / 2;
      ctx.strokeStyle = "rgba(0,255,68,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx2 - 10, cy2); ctx.lineTo(cx2 - 3, cy2);
      ctx.moveTo(cx2 + 3,  cy2); ctx.lineTo(cx2 + 10, cy2);
      ctx.moveTo(cx2, cy2 - 10); ctx.lineTo(cx2, cy2 - 3);
      ctx.moveTo(cx2, cy2 + 3);  ctx.lineTo(cx2, cy2 + 10);
      ctx.stroke();

      // Interact prompt
      if (nearbyRef.current && !chatOpenRef.current) {
        const a   = nearbyRef.current;
        const lbl = isMobile ? `TAP  ⬤  TO SPEAK WITH  ${a.name.toUpperCase()}` : `[E]  SPEAK WITH  ${a.name.toUpperCase()}`;
        ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
        const tw = ctx.measureText(lbl).width;
        ctx.fillStyle = "rgba(0,8,0,0.82)";
        ctx.fillRect(W / 2 - tw / 2 - 14, H2 + 16, tw + 28, 26);
        ctx.strokeStyle = "rgba(0,255,68,0.5)"; ctx.lineWidth = 1;
        ctx.strokeRect(W / 2 - tw / 2 - 14, H2 + 16, tw + 28, 26);
        ctx.fillStyle = "rgba(0,255,68,0.95)";
        ctx.fillText(lbl, W / 2, H2 + 33);
      }

      // Bottom controls hint
      if (!isMobile) {
        ctx.font = "9px monospace"; ctx.textAlign = "left";
        ctx.fillStyle = "rgba(0,180,68,0.35)";
        ctx.fillText("[WASD] MOVE  [MOUSE] LOOK  [E] SPEAK  [ESC] PAUSE", 14, H - 12);
      }

      // ── Minimap ──────────────────────────────────────────────
      const MM = isMobile ? 90 : 110;
      const mX = W - MM - 10, mY = H - MM - (isMobile ? 70 : 12);
      ctx.fillStyle = "rgba(0,8,0,0.9)";
      ctx.fillRect(mX, mY, MM, MM);
      ctx.strokeStyle = "rgba(0,255,68,0.22)"; ctx.lineWidth = 1;
      ctx.strokeRect(mX, mY, MM, MM);
      ctx.font = "7px monospace"; ctx.textAlign = "left";
      ctx.fillStyle = "rgba(0,255,68,0.35)";
      ctx.fillText("MAP", mX + 4, mY + 9);

      const mmScale = MM / (RENDER_DIST * 2);
      const mmCX = mX + MM / 2, mmCY = mY + MM / 2;
      for (const a of agentsRef.current) {
        const dx2 = a.wx - cam.current.x, dz2 = a.wz - cam.current.z;
        if (dx2 * dx2 + dz2 * dz2 > RENDER_DIST * RENDER_DIST) continue;
        const mx2 = mmCX + dx2 * mmScale, my2 = mmCY + dz2 * mmScale;
        ctx.fillStyle = `rgba(0,${Math.floor((a.health / 100) * 170)},0,0.85)`;
        ctx.fillRect(mx2 - 1.5, my2 - 1.5, 3, 3);
      }
      ctx.fillStyle = "rgba(0,255,68,1)";
      ctx.beginPath(); ctx.arc(mmCX, mmCY, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,255,68,0.85)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mmCX, mmCY);
      ctx.lineTo(mmCX + Math.cos(cam.current.angle) * 11, mmCY + Math.sin(cam.current.angle) * 11);
      ctx.stroke();

      // ── Touch joystick UI ─────────────────────────────────────
      if (isMobile && joystickUIRef.current.visible) {
        const jcx = joystickUIRef.current.cx, jcy = joystickUIRef.current.cy;
        const JR = 50;
        ctx.strokeStyle = "rgba(0,255,68,0.25)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(jcx, jcy, JR, 0, Math.PI * 2); ctx.stroke();
        const jdx = joystickRef.current.dx * JR * 0.8, jdy = joystickRef.current.dy * JR * 0.8;
        ctx.fillStyle = "rgba(0,255,68,0.3)";
        ctx.beginPath(); ctx.arc(jcx + jdx, jcy + jdy, JR * 0.38, 0, Math.PI * 2); ctx.fill();
      }

      // Touch speak button
      if (isMobile && nearbyRef.current && !chatOpenRef.current) {
        const bR = 36, bX = W / 2, bY = H - 85;
        ctx.fillStyle = "rgba(0,50,0,0.85)";
        ctx.beginPath(); ctx.arc(bX, bY, bR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(0,255,68,0.6)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bX, bY, bR, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0,255,68,0.95)";
        ctx.fillText("SPEAK", bX, bY + 4);
      }
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafRef.current); ro.disconnect(); };
  }, [phase, playerRegion, isMobile]);

  // ── Keyboard ─────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "escape") { if (chatOpenRef.current) { closeChat(); return; } setPhase("paused"); return; }
      if (k === "e" && !chatOpenRef.current && nearbyRef.current) { openChat(nearbyRef.current); return; }
      if (!chatOpenRef.current) keys.current.add(k);
    };
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); };
  }, [phase, openChat, closeChat]);

  // ── Mouse look (yaw + pitch) ──────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMove = (e: MouseEvent) => {
      if (chatOpenRef.current) return;
      if (!mouseRef.current.active && !document.pointerLockElement) return;
      cam.current.angle += (e.movementX ?? 0) * LOOK_SPEED;
      cam.current.pitch  = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, cam.current.pitch + (e.movementY ?? 0) * LOOK_SPEED * 0.7));
    };
    const onClick = () => {
      if (chatOpenRef.current) return;
      if (document.pointerLockElement !== canvas)
        canvas.requestPointerLock().catch(() => { mouseRef.current.active = true; });
    };
    const onLock = () => { mouseRef.current.active = document.pointerLockElement === canvas; };
    canvas.addEventListener("click", onClick);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerlockchange", onLock);
    return () => {
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerlockchange", onLock);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [phase]);

  // ── Touch controls ────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (chatOpenRef.current) return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const W = canvas.clientWidth;
        const H = canvas.clientHeight;

        // Check speak button tap
        const bX = W / 2, bY = H - 85, bR = 36;
        if (nearbyRef.current && Math.abs(t.clientX - bX) < bR && Math.abs(t.clientY - bY) < bR) {
          openChat(nearbyRef.current); return;
        }

        if (t.clientX < W * 0.45) {
          // Left zone = joystick
          joystickRef.current = { active: true, startX: t.clientX, startY: t.clientY, dx: 0, dy: 0 };
          joystickUIRef.current = { cx: t.clientX, cy: t.clientY, visible: true };
        } else {
          // Right zone = look
          lookTouchRef.current = { active: true, lastX: t.clientX, lastY: t.clientY, id: t.identifier };
        }
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const W = canvas.clientWidth;
        if (t.clientX < W * 0.45 && joystickRef.current.active) {
          const dx = (t.clientX - joystickRef.current.startX) / 60;
          const dy = (t.clientY - joystickRef.current.startY) / 60;
          const len = Math.sqrt(dx * dx + dy * dy);
          if (len > 1) { joystickRef.current.dx = dx / len; joystickRef.current.dy = dy / len; }
          else { joystickRef.current.dx = dx; joystickRef.current.dy = dy; }
        } else if (lookTouchRef.current.active && t.identifier === lookTouchRef.current.id) {
          const dX = t.clientX - lookTouchRef.current.lastX;
          const dY = t.clientY - lookTouchRef.current.lastY;
          cam.current.angle += dX * 0.004;
          cam.current.pitch  = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, cam.current.pitch + dY * 0.003));
          lookTouchRef.current.lastX = t.clientX;
          lookTouchRef.current.lastY = t.clientY;
        }
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const W = canvas.clientWidth;
        if (t.clientX < W * 0.45) { joystickRef.current = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 }; joystickUIRef.current.visible = false; }
        if (t.identifier === lookTouchRef.current.id) lookTouchRef.current.active = false;
      }
    };

    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove",  onTouchMove,  { passive: false });
    canvas.addEventListener("touchend",   onTouchEnd,   { passive: false });
    return () => {
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove",  onTouchMove);
      canvas.removeEventListener("touchend",   onTouchEnd);
    };
  }, [phase, openChat]);

  const enterWorld = () => {
    cam.current = { x: 5 * SCALE, z: -20 * SCALE, angle: 0, pitch: 0 };
    keys.current.clear();
    joystickRef.current = { active: false, startX: 0, startY: 0, dx: 0, dy: 0 };
    lastTime.current = performance.now();
    setPhase("playing");
    setChatOpen(false);
  };

  return (
    <div className="flex flex-col relative" style={{ height: "calc(100vh - 57px)" }}>

      {/* Start / Pause screen */}
      {phase !== "playing" && (
        <div className="flex-1 flex flex-col items-center justify-center bg-black border border-border relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.03] font-mono text-primary text-xs leading-4 pointer-events-none select-none overflow-hidden">
            {Array.from({ length: 30 }, (_, i) => (
              <div key={i}>{Array.from({ length: 120 }, () => String.fromCharCode(33 + Math.floor(Math.random() * 93))).join("")}</div>
            ))}
          </div>
          <div className="relative z-10 text-center space-y-5 max-w-lg px-6 w-full">
            <div>
              <div className="text-primary text-2xl md:text-3xl font-bold tracking-widest crt-glow mb-1">AETHON_SIM</div>
              <div className="text-primary/60 text-xs tracking-widest">// WORLD TRAVERSAL MODULE //</div>
            </div>
            {phase === "start" ? (
              <>
                <div className="border border-border bg-black/60 p-4 text-left text-xs text-muted-foreground space-y-1.5 font-mono">
                  <div className="text-primary font-bold mb-2 tracking-widest">CONTROLS:</div>
                  <div><span className="text-primary">[W/S]</span> — Move forward / backward</div>
                  <div><span className="text-primary">[A/D]</span> — Strafe left / right</div>
                  <div><span className="text-primary">[MOUSE drag]</span> — Look around (yaw + pitch)</div>
                  <div><span className="text-primary">[←/→ arrows]</span> — Rotate view</div>
                  <div><span className="text-primary">[E]</span> — Speak with a nearby person</div>
                  <div><span className="text-primary">[ESC]</span> — Close chat / pause</div>
                  <div className="text-primary font-bold mt-2 mb-1">MOBILE:</div>
                  <div><span className="text-primary">[Left thumb]</span> — Virtual joystick (move)</div>
                  <div><span className="text-primary">[Right drag]</span> — Look around</div>
                  <div className="border-t border-border pt-2 mt-2 opacity-50">
                    You appear near the shores of SYLVETH. Green figures are people of Aethon — walk up and press E or tap to speak.
                  </div>
                </div>
                <button onClick={enterWorld}
                  className="px-8 py-3 border border-primary text-primary hover:bg-primary hover:text-black transition-all font-bold tracking-widest text-sm w-full sm:w-auto">
                  &gt; ENTER WORLD _
                </button>
              </>
            ) : (
              <>
                <div className="text-primary/50 tracking-widest text-sm">// TRAVERSAL PAUSED //</div>
                <div className="flex gap-3 justify-center">
                  <button onClick={() => { lastTime.current = performance.now(); setPhase("playing"); }}
                    className="px-6 py-2 border border-primary text-primary hover:bg-primary/10 transition-all font-bold tracking-widest text-sm">
                    RESUME
                  </button>
                  <button onClick={enterWorld}
                    className="px-6 py-2 border border-border text-muted-foreground hover:border-primary/40 hover:text-primary transition-all tracking-widest text-sm">
                    RESTART
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3D Canvas */}
      <canvas
        ref={canvasRef}
        className={`${phase === "playing" ? "flex-1" : "hidden"} w-full bg-black outline-none touch-none`}
        tabIndex={0}
        style={{ cursor: chatOpen ? "default" : "none" }}
      />

      {/* In-world chat overlay */}
      {phase === "playing" && chatOpen && chatAgent && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[min(520px,95vw)] z-30 bg-black/95 border border-[#00ff44]/50 flex flex-col font-mono"
             style={{ backdropFilter: "blur(6px)", boxShadow: "0 0 28px rgba(0,255,68,0.18)" }}>

          <div className="flex items-center justify-between px-3 py-2 border-b border-[#00ff44]/20 bg-[#000e00]">
            <div>
              <span className="text-[#00ff44] font-bold text-sm">{chatAgent.name.toUpperCase()}</span>
              <span className="text-[#005500] text-xs ml-2">{chatAgent.occupation} · {chatAgent.mood}</span>
              {chatAgent.partner && <span className="text-[#003300] text-xs ml-2">♥ {chatAgent.partner}</span>}
            </div>
            <button onClick={closeChat} className="text-[#005500] hover:text-[#00ff44] text-lg leading-none transition-colors">✕</button>
          </div>

          <div className="overflow-y-auto p-3 space-y-2 text-xs" style={{ maxHeight: "38vh" }}>
            {chatMsgs.map((m, i) => (
              <div key={i} className={`flex ${m.role === "self" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-2 py-1.5 text-xs leading-relaxed ${
                  m.role === "self"
                    ? "bg-[#001800] border border-[#00ff44]/30 text-[#00ff44]"
                    : "bg-[#000a00] border border-[#003300] text-[#00cc33]"
                }`}>
                  {m.role === "other" && <span className="text-[#005500] text-xs mr-1">{chatAgent.name.split(" ")[0]}:</span>}
                  {m.text || (chatStreaming ? <span className="animate-pulse">▋</span> : "")}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendSpeak} className="border-t border-[#00ff44]/20 flex items-center bg-[#000800]">
            <span className="text-[#00ff44]/40 pl-3 text-xs">{">"}</span>
            <input
              ref={chatInputRef}
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              disabled={chatStreaming}
              placeholder={chatStreaming ? "..." : "say something..."}
              className="flex-1 bg-transparent text-[#00ff44] text-xs px-2 py-2.5 outline-none placeholder:text-[#002200]"
            />
            <button type="submit" disabled={chatStreaming || !chatInput.trim()}
              className="px-3 py-2.5 text-[#00ff44]/50 hover:text-[#00ff44] disabled:opacity-30 text-xs">SEND</button>
          </form>
        </div>
      )}
    </div>
  );
}
