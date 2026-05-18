import { useEffect, useRef, useState, useCallback } from "react";

type AgentSprite = {
  id: number; name: string; lat: number; lng: number;
  status: string; health: number; region: string;
  gender: string; mood: string; occupation: string;
  wx: number; wz: number;
};
type ChatMsg = { role: "self" | "other"; text: string };

// ── World constants ────────────────────────────────────────────────
const SCALE = 4;         // world units per lat/lng degree
const CAM_H = 1.55;      // eye height
const AGENT_H = 1.8;     // figure height
const FOV = Math.PI * 0.58;
const RENDER_DIST = 170;
const MOVE_SPEED = 14;
const TURN_SPEED = 1.8;
const INTERACT_DIST = 9;

function latLngToWorld(lat: number, lng: number) {
  return { wx: lng * SCALE, wz: -lat * SCALE };
}
function worldToLatLng(wx: number, wz: number) {
  return { lat: -wz / SCALE, lng: wx / SCALE };
}

const REGION_BOUNDS = [
  { native: "VORUNDAL",  latMin: 25, latMax: 60,  lngMin: -130, lngMax: -60  },
  { native: "KAYAMARA",  latMin: -55, latMax: 15, lngMin: -80,  lngMax: -35  },
  { native: "SYLVETH",   latMin: 36, latMax: 60,  lngMin: -10,  lngMax: 20   },
  { native: "DRAVOSS",   latMin: 44, latMax: 65,  lngMin: 20,   lngMax: 45   },
  { native: "KESSAHAR",  latMin: 15, latMax: 42,  lngMin: 32,   lngMax: 65   },
  { native: "UMBARA",    latMin: -35, latMax: 15, lngMin: -18,  lngMax: 50   },
  { native: "SOLETH",    latMin: 15, latMax: 38,  lngMin: -18,  lngMax: 40   },
  { native: "INDAVAR",   latMin: 5,  latMax: 35,  lngMin: 60,   lngMax: 95   },
  { native: "ZHENORI",   latMin: 20, latMax: 55,  lngMin: 95,   lngMax: 145  },
  { native: "THALVUR",   latMin: -47, latMax: -10,lngMin: 110,  lngMax: 180  },
];
function getRegion(lat: number, lng: number) {
  return REGION_BOUNDS.find(r => lat >= r.latMin && lat <= r.latMax && lng >= r.lngMin && lng <= r.lngMax);
}

// ── Pre-generate world objects (deterministic) ────────────────────
const WORLD_OBJECTS: { wx: number; wz: number; type: "tree" | "rock"; scale: number }[] = (() => {
  const list: typeof WORLD_OBJECTS = [];
  let s = 987654;
  const rng = () => { s = (s * 1664525 + 1013904223) & 0x7fffffff; return (s >>> 0) / 0x7fffffff; };
  for (let i = 0; i < 550; i++) {
    const lat = rng() * 155 - 77; const lng = rng() * 358 - 179;
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: "tree", scale: 0.5 + rng() * 1.1 });
  }
  for (let i = 0; i < 350; i++) {
    const lat = rng() * 155 - 77; const lng = rng() * 358 - 179;
    list.push({ wx: lng * SCALE, wz: -lat * SCALE, type: "rock", scale: 0.3 + rng() * 0.7 });
  }
  return list;
})();

// Stars
const STARS = Array.from({ length: 180 }, () => ({
  nx: Math.random(), y: Math.random() * 0.82,
  r: Math.random() < 0.08 ? 1.5 : 0.8,
  b: 0.25 + Math.random() * 0.75,
}));

// ── Mood-based greeting (no API call needed) ──────────────────────
function getMoodGreeting(agent: AgentSprite): string {
  const fn = agent.name.split(" ")[0];
  const occ = agent.occupation.toLowerCase();
  const map: Record<string, string> = {
    happy:   `*looks up brightly* "Well met! I'm ${fn}. Haven't had a traveler stop by in a while — welcome."`,
    angry:   `*eyes you warily* "What do you want? I'm in the middle of my ${occ} work."`,
    sad:     `*sighs* "...Hello. I'm ${fn}. Just sitting for a moment. It's been one of those days."`,
    anxious: `*startles* "Oh! You gave me a fright. Sorry — I'm ${fn}. Is something wrong on the road?"`,
    excited: `*waves* "A traveler! Come, come — I'm ${fn}. You picked a fine time to pass through!"`,
    lovesick:`*snaps out of a daydream* "Hmm? Oh — forgive me. I'm ${fn}. My thoughts were... elsewhere."`,
    bored:   `*perks up immediately* "Oh, someone to talk to. I'm ${fn}. Sit down if you like."`,
    proud:   `*stands tall* "Greetings. ${fn} is the name. ${occ.charAt(0).toUpperCase() + occ.slice(1)} of this region."`,
    grieving:`*looks up with tired eyes* "${fn}. That's my name. It's been... a hard time."`,
    content: `*nods* "Afternoon. Name's ${fn}. Passing through, are you?"`,
    hopeful: `*smiles* "Good day! I'm ${fn}. Are you perhaps bringing news from the road?"`,
    fearful: `*steps back slightly* "I mean no trouble. I'm ${fn}. Just a simple ${occ}."`,
    tired:   `*yawns, rubbing eyes* "Hm? Oh, hello. ${fn}. Sorry — haven't slept well."`,
  };
  return map[agent.mood] ?? `*looks up* "Hello there. I'm ${fn}."`;
}

// ── Canvas drawing functions ──────────────────────────────────────
function drawHuman(
  ctx: CanvasRenderingContext2D,
  sx: number, headY: number, feetY: number,
  alpha: number, health: number, gender: string, ts: number, id: number
) {
  const h = feetY - headY;
  if (h < 5) return;

  const g = Math.min(240, Math.floor((health / 100) * 210 * alpha));
  ctx.strokeStyle = `rgba(0,${g},0,${alpha})`;
  ctx.lineWidth = Math.max(0.7, h * 0.026);
  ctx.shadowColor = `rgba(0,${g},0,${Math.min(0.5, alpha * 0.45)})`;
  ctx.shadowBlur = Math.min(7, h * 0.28);

  const headR = h * 0.1;
  const headCY = headY + headR;
  const neckY  = headCY + headR;
  const shouldY = neckY + h * 0.05;
  const hipY   = shouldY + h * 0.3;
  const sw = h * (gender === "Female" ? 0.12 : 0.165);
  const hw = h * (gender === "Female" ? 0.1  : 0.085);

  // Gentle idle sway (breathing)
  const sway  = Math.sin(ts * 0.001 + id * 1.37) * h * 0.008;
  const armSw = Math.sin(ts * 0.0014 + id * 0.9) * h * 0.045;

  // Head
  ctx.beginPath();
  ctx.arc(sx + sway, headCY, headR, 0, Math.PI * 2);
  ctx.stroke();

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
  ctx.lineTo(sx - sw - armSw, hipY - h * 0.04);
  ctx.moveTo(sx + sway + sw, shouldY);
  ctx.lineTo(sx + sw + armSw, hipY - h * 0.04);
  ctx.stroke();

  // Hip line (female wider)
  if (gender === "Female") {
    ctx.beginPath();
    ctx.moveTo(sx - hw * 1.1, hipY);
    ctx.lineTo(sx + hw * 1.1, hipY);
    ctx.stroke();
  }

  // Legs
  ctx.beginPath();
  ctx.moveTo(sx - hw, hipY);
  ctx.lineTo(sx - hw * 0.4, feetY);
  ctx.moveTo(sx + hw, hipY);
  ctx.lineTo(sx + hw * 0.4, feetY);
  ctx.stroke();

  ctx.shadowBlur = 0;
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  sx: number, headY: number, feetY: number, alpha: number, scale: number
) {
  const h = feetY - headY;
  if (h < 4) return;
  const w = h * (0.48 + scale * 0.12);
  const trunkH = h * 0.33;
  const tg = Math.floor(75 * alpha);

  // Trunk
  ctx.strokeStyle = `rgba(0,${Math.floor(38 * alpha)},0,${alpha * 0.9})`;
  ctx.lineWidth = Math.max(1, h * 0.046);
  ctx.beginPath();
  ctx.moveTo(sx, feetY);
  ctx.lineTo(sx, feetY - trunkH);
  ctx.stroke();

  // Lower foliage
  ctx.fillStyle = `rgba(0,${tg},0,${alpha * 0.88})`;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.5, feetY - trunkH + h * 0.06);
  ctx.lineTo(sx + w * 0.5, feetY - trunkH + h * 0.06);
  ctx.lineTo(sx, headY + h * 0.2);
  ctx.closePath();
  ctx.fill();

  // Upper foliage (darker)
  ctx.fillStyle = `rgba(0,${Math.floor(tg * 0.78)},0,${alpha * 0.78})`;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.33, feetY - trunkH - h * 0.1);
  ctx.lineTo(sx + w * 0.33, feetY - trunkH - h * 0.1);
  ctx.lineTo(sx, headY);
  ctx.closePath();
  ctx.fill();
}

function drawRock(
  ctx: CanvasRenderingContext2D,
  sx: number, feetY: number, projSize: number, alpha: number, scale: number
) {
  const rw = projSize * scale * 0.55;
  const rh = rw * 0.46;
  if (rw < 2) return;
  ctx.fillStyle   = `rgba(0,${Math.floor(48 * alpha)},0,${alpha * 0.72})`;
  ctx.strokeStyle = `rgba(0,${Math.floor(75 * alpha)},0,${alpha * 0.45})`;
  ctx.lineWidth = Math.max(0.5, rw * 0.055);
  ctx.beginPath();
  ctx.ellipse(sx, feetY - rh * 0.4, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// ── Component ─────────────────────────────────────────────────────
export default function World3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"start" | "playing" | "paused">("start");
  const [playerRegion, setPlayerRegion] = useState("AETHON");
  const [nearbyAgent, setNearbyAgent] = useState<AgentSprite | null>(null);

  // In-world chat state
  const [chatOpen, setChatOpen]       = useState(false);
  const [chatAgent, setChatAgent]     = useState<AgentSprite | null>(null);
  const [chatMsgs, setChatMsgs]       = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput]     = useState("");
  const [chatStreaming, setChatStreaming] = useState(false);

  // Refs for game loop (no React re-renders)
  const cam        = useRef({ x: 5 * SCALE, z: -20 * SCALE, angle: 0 });
  const keys       = useRef(new Set<string>());
  const agentsRef  = useRef<AgentSprite[]>([]);
  const nearbyRef  = useRef<AgentSprite | null>(null);
  const chatOpenRef  = useRef(false);
  const chatAgentRef = useRef<AgentSprite | null>(null);
  const chatMsgsRef  = useRef<ChatMsg[]>([]);
  const chatStreamAccRef = useRef("");
  const rafRef     = useRef(0);
  const lastTime   = useRef(0);
  const mouseRef   = useRef({ active: false });
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef   = useRef<HTMLDivElement>(null);

  // Sync refs to state
  chatOpenRef.current  = chatOpen;
  chatAgentRef.current = chatAgent;
  chatMsgsRef.current  = chatMsgs;

  // Fetch agents
  const fetchAgents = useCallback(() => {
    fetch("/api/world/map")
      .then(r => r.json())
      .then((data: (AgentSprite & { isAlive?: boolean })[]) => {
        agentsRef.current = data.map(a => ({ ...a, ...latLngToWorld(a.lat, a.lng) }));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchAgents();
    const iv = setInterval(fetchAgents, 5000);
    return () => clearInterval(iv);
  }, [fetchAgents]);

  // Auto-scroll chat
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatMsgs]);

  // Open chat with nearby agent
  const openChat = useCallback((agent: AgentSprite) => {
    const greeting = getMoodGreeting(agent);
    const initialMsgs: ChatMsg[] = [{ role: "other", text: greeting }];
    setChatAgent(agent);
    setChatMsgs(initialMsgs);
    setChatInput("");
    setChatOpen(true);
    setTimeout(() => chatInputRef.current?.focus(), 80);
  }, []);

  const closeChat = useCallback(() => {
    setChatOpen(false);
    setChatStreaming(false);
    chatStreamAccRef.current = "";
  }, []);

  // Send a message to the agent in the world
  const sendSpeak = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    const agent = chatAgentRef.current;
    if (!text || !agent || chatStreaming) return;

    setChatInput("");
    // history = everything so far; new message will be appended by backend
    const history = chatMsgsRef.current.map(m => ({
      role: m.role === "self" ? "user" : "assistant" as "user" | "assistant",
      content: m.text,
    }));
    // Add user message + streaming placeholder in one shot
    const newMsgs: ChatMsg[] = [...chatMsgsRef.current, { role: "self", text }, { role: "other", text: "" }];
    setChatMsgs(newMsgs);
    setChatStreaming(true);
    chatStreamAccRef.current = "";

    try {
      const resp = await fetch(`/api/agents/${agent.id}/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const reader = resp.body?.getReader();
      if (!reader) throw new Error("no reader");
      const dec = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const p = JSON.parse(line.slice(6));
            if (p.content) {
              chatStreamAccRef.current += p.content;
              const acc = chatStreamAccRef.current;
              // Always update the last placeholder message (it was added before fetch)
              setChatMsgs(prev => [...prev.slice(0, -1), { role: "other", text: acc }]);
            }
            if (p.done) {
              const final = chatStreamAccRef.current;
              setChatMsgs(prev => [...prev.slice(0, -1), { role: "other", text: final }]);
              setChatStreaming(false);
              chatStreamAccRef.current = "";
            }
          } catch { /* skip */ }
        }
      }
    } catch {
      setChatStreaming(false);
    }
  }, [chatInput, chatStreaming]);

  // ── Game loop ──────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") { cancelAnimationFrame(rafRef.current); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let nearbyUpdateTimer = 0;

    const loop = (ts: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = Math.min((ts - lastTime.current) / 1000, 0.05);
      lastTime.current = ts;

      const W = canvas.width, H = canvas.height;
      if (W === 0 || H === 0) return;
      const H2 = Math.floor(H / 2);
      const focal = (W / 2) / Math.tan(FOV / 2);

      // Movement (blocked while chat open)
      if (!chatOpenRef.current) {
        const ks = keys.current;
        const cos = Math.cos(cam.current.angle), sin = Math.sin(cam.current.angle);
        if (ks.has("w") || ks.has("arrowup"))   { cam.current.x += cos * MOVE_SPEED * dt; cam.current.z += sin * MOVE_SPEED * dt; }
        if (ks.has("s") || ks.has("arrowdown"))  { cam.current.x -= cos * MOVE_SPEED * dt; cam.current.z -= sin * MOVE_SPEED * dt; }
        if (ks.has("a"))      { cam.current.x -= sin * MOVE_SPEED * dt * 0.72; cam.current.z += cos * MOVE_SPEED * dt * 0.72; }
        if (ks.has("d"))      { cam.current.x += sin * MOVE_SPEED * dt * 0.72; cam.current.z -= cos * MOVE_SPEED * dt * 0.72; }
        if (ks.has("arrowleft"))  cam.current.angle -= TURN_SPEED * dt;
        if (ks.has("arrowright")) cam.current.angle += TURN_SPEED * dt;
      }

      // ── Sky ──────────────────────────────────────────────────────
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H2);
      skyGrad.addColorStop(0, "#000000");
      skyGrad.addColorStop(0.75, "#010701");
      skyGrad.addColorStop(1, "#021202");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H2);

      // Stars (scroll with camera angle)
      const angleOff = ((cam.current.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      for (const s of STARS) {
        const sx2 = ((s.nx + angleOff / (Math.PI * 2)) % 1) * W;
        const sy2 = s.y * H2;
        ctx.fillStyle = `rgba(0,255,68,${s.b * 0.45})`;
        ctx.fillRect(sx2, sy2, s.r, s.r);
      }

      // Moon — fixed upper-right, shifts slightly with angle
      const moonX = W * 0.82 - (angleOff / (Math.PI * 2)) * W * 0.15;
      const moonY = H * 0.1;
      const mr = Math.max(14, W * 0.018);
      const mg = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, mr);
      mg.addColorStop(0, "rgba(0,180,0,0.35)");
      mg.addColorStop(0.6, "rgba(0,100,0,0.15)");
      mg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(moonX, moonY, mr, 0, Math.PI * 2); ctx.fill();

      // ── Ground (no grid — gradient + subtle depth) ────────────────
      const groundGrad = ctx.createLinearGradient(0, H2, 0, H);
      groundGrad.addColorStop(0, "#020d02");
      groundGrad.addColorStop(0.4, "#041304");
      groundGrad.addColorStop(1, "#071a07");
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, H2, W, H2);

      // Subtle depth lines (just 4-5 faint horizontals, not a grid)
      const depthDists = [8, 20, 45, 100];
      for (const d of depthDists) {
        if (d >= RENDER_DIST) continue;
        const yLine = H2 + (CAM_H * focal) / d;
        if (yLine >= H || yLine <= H2) continue;
        const fog = 1 - d / RENDER_DIST;
        ctx.strokeStyle = `rgba(0,${Math.floor(fog * 28)},0,${fog * 0.4})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(0, yLine); ctx.lineTo(W, yLine); ctx.stroke();
      }

      // Horizon glow
      const hgr = ctx.createLinearGradient(0, H2 - 6, 0, H2 + 10);
      hgr.addColorStop(0, "rgba(0,0,0,0)");
      hgr.addColorStop(0.5, "rgba(0,55,0,0.18)");
      hgr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hgr;
      ctx.fillRect(0, H2 - 6, W, 16);

      // ── Build sprite list ─────────────────────────────────────────
      const camCos = Math.cos(-cam.current.angle);
      const camSin = Math.sin(-cam.current.angle);
      const halfFov = FOV / 2 + 0.25;

      type Sprite = {
        dist: number; rz: number; rx: number;
        type: "agent" | "tree" | "rock";
        agent?: AgentSprite; scale?: number;
        headY: number; feetY: number; sx: number;
      };
      const sprites: Sprite[] = [];

      const project = (wx: number, wz: number) => {
        const dx = wx - cam.current.x, dz = wz - cam.current.z;
        const rx = dx * camCos - dz * camSin;
        const rz = dx * camSin + dz * camCos;
        return { rx, rz };
      };

      // Agents
      for (const agent of agentsRef.current) {
        const { rx, rz } = project(agent.wx, agent.wz);
        if (rz < 0.5) continue;
        const dist = Math.sqrt((agent.wx - cam.current.x) ** 2 + (agent.wz - cam.current.z) ** 2);
        if (dist > RENDER_DIST || Math.abs(Math.atan2(rx, rz)) > halfFov) continue;
        const sx2 = W / 2 + (rx / rz) * focal;
        const feetY2 = H2 + (CAM_H / rz) * focal;
        const headY2 = H2 - ((AGENT_H - CAM_H) / rz) * focal;
        sprites.push({ dist, rz, rx, type: "agent", agent, sx: sx2, headY: headY2, feetY: feetY2 });
      }

      // World objects
      for (const obj of WORLD_OBJECTS) {
        const { rx, rz } = project(obj.wx, obj.wz);
        if (rz < 0.5) continue;
        const dist = Math.sqrt((obj.wx - cam.current.x) ** 2 + (obj.wz - cam.current.z) ** 2);
        if (dist > RENDER_DIST * 0.85 || Math.abs(Math.atan2(rx, rz)) > halfFov) continue;
        const sx2 = W / 2 + (rx / rz) * focal;
        const objH = (obj.type === "tree" ? 2.2 : 0.6) * obj.scale;
        const feetY2 = H2 + (CAM_H / rz) * focal;
        const headY2 = H2 - ((objH - CAM_H) / rz) * focal;
        sprites.push({ dist, rz, rx, type: obj.type, scale: obj.scale, sx: sx2, headY: headY2, feetY: feetY2 });
      }

      // Sort far → near
      sprites.sort((a, b) => b.dist - a.dist);

      // ── Draw sprites ──────────────────────────────────────────────
      for (const sp of sprites) {
        const fog = Math.max(0, 1 - sp.dist / RENDER_DIST);
        const alpha = Math.min(1, fog * fog * 2.2);
        if (alpha < 0.04) continue;

        if (sp.type === "agent" && sp.agent) {
          const a = sp.agent;
          drawHuman(ctx, sp.sx, sp.headY, sp.feetY, alpha, a.health, a.gender ?? "Male", ts, a.id);

          // Name tag — show at moderate range
          const sprH = sp.feetY - sp.headY;
          if (sp.dist < 85 && sprH > 12) {
            const fs = Math.min(12, Math.max(7, sprH * 0.17));
            ctx.font = `bold ${fs}px monospace`;
            ctx.textAlign = "center";
            ctx.fillStyle = `rgba(0,255,68,${alpha * 0.88})`;
            ctx.shadowColor = `rgba(0,255,68,${alpha * 0.3})`;
            ctx.shadowBlur = 4;
            ctx.fillText(a.name.split(" ")[0].toUpperCase(), sp.sx, sp.headY - 3);
            if (sp.dist < 45 && sprH > 20) {
              ctx.font = `${Math.max(6, fs * 0.78)}px monospace`;
              ctx.fillStyle = `rgba(0,200,68,${alpha * 0.6})`;
              ctx.fillText(a.status?.toUpperCase() ?? "", sp.sx, sp.headY - 3 - fs - 2);
            }
            ctx.shadowBlur = 0;
          }
        } else if (sp.type === "tree") {
          drawTree(ctx, sp.sx, sp.headY, sp.feetY, alpha, sp.scale ?? 1);
        } else if (sp.type === "rock") {
          const projSize = sp.feetY - H2;
          drawRock(ctx, sp.sx, sp.feetY, projSize, alpha, sp.scale ?? 1);
        }
      }

      // ── Scanlines ─────────────────────────────────────────────────
      ctx.fillStyle = "rgba(0,0,0,0.1)";
      for (let y = 0; y < H; y += 2) ctx.fillRect(0, y, W, 1);

      // ── Find nearest agent ─────────────────────────────────────────
      nearbyUpdateTimer += dt;
      if (nearbyUpdateTimer > 0.3) {
        nearbyUpdateTimer = 0;
        let nearest: AgentSprite | null = null, nearestD = INTERACT_DIST;
        for (const a of agentsRef.current) {
          const d = Math.sqrt((a.wx - cam.current.x) ** 2 + (a.wz - cam.current.z) ** 2);
          if (d < nearestD) { nearestD = d; nearest = a; }
        }
        if (nearest !== nearbyRef.current) { nearbyRef.current = nearest; setNearbyAgent(nearest); }

        const { lat, lng } = worldToLatLng(cam.current.x, cam.current.z);
        setPlayerRegion(getRegion(lat, lng)?.native ?? "OPEN SEA");
      }

      // ── HUD ───────────────────────────────────────────────────────
      ctx.shadowBlur = 0;
      const { lat, lng } = worldToLatLng(cam.current.x, cam.current.z);

      // Top-left
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(0,255,68,0.85)";
      ctx.fillText("AETHON_SIM // WORLD VIEW", 14, 22);
      ctx.font = "10px monospace";
      ctx.fillStyle = "rgba(0,185,68,0.55)";
      ctx.fillText(`${playerRegion}  ·  LAT ${lat.toFixed(1)}°  LNG ${lng.toFixed(1)}°`, 14, 38);

      // Bottom controls hint
      ctx.font = "9px monospace";
      ctx.fillStyle = "rgba(0,180,68,0.4)";
      ctx.fillText("[WASD] MOVE  [MOUSE] LOOK  [E] SPEAK  [ESC] PAUSE", 14, H - 12);

      // Crosshair
      const cx2 = W / 2, cy2 = H / 2;
      ctx.strokeStyle = "rgba(0,255,68,0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx2 - 11, cy2); ctx.lineTo(cx2 - 4, cy2);
      ctx.moveTo(cx2 + 4,  cy2); ctx.lineTo(cx2 + 11, cy2);
      ctx.moveTo(cx2, cy2 - 11); ctx.lineTo(cx2, cy2 - 4);
      ctx.moveTo(cx2, cy2 + 4);  ctx.lineTo(cx2, cy2 + 11);
      ctx.stroke();

      // Interact prompt (only when chat closed)
      if (nearbyRef.current && !chatOpenRef.current) {
        const a = nearbyRef.current;
        const label = `[E]  SPEAK WITH  ${a.name.toUpperCase()}`;
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(0,8,0,0.75)";
        ctx.fillRect(W / 2 - tw / 2 - 12, H2 + 18, tw + 24, 28);
        ctx.strokeStyle = "rgba(0,255,68,0.45)";
        ctx.lineWidth = 1;
        ctx.strokeRect(W / 2 - tw / 2 - 12, H2 + 18, tw + 24, 28);
        ctx.fillStyle = "rgba(0,255,68,0.92)";
        ctx.fillText(label, W / 2, H2 + 36);
      }

      // ── Minimap ───────────────────────────────────────────────────
      const MM = 120, mX = W - MM - 12, mY = H - MM - 12;
      ctx.fillStyle = "rgba(0,8,0,0.88)";
      ctx.fillRect(mX, mY, MM, MM);
      ctx.strokeStyle = "rgba(0,255,68,0.25)"; ctx.lineWidth = 1;
      ctx.strokeRect(mX, mY, MM, MM);
      ctx.font = "7px monospace"; ctx.textAlign = "left";
      ctx.fillStyle = "rgba(0,255,68,0.35)";
      ctx.fillText("MAP", mX + 4, mY + 9);

      const mmScale = MM / (RENDER_DIST * 2);
      const mmCX = mX + MM / 2, mmCY = mY + MM / 2;

      for (const a of agentsRef.current) {
        const dx2 = a.wx - cam.current.x, dz2 = a.wz - cam.current.z;
        if (Math.sqrt(dx2 * dx2 + dz2 * dz2) > RENDER_DIST) continue;
        const mx2 = mmCX + dx2 * mmScale, my2 = mmCY + dz2 * mmScale;
        const ag2 = Math.floor((a.health / 100) * 160);
        ctx.fillStyle = `rgba(0,${ag2},0,0.8)`;
        ctx.fillRect(mx2 - 1.5, my2 - 1.5, 3, 3);
      }

      // Player dot + direction
      ctx.fillStyle = "rgba(0,255,68,1)";
      ctx.beginPath(); ctx.arc(mmCX, mmCY, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,255,68,0.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mmCX, mmCY);
      ctx.lineTo(mmCX + Math.cos(cam.current.angle) * 10, mmCY + Math.sin(cam.current.angle) * 10);
      ctx.stroke();
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(rafRef.current); ro.disconnect(); };
  }, [phase, playerRegion]);

  // ── Keyboard controls ──────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();

      // ESC: close chat first, then pause
      if (k === "escape") {
        if (chatOpenRef.current) { closeChat(); return; }
        setPhase("paused"); return;
      }

      // E: open in-world chat with nearby agent
      if (k === "e" && !chatOpenRef.current && nearbyRef.current) {
        openChat(nearbyRef.current); return;
      }

      // Block movement keys when chat is open
      if (!chatOpenRef.current) keys.current.add(k);
    };
    const onUp = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); };
  }, [phase, openChat, closeChat]);

  // ── Mouse look ─────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onMove = (e: MouseEvent) => {
      if (chatOpenRef.current) return;
      if (!mouseRef.current.active && !document.pointerLockElement) return;
      cam.current.angle += (e.movementX ?? 0) * 0.0024;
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

  const enterWorld = () => {
    cam.current = { x: 5 * SCALE, z: -20 * SCALE, angle: 0 };
    keys.current.clear();
    lastTime.current = performance.now();
    setPhase("playing");
    setChatOpen(false);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] relative">

      {/* ── Start / Pause screen ── */}
      {phase !== "playing" && (
        <div className="flex-1 flex flex-col items-center justify-center bg-black border border-border relative overflow-hidden">
          <div className="absolute inset-0 overflow-hidden opacity-[0.04] font-mono text-primary text-xs leading-4 pointer-events-none select-none">
            {Array.from({ length: 28 }, (_, i) => (
              <div key={i}>{Array.from({ length: 110 }, () => String.fromCharCode(33 + Math.floor(Math.random() * 93))).join("")}</div>
            ))}
          </div>

          <div className="relative z-10 text-center space-y-6 max-w-lg px-8">
            <div>
              <div className="text-primary text-3xl font-bold tracking-widest crt-glow mb-1">AETHON_SIM</div>
              <div className="text-primary/60 text-sm tracking-widest">// WORLD TRAVERSAL MODULE //</div>
            </div>

            {phase === "start" ? (
              <>
                <div className="border border-border bg-black/60 p-4 text-left text-xs text-muted-foreground space-y-1.5 font-mono">
                  <div className="text-primary font-bold mb-2 tracking-widest">CONTROLS:</div>
                  <div><span className="text-primary">[W/S]</span> — Move forward / backward</div>
                  <div><span className="text-primary">[A/D]</span> — Strafe left / right</div>
                  <div><span className="text-primary">[←/→]</span> — Arrow keys to rotate</div>
                  <div><span className="text-primary">[MOUSE]</span> — Click canvas then move to look</div>
                  <div><span className="text-primary">[E]</span> — Speak with a nearby person</div>
                  <div><span className="text-primary">[ESC]</span> — Close chat / pause</div>
                  <div className="border-t border-border pt-2 mt-2 opacity-50">
                    You materialize near the shores of SYLVETH. Green figures are people of Aethon — approach and press E to speak with them as a fellow traveler.
                  </div>
                </div>
                <button onClick={enterWorld}
                  className="px-8 py-3 border border-primary text-primary hover:bg-primary hover:text-black transition-all font-bold tracking-widest text-sm">
                  &gt; ENTER WORLD _
                </button>
              </>
            ) : (
              <>
                <div className="text-primary/50 tracking-widest text-sm">// TRAVERSAL PAUSED //</div>
                <div className="flex gap-4 justify-center">
                  <button onClick={() => setPhase("playing")}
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

      {/* ── 3D Canvas ── */}
      <canvas
        ref={canvasRef}
        className={`${phase === "playing" ? "flex-1" : "hidden"} w-full bg-black outline-none`}
        tabIndex={0}
        style={{ cursor: chatOpen ? "default" : "none" }}
      />

      {/* ── In-World Chat Overlay ── */}
      {phase === "playing" && chatOpen && chatAgent && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-[520px] max-w-[95vw] z-30
                        bg-black/94 border border-[#00ff44]/50 flex flex-col font-mono"
             style={{ backdropFilter: "blur(4px)", boxShadow: "0 0 24px rgba(0,255,68,0.15)" }}>

          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#00ff44]/20 bg-[#000e00]">
            <div>
              <span className="text-[#00ff44] text-xs font-bold tracking-widest">{chatAgent.name.toUpperCase()}</span>
              <span className="text-[#00ff44]/40 text-[10px] ml-2">
                · {chatAgent.occupation} · {chatAgent.region} · {chatAgent.mood}
              </span>
            </div>
            <button onClick={closeChat}
              className="text-[#00ff44]/40 hover:text-[#00ff44] text-xs tracking-widest transition-colors">
              [ESC]
            </button>
          </div>

          {/* Messages */}
          <div className="flex flex-col gap-2 p-3 max-h-52 overflow-y-auto">
            {chatMsgs.map((m, i) => (
              <div key={i} className={`text-xs leading-relaxed ${m.role === "self" ? "text-cyan-400" : "text-[#00ff44]"}`}>
                <span className="opacity-50 text-[9px] tracking-widest mr-1">
                  {m.role === "self" ? "YOU" : chatAgent.name.split(" ")[0].toUpperCase()}
                </span>
                {m.text}
                {i === chatMsgs.length - 1 && chatStreaming && m.role === "other" && (
                  <span className="animate-pulse ml-0.5">▋</span>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={sendSpeak}
            className="flex items-center gap-2 px-3 py-2 border-t border-[#00ff44]/20 bg-[#000e00]">
            <span className="text-cyan-400 text-xs shrink-0">you &gt;</span>
            <input
              ref={chatInputRef}
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              disabled={chatStreaming}
              placeholder={chatStreaming ? "..." : "say something..."}
              className="flex-1 bg-transparent border-none outline-none text-cyan-400 text-xs placeholder:text-[#00ff44]/20 disabled:opacity-40"
            />
            <button type="submit" disabled={chatStreaming || !chatInput.trim()}
              className="text-[9px] text-[#00ff44]/60 hover:text-[#00ff44] disabled:opacity-20 tracking-widest transition-colors">
              SPEAK
            </button>
          </form>
        </div>
      )}

      {/* Nearby agent info strip (when not chatting) */}
      {phase === "playing" && !chatOpen && nearbyAgent && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 pointer-events-none z-20">
          <div className="bg-black/70 border border-[#00ff44]/30 px-3 py-1 text-[10px] font-mono text-[#00ff44]/60 text-center">
            {nearbyAgent.occupation} · {nearbyAgent.region} · currently {nearbyAgent.status}
          </div>
        </div>
      )}
    </div>
  );
}
