import { useEffect, useRef, useState, useCallback } from "react";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@workspace/api-client-react";

type AgentDot = {
  id: number;
  name: string;
  lat: number;
  lng: number;
  status: string;
  health: number;
  region: string;
};

type AreaStats = {
  name: string;
  nativeName: string;
  count: number;
  avgHealth: number;
  statuses: Record<string, number>;
};

const REGIONS = [
  { name: "North America", nativeName: "VORUNDAL", lat: 40, lng: -95 },
  { name: "South America", nativeName: "KAYAMARA", lat: -15, lng: -58 },
  { name: "Europe", nativeName: "SYLVETH", lat: 48, lng: 10 },
  { name: "Middle East", nativeName: "KESSAHAR", lat: 28, lng: 48 },
  { name: "Africa", nativeName: "UMBARA", lat: -5, lng: 20 },
  { name: "South Asia", nativeName: "INDAVAR", lat: 20, lng: 78 },
  { name: "East Asia", nativeName: "ZHENORI", lat: 35, lng: 120 },
  { name: "Oceania", nativeName: "VALDRIS", lat: -25, lng: 135 },
];

// Continents as lat/lng polygon outlines
const CONTINENT_OUTLINES: { name: string; pts: [number, number][] }[] = [
  { name: "na", pts: [[-168,72],[-50,72],[-50,25],[-80,10],[-90,10],[-100,15],[-120,15],[-125,30],[-168,60],[-168,72]] },
  { name: "sa", pts: [[-80,10],[-50,10],[-35,-5],[-35,-55],[-70,-55],[-80,-30],[-85,5],[-80,10]] },
  { name: "eu", pts: [[-10,35],[40,35],[40,70],[-10,70],[-10,35]] },
  { name: "af", pts: [[-18,37],[52,37],[52,-35],[-18,-35],[-18,37]] },
  { name: "as", pts: [[40,10],[145,10],[145,75],[40,75],[40,10]] },
  { name: "oc", pts: [[110,-10],[155,-10],[155,-47],[110,-47],[110,-10]] },
];

function latLngToSphere(lat: number, lng: number, rotY: number, rotX: number, R: number): { x: number; y: number; z: number } {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  let x = R * Math.sin(phi) * Math.cos(theta);
  let y = R * Math.cos(phi);
  let z = R * Math.sin(phi) * Math.sin(theta);

  // Rotate Y
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  x = x1; z = z1;

  // Rotate X
  const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
  const y1 = y * cosX - z * sinX;
  const z2 = y * sinX + z * cosX;
  y = y1; z = z2;

  return { x, y, z };
}

function latLngToFlat(lat: number, lng: number, w: number, h: number) {
  return {
    x: ((lng + 180) / 360) * w,
    y: ((90 - lat) / 180) * h,
  };
}

function findNearestRegion(lat: number, lng: number) {
  let best = REGIONS[0];
  let bestD = Infinity;
  REGIONS.forEach(r => {
    const d = Math.hypot(r.lat - lat, r.lng - lng);
    if (d < bestD) { bestD = d; best = r; }
  });
  return best;
}

function getRegionStats(regionName: string, nativeName: string, agents: AgentDot[]): AreaStats {
  const ra = agents.filter(a => a.region === regionName);
  const statuses: Record<string, number> = {};
  ra.forEach(a => { statuses[a.status] = (statuses[a.status] || 0) + 1; });
  const avgHealth = ra.length ? ra.reduce((s, a) => s + a.health, 0) / ra.length : 0;
  return { name: regionName, nativeName, count: ra.length, avgHealth, statuses };
}

// Lat/lng grid lines
const LAT_LINES = [-60, -30, 0, 30, 60];
const LNG_LINES = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150, 180];

export default function GlobePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const rotY = useRef(0.4);
  const rotX = useRef(0.3);
  const isDragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const velY = useRef(0);
  const velX = useRef(0);
  const pulseRef = useRef(0);

  const [isFlat, setIsFlat] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; agent: AgentDot } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; area: AreaStats } | null>(null);
  const [flatOffset, setFlatOffset] = useState({ x: 0, y: 0 });
  const flatDragging = useRef(false);
  const flatDragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const flatZoom = useRef(zoom);
  const hoveredAgent = useRef<AgentDot | null>(null);

  const { data: mapData } = useGetWorldMap({
    query: { refetchInterval: 5000, queryKey: getGetWorldMapQueryKey() }
  });
  const agents: AgentDot[] = (mapData as AgentDot[] | undefined) ?? [];
  const agentsRef = useRef<AgentDot[]>([]);
  agentsRef.current = agents;

  // Globe canvas render loop
  useEffect(() => {
    if (isFlat) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let running = true;

    const render = (ts: number) => {
      if (!running) return;
      pulseRef.current = ts;

      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;
      const R = Math.min(W, H) * 0.38 * zoom;

      ctx.clearRect(0, 0, W, H);

      // Dark background with subtle radial glow
      const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 1.8);
      bgGrad.addColorStop(0, "#001800");
      bgGrad.addColorStop(1, "#000000");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Atmosphere glow
      const atmGrad = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.15);
      atmGrad.addColorStop(0, "rgba(0,255,68,0.10)");
      atmGrad.addColorStop(1, "rgba(0,255,68,0)");
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fillStyle = atmGrad;
      ctx.fill();

      // Globe base fill
      const globeGrad = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.05, cx, cy, R);
      globeGrad.addColorStop(0, "#003300");
      globeGrad.addColorStop(1, "#000d00");
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = globeGrad;
      ctx.fill();
      ctx.strokeStyle = "rgba(0,255,68,0.15)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Grid lines (lat/lng)
      ctx.strokeStyle = "rgba(0,255,68,0.08)";
      ctx.lineWidth = 0.7;

      // Latitude lines
      LAT_LINES.forEach(lat => {
        ctx.beginPath();
        let first = true;
        for (let lng = -180; lng <= 180; lng += 4) {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          if (p.z < 0) { first = true; continue; }
          const px = cx + p.x, py = cy - p.y;
          if (first) { ctx.moveTo(px, py); first = false; }
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });

      // Longitude lines
      LNG_LINES.forEach(lng => {
        ctx.beginPath();
        let first = true;
        for (let lat = -90; lat <= 90; lat += 4) {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          if (p.z < 0) { first = true; continue; }
          const px = cx + p.x, py = cy - p.y;
          if (first) { ctx.moveTo(px, py); first = false; }
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });

      // Continent outlines
      CONTINENT_OUTLINES.forEach(cont => {
        ctx.beginPath();
        let first = true;
        cont.pts.forEach(([lng, lat]) => {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          if (p.z < 0) { first = true; return; }
          const px = cx + p.x, py = cy - p.y;
          if (first) { ctx.moveTo(px, py); first = false; }
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = "rgba(0,80,0,0.25)";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,255,68,0.3)";
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Region label markers
      REGIONS.forEach(r => {
        const p = latLngToSphere(r.lat, r.lng, rotY.current, rotX.current, R);
        if (p.z < 0) return;
        const px = cx + p.x, py = cy - p.y;

        // Marker circle
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff44";
        ctx.fill();

        // Label
        ctx.font = "bold 9px monospace";
        ctx.fillStyle = "rgba(0,255,100,0.75)";
        ctx.fillText(r.nativeName, px + 5, py + 4);
      });

      // Agent dots
      const pulse = 0.5 + 0.5 * Math.sin(ts * 0.003);
      agentsRef.current.forEach(agent => {
        const p = latLngToSphere(agent.lat, agent.lng, rotY.current, rotX.current, R);
        if (p.z < 0) return;
        const px = cx + p.x, py = cy - p.y;
        const g = Math.round((agent.health / 100) * 220);
        const r_size = 2 + pulse * 1;

        ctx.beginPath();
        ctx.arc(px, py, r_size, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(0,${g},0)`;
        ctx.fill();

        if (hoveredAgent.current?.id === agent.id) {
          ctx.beginPath();
          ctx.arc(px, py, r_size + 3, 0, Math.PI * 2);
          ctx.strokeStyle = "#00ff88";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      // Gentle auto-rotate
      if (!isDragging.current) {
        velY.current *= 0.95;
        velX.current *= 0.95;
        rotY.current += velY.current;
        rotX.current += velX.current;
        if (Math.abs(velY.current) < 0.0005) rotY.current += 0.002;
        // Clamp tilt
        rotX.current = Math.max(-0.8, Math.min(0.8, rotX.current));
      }

      rafRef.current = requestAnimationFrame(render);
    };

    const resize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    rafRef.current = requestAnimationFrame(render);

    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [isFlat, zoom]);

  // Mouse/touch handlers (globe)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (isFlat || e.button === 2) return;
    isDragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    velY.current = 0;
    velX.current = 0;
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isFlat) return;
    if (isDragging.current) {
      const dx = e.clientX - lastMouse.current.x;
      const dy = e.clientY - lastMouse.current.y;
      velY.current = dx * 0.006;
      velX.current = dy * 0.006;
      rotY.current += dx * 0.006;
      rotX.current += dy * 0.006;
      rotX.current = Math.max(-0.8, Math.min(0.8, rotX.current));
      lastMouse.current = { x: e.clientX, y: e.clientY };
      setTooltip(null);
      return;
    }

    // Hit-test agents for tooltip
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const R = Math.min(canvas.width, canvas.height) * 0.38 * zoom;

    let hit: AgentDot | null = null;
    let minDist = 10;
    agentsRef.current.forEach(agent => {
      const p = latLngToSphere(agent.lat, agent.lng, rotY.current, rotX.current, R);
      if (p.z < 0) return;
      const px = cx + p.x, py = cy - p.y;
      const d = Math.hypot(px - mx, py - my);
      if (d < minDist) { minDist = d; hit = agent; }
    });

    if (hit) {
      hoveredAgent.current = hit;
      setTooltip({ x: mx, y: my, agent: hit });
    } else {
      hoveredAgent.current = null;
      setTooltip(null);
    }
  }, [isFlat, zoom]);

  const handleMouseUp = () => { isDragging.current = false; };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom(z => {
      const nz = Math.max(0.5, Math.min(3, z + delta));
      flatZoom.current = nz;
      if (nz >= 2.5 && !isFlat) setIsFlat(true);
      return nz;
    });
  };

  const handleDblClick = () => {
    setZoom(z => Math.min(3, z + 0.8));
  };

  const handleContextMenu3D = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const R = Math.min(canvas.width, canvas.height) * 0.38 * zoom;

    // Check if click is on globe
    const dx = mx - cx, dy = my - cy;
    if (dx * dx + dy * dy > R * R) return;

    // Reverse-project screen coords to lat/lng
    // Approximate by finding nearest agent or region
    let bestRegion = REGIONS[0];
    let bestD = Infinity;
    REGIONS.forEach(r => {
      const p = latLngToSphere(r.lat, r.lng, rotY.current, rotX.current, R);
      if (p.z < 0) return;
      const px = cx + p.x, py = cy - p.y;
      const d = Math.hypot(px - mx, py - my);
      if (d < bestD) { bestD = d; bestRegion = r; }
    });

    setContextMenu({
      x: mx,
      y: my,
      area: getRegionStats(bestRegion.name, bestRegion.nativeName, agentsRef.current),
    });
  }, [zoom]);

  // Flat map handlers
  const handleFlatMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    flatDragging.current = true;
    flatDragStart.current = { x: e.clientX, y: e.clientY, ox: flatOffset.x, oy: flatOffset.y };
  };
  const handleFlatMouseMove = (e: React.MouseEvent) => {
    if (!flatDragging.current) return;
    setFlatOffset({
      x: flatDragStart.current.ox + (e.clientX - flatDragStart.current.x),
      y: flatDragStart.current.oy + (e.clientY - flatDragStart.current.y),
    });
  };
  const handleFlatMouseUp = () => { flatDragging.current = false; };

  const handleFlatContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const relX = (e.clientX - rect.left - flatOffset.x - rect.width / 2 * (1 - zoom)) / zoom;
    const relY = (e.clientY - rect.top - flatOffset.y - rect.height / 2 * (1 - zoom)) / zoom;
    const W = rect.width, H = rect.height;
    const lng = (relX / W) * 360 - 180;
    const lat = 90 - (relY / H) * 180;
    const r = findNearestRegion(lat, lng);
    setContextMenu({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      area: getRegionStats(r.name, r.nativeName, agentsRef.current),
    });
  };

  const FLAT_W = 1000;
  const FLAT_H = 500;

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] gap-2">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-primary font-bold tracking-widest text-sm crt-glow">WORLD_MAP // AETHON</h1>
        <div className="flex items-center gap-2 ml-auto text-xs">
          <button
            onClick={() => { setIsFlat(false); setZoom(1); }}
            className={`px-3 py-1 border transition-colors ${!isFlat ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50"}`}
          >
            ⊙ GLOBE
          </button>
          <button
            onClick={() => setIsFlat(true)}
            className={`px-3 py-1 border transition-colors ${isFlat ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50"}`}
          >
            ▭ FLAT MAP
          </button>
          <div className="flex items-center gap-1 border border-border px-2 py-1">
            <button onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} className="text-primary hover:text-white w-5 text-center font-bold">−</button>
            <span className="w-10 text-center text-muted-foreground">{zoom.toFixed(1)}x</span>
            <button onClick={() => setZoom(z => Math.min(3, z + 0.25))} className="text-primary hover:text-white w-5 text-center font-bold">+</button>
          </div>
          <span className="text-muted-foreground/50">{agents.length} AGENTS LIVE</span>
        </div>
      </div>

      {/* Region key */}
      <div className="flex gap-3 flex-wrap text-[10px]">
        {REGIONS.map(r => (
          <span key={r.nativeName}>
            <span className="text-primary/80">{r.nativeName}</span>
            <span className="text-muted-foreground/40 ml-1">({r.name})</span>
          </span>
        ))}
        <span className="ml-auto text-muted-foreground/30 hidden md:block">
          DRAG to rotate · SCROLL to zoom · DBL-CLICK to zoom in · RIGHT-CLICK for area stats
        </span>
      </div>

      {/* Map viewport */}
      <div
        className="flex-1 relative border border-border overflow-hidden bg-black cursor-crosshair select-none"
        onClick={() => setContextMenu(null)}
      >
        {!isFlat ? (
          // ── 3D Globe (Canvas 2D) ──
          <canvas
            ref={canvasRef}
            className="w-full h-full"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
            onDoubleClick={handleDblClick}
            onContextMenu={handleContextMenu3D}
            style={{ cursor: isDragging.current ? "grabbing" : "grab" }}
          />
        ) : (
          // ── Flat 2D Mercator Map ──
          <div
            className="w-full h-full overflow-hidden relative"
            onMouseDown={handleFlatMouseDown}
            onMouseMove={handleFlatMouseMove}
            onMouseUp={handleFlatMouseUp}
            onMouseLeave={handleFlatMouseUp}
            onWheel={handleWheel}
            onContextMenu={handleFlatContextMenu}
            style={{ cursor: flatDragging.current ? "grabbing" : "grab" }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                transform: `translate(${flatOffset.x}px, ${flatOffset.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <svg viewBox={`0 0 ${FLAT_W} ${FLAT_H}`} className="w-full h-full" style={{ background: "#000d00" }}>
                {/* Grid */}
                {Array.from({ length: 25 }, (_, i) => (
                  <line key={`v${i}`} x1={(i / 24) * FLAT_W} y1={0} x2={(i / 24) * FLAT_W} y2={FLAT_H}
                    stroke="#003300" strokeWidth="0.5" opacity={0.5} />
                ))}
                {Array.from({ length: 13 }, (_, i) => (
                  <line key={`h${i}`} x1={0} y1={(i / 12) * FLAT_H} x2={FLAT_W} y2={(i / 12) * FLAT_H}
                    stroke="#003300" strokeWidth="0.5" opacity={0.5} />
                ))}
                {/* Equator */}
                <line x1={0} y1={FLAT_H / 2} x2={FLAT_W} y2={FLAT_H / 2}
                  stroke="#005500" strokeWidth="1.5" strokeDasharray="6 4" opacity={0.7} />
                {/* Tropics */}
                {[23.5, -23.5].map(lat => {
                  const y = ((90 - lat) / 180) * FLAT_H;
                  return <line key={lat} x1={0} y1={y} x2={FLAT_W} y2={y}
                    stroke="#003300" strokeWidth="0.8" strokeDasharray="3 6" opacity={0.5} />;
                })}

                {/* Continent fills */}
                {CONTINENT_OUTLINES.map(cont => {
                  const pts = cont.pts.map(([lng, lat]) => {
                    const { x, y } = latLngToFlat(lat, lng, FLAT_W, FLAT_H);
                    return `${x},${y}`;
                  }).join(" ");
                  return <polygon key={cont.name} points={pts} fill="rgba(0,80,0,0.25)" stroke="rgba(0,255,68,0.3)" strokeWidth="1" />;
                })}

                {/* Lat/lng labels */}
                {[-60, -30, 0, 30, 60].map(lat => {
                  const y = ((90 - lat) / 180) * FLAT_H;
                  return <text key={lat} x={4} y={y - 2} fill="rgba(0,255,68,0.3)" fontSize={8} fontFamily="monospace">{lat}°</text>;
                })}

                {/* Agent dots */}
                {agents.map(agent => {
                  const { x, y } = latLngToFlat(agent.lat, agent.lng, FLAT_W, FLAT_H);
                  const g = Math.round((agent.health / 100) * 220);
                  return (
                    <circle key={agent.id} cx={x} cy={y} r={2.5}
                      fill={`rgb(0,${g},0)`} opacity={0.85}>
                      <title>{agent.name} | {agent.status} | Health: {Math.round(agent.health)}%</title>
                    </circle>
                  );
                })}

                {/* Region labels */}
                {REGIONS.map(r => {
                  const { x, y } = latLngToFlat(r.lat, r.lng, FLAT_W, FLAT_H);
                  return (
                    <g key={r.nativeName}>
                      <circle cx={x} cy={y} r={5} fill="rgba(0,255,68,0.6)" />
                      <text x={x + 7} y={y + 4} fill="rgba(0,255,100,0.9)" fontSize={10}
                        fontFamily="monospace" fontWeight="bold">{r.nativeName}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {/* Hover tooltip (globe only) */}
        {tooltip && !isFlat && (
          <div
            className="absolute pointer-events-none border border-primary/60 bg-black/95 px-3 py-2 text-xs font-mono text-primary z-20 min-w-[160px] shadow-lg shadow-primary/10"
            style={{ left: tooltip.x + 14, top: tooltip.y + 14 }}
          >
            <div className="font-bold mb-1 text-sm">{tooltip.agent.name}</div>
            <div className="text-muted-foreground">REGION: <span className="text-primary">{tooltip.agent.region}</span></div>
            <div className="text-muted-foreground">STATUS: <span className="text-primary">{tooltip.agent.status?.toUpperCase()}</span></div>
            <div className="text-muted-foreground">HEALTH:
              <span className={tooltip.agent.health > 60 ? " text-green-400" : " text-red-400"}>
                {" "}{Math.round(tooltip.agent.health)}%
              </span>
            </div>
          </div>
        )}

        {/* Right-click area stats */}
        {contextMenu && (
          <div
            className="absolute border border-primary bg-black/98 p-4 text-xs font-mono z-30 min-w-[230px] shadow-xl shadow-primary/20"
            style={{ left: Math.min(contextMenu.x, 600), top: Math.min(contextMenu.y, 400) }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-3 border-b border-border pb-2">
              <div>
                <div className="text-primary font-bold tracking-widest">{contextMenu.area.nativeName}</div>
                <div className="text-muted-foreground/50 text-[10px]">{contextMenu.area.name}</div>
              </div>
              <button onClick={() => setContextMenu(null)} className="text-muted-foreground hover:text-primary text-lg leading-none">×</button>
            </div>
            <div className="space-y-1.5 text-muted-foreground">
              <div className="flex justify-between">
                <span>POPULATION</span>
                <span className="text-primary font-bold">{contextMenu.area.count}</span>
              </div>
              <div className="flex justify-between">
                <span>AVG HEALTH</span>
                <span className={contextMenu.area.avgHealth > 60 ? "text-green-400" : "text-orange-400"}>
                  {Math.round(contextMenu.area.avgHealth)}%
                </span>
              </div>
              {Object.keys(contextMenu.area.statuses).length > 0 && (
                <div className="border-t border-border pt-2 mt-1">
                  <div className="text-muted-foreground/50 text-[10px] mb-1.5 tracking-widest">ACTIVITY</div>
                  {Object.entries(contextMenu.area.statuses)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 6)
                    .map(([status, count]) => (
                      <div key={status} className="flex justify-between gap-4">
                        <span>{status.toUpperCase()}</span>
                        <span className="text-primary">{count}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
