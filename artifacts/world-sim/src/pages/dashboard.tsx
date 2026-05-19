import { useEffect, useRef, useState, useCallback } from "react";
import { useGetWorldStats, getGetWorldStatsQueryKey, useGetWorldMap, getGetWorldMapQueryKey, useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";

const LAND_POLYS: [number, number][][] = [
  [[-168,71],[-53,71],[-53,25],[-77,8],[-85,9],[-100,16],[-120,15],[-130,30],[-125,48],[-140,62],[-168,62]],
  [[-73,83],[-12,83],[-12,71],[-45,60],[-73,71]],
  [[-80,12],[-50,12],[-35,-3],[-35,-55],[-68,-56],[-80,-30],[-85,5]],
  [[-10,36],[40,36],[40,72],[-5,72],[-10,36]],
  [[-11,50],[2,50],[2,61],[-5,61],[-11,56]],
  [[-18,37],[52,37],[52,-35],[-18,-35]],
  [[25,37],[75,37],[75,10],[25,10]],
  [[60,10],[102,10],[102,38],[60,38]],
  [[40,10],[148,10],[148,78],[40,78]],
  [[97,-10],[148,-10],[148,20],[97,20]],
  [[114,-44],[154,-44],[154,-10],[114,-10]],
  [[165,-48],[178,-48],[178,-34],[165,-34]],
  [[130,31],[145,31],[145,45],[130,45]],
  [[43,-26],[50,-26],[50,-12],[43,-12]],
  [[-86,20],[-66,20],[-66,24],[-86,24]],
  [[-25,63],[-13,63],[-13,66],[-25,66]],
];

function pointInPoly(lng: number, lat: number, poly: [number, number][]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function isLand(lng: number, lat: number) {
  for (const poly of LAND_POLYS) if (pointInPoly(lng, lat, poly)) return true;
  return false;
}

const GRID_COLS = 80;
const GRID_ROWS = 36;

let cachedLandGrid: boolean[] | null = null;
function getLandGrid() {
  if (cachedLandGrid) return cachedLandGrid;
  const grid = new Array<boolean>(GRID_COLS * GRID_ROWS);
  for (let row = 0; row < GRID_ROWS; row++)
    for (let col = 0; col < GRID_COLS; col++) {
      const lng = (col / GRID_COLS) * 360 - 180;
      const lat = 90 - (row / GRID_ROWS) * 180;
      grid[row * GRID_COLS + col] = isLand(lng, lat);
    }
  cachedLandGrid = grid;
  return grid;
}

const REGION_LABELS = [
  { name: "VORUNDAL",  lat: 42,  lng: -100 },
  { name: "KAYAMARA",  lat: -18, lng: -60  },
  { name: "SYLVETH",   lat: 50,  lng: 8   },
  { name: "UMBARA",    lat: -10, lng: 22  },
  { name: "KESSAHAR",  lat: 28,  lng: 50  },
  { name: "INDAVAR",   lat: 22,  lng: 78  },
  { name: "ZHENORI",   lat: 38,  lng: 118 },
  { name: "THALVUR",   lat: -28, lng: 135 },
];

type AgentDot = { id: number; name: string; lat: number; lng: number; health: number; status: string; region: string };

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 10;

function AsciiWorldMap({ agents }: { agents: AgentDot[] }) {
  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const agentsRef   = useRef<AgentDot[]>([]);
  const rafRef      = useRef<number>(0);
  const zoomRef     = useRef(1);
  const panRef      = useRef({ x: 0, y: 0 });
  const dragRef     = useRef({ dragging: false, startX: 0, startY: 0, px: 0, py: 0 });
  const [hovered, setHovered]   = useState<AgentDot | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [zoomDisplay, setZoomDisplay] = useState(1);
  agentsRef.current = agents;

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoomDisplay(1);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const landGrid = getLandGrid();

    const resize = () => {
      canvas.width  = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let running = true;
    let tick = 0;

    const render = () => {
      if (!running) return;
      tick++;
      const W = canvas.width, H = canvas.height;
      const zoom = zoomRef.current;
      const panX = panRef.current.x;
      const panY = panRef.current.y;

      const cellW = (W / GRID_COLS) * zoom;
      const cellH = (H / GRID_ROWS) * zoom;
      const originX = (W - GRID_COLS * cellW) / 2 + panX;
      const originY = (H - GRID_ROWS * cellH) / 2 + panY;
      const fontSize = Math.max(6, Math.min(cellW * 1.1, cellH * 0.9));

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#000d00";
      ctx.fillRect(0, 0, W, H);

      ctx.font = `${fontSize}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Visible cell range (skip offscreen)
      const colStart = Math.max(0, Math.floor(-originX / cellW) - 1);
      const colEnd   = Math.min(GRID_COLS - 1, Math.ceil((W - originX) / cellW) + 1);
      const rowStart = Math.max(0, Math.floor(-originY / cellH) - 1);
      const rowEnd   = Math.min(GRID_ROWS - 1, Math.ceil((H - originY) / cellH) + 1);

      for (let row = rowStart; row <= rowEnd; row++) {
        for (let col = colStart; col <= colEnd; col++) {
          const land = landGrid[row * GRID_COLS + col];
          const cx = originX + (col + 0.5) * cellW;
          const cy = originY + (row + 0.5) * cellH;
          if (land) {
            const shimmer = 0.7 + 0.1 * Math.sin(tick * 0.015 + col * 0.3 + row * 0.2);
            ctx.fillStyle = `rgba(0,${Math.floor(85 * shimmer)},0,0.9)`;
            ctx.fillText("▓", cx, cy);
          } else {
            const flicker = Math.random() > 0.998 ? 0.24 : 0.11;
            ctx.fillStyle = `rgba(0,${Math.floor(170 * flicker)},0,${flicker})`;
            ctx.fillText("·", cx, cy);
          }
        }
      }

      // Equator
      const eqY = originY + (H * zoom / 2);
      ctx.strokeStyle = "rgba(0,255,68,0.15)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, eqY); ctx.lineTo(W, eqY); ctx.stroke();
      ctx.setLineDash([]);

      // Region labels
      REGION_LABELS.forEach(r => {
        const x = originX + ((r.lng + 180) / 360) * GRID_COLS * cellW;
        const y = originY + ((90 - r.lat) / 180) * GRID_ROWS * cellH;
        if (x < -50 || x > W + 50 || y < -20 || y > H + 20) return;
        ctx.font = `bold ${Math.max(6, fontSize * 0.75)}px monospace`;
        ctx.fillStyle = "rgba(0,195,75,0.5)";
        ctx.fillText(r.name, x, y);
      });

      // Agent dots
      const pulse = 0.5 + 0.5 * Math.sin(tick * 0.06);
      agentsRef.current.forEach(a => {
        const x = originX + ((a.lng + 180) / 360) * GRID_COLS * cellW;
        const y = originY + ((90 - a.lat) / 180) * GRID_ROWS * cellH;
        if (x < -4 || x > W + 4 || y < -4 || y > H + 4) return;
        const r = 1.6 + pulse * 1.0;
        const g = Math.floor((a.health / 100) * 210);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,${g},30,0.9)`;
        ctx.fill();
        if (r > 2.2) {
          ctx.beginPath();
          ctx.arc(x, y, r + 1.4, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0,${g},30,0.22)`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      });

      // Zoom indicator
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(0,100,30,0.6)";
      ctx.fillText(`ZOOM: ${zoomRef.current.toFixed(1)}×`, W - 8, H - 8);

      rafRef.current = requestAnimationFrame(render);
    };
    rafRef.current = requestAnimationFrame(render);

    // ── Pan + Zoom events ────────────────────────────────────────────
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      const newZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomRef.current * factor));
      const ratio = newZoom / zoomRef.current;
      panRef.current.x = mx - ratio * (mx - panRef.current.x);
      panRef.current.y = my - ratio * (my - panRef.current.y);
      zoomRef.current = newZoom;
      setZoomDisplay(Math.round(newZoom * 10) / 10);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      dragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, px: panRef.current.x, py: panRef.current.y };
      canvas.style.cursor = "grabbing";
    };
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (dragRef.current.dragging) {
        panRef.current.x = dragRef.current.px + e.clientX - dragRef.current.startX;
        panRef.current.y = dragRef.current.py + e.clientY - dragRef.current.startY;
        setHovered(null);
        return;
      }

      // Tooltip
      const zoom = zoomRef.current;
      const W = canvas.width, H = canvas.height;
      const cellW = (W / GRID_COLS) * zoom;
      const cellH = (H / GRID_ROWS) * zoom;
      const originX = (W - GRID_COLS * cellW) / 2 + panRef.current.x;
      const originY = (H - GRID_ROWS * cellH) / 2 + panRef.current.y;

      let best: AgentDot | null = null;
      let bestD = 14;
      agentsRef.current.forEach(a => {
        const x = originX + ((a.lng + 180) / 360) * GRID_COLS * cellW;
        const y = originY + ((90 - a.lat) / 180) * GRID_ROWS * cellH;
        const d = Math.hypot(x - mx, y - my);
        if (d < bestD) { bestD = d; best = a; }
      });
      setHovered(best);
      setTooltipPos({ x: mx + 12, y: my + 10 });
    };
    const onMouseUp = () => { dragRef.current.dragging = false; canvas.style.cursor = "grab"; };
    const onMouseLeave = () => { dragRef.current.dragging = false; setHovered(null); canvas.style.cursor = "grab"; };

    canvas.style.cursor = "grab";
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("mousedown", onMouseDown);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("mouseup", onMouseUp);
    canvas.addEventListener("mouseleave", onMouseLeave);

    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("mouseleave", onMouseLeave);
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full" style={{ display: "block" }} />

      {/* Zoom controls */}
      <div className="absolute top-2 right-2 flex flex-col gap-1 z-10">
        <button onClick={() => {
          const nz = Math.min(ZOOM_MAX, zoomRef.current * 1.4);
          zoomRef.current = nz; setZoomDisplay(Math.round(nz * 10) / 10);
        }} className="text-xs px-2 py-0.5 border border-primary/30 text-primary/60 hover:text-primary hover:border-primary/70 bg-black/80 font-mono transition-colors">+</button>
        <button onClick={() => {
          const nz = Math.max(ZOOM_MIN, zoomRef.current * 0.72);
          zoomRef.current = nz; setZoomDisplay(Math.round(nz * 10) / 10);
        }} className="text-xs px-2 py-0.5 border border-primary/30 text-primary/60 hover:text-primary hover:border-primary/70 bg-black/80 font-mono transition-colors">−</button>
        <button onClick={resetView}
                className="text-[9px] px-1 py-0.5 border border-primary/20 text-primary/40 hover:text-primary/80 bg-black/80 font-mono transition-colors tracking-widest">RST</button>
      </div>

      <div className="absolute bottom-2 left-2 text-[9px] text-primary/30 font-mono select-none pointer-events-none">
        SCROLL:ZOOM · DRAG:PAN
      </div>

      {hovered && (
        <div className="absolute pointer-events-none border border-primary/60 bg-black/95 px-3 py-2 text-xs font-mono text-primary z-20"
             style={{ left: tooltipPos.x, top: tooltipPos.y, maxWidth: 200 }}>
          <div className="font-bold">{hovered.name}</div>
          <div className="text-muted-foreground text-[10px]">{hovered.region}</div>
          <div className="text-[10px]" style={{ color: hovered.health > 50 ? "#00ff44" : "#ff4444" }}>
            HP: {Math.round(hovered.health)}%
          </div>
          <div className="text-[10px] text-muted-foreground truncate">{hovered.status}</div>
        </div>
      )}
      {/* suppress unused warning */}
      <span style={{ display: "none" }}>{zoomDisplay}</span>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetWorldStats({
    query: { refetchInterval: 3000, queryKey: getGetWorldStatsQueryKey() }
  });
  const { data: mapData } = useGetWorldMap({
    query: { refetchInterval: 5000, queryKey: getGetWorldMapQueryKey() }
  });
  const { data: recentAgents, isLoading: agentsLoading } = useListAgents({ limit: 10, alive: true }, {
    query: { refetchInterval: 3000, queryKey: getListAgentsQueryKey({ limit: 10, alive: true }) }
  });

  const agents: AgentDot[] = (mapData as AgentDot[] | undefined) ?? [];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="SIM_YEAR"    value={stats?.simulationYear?.toString() || "..."} loading={statsLoading} glow="cyan" />
        <StatCard title="TICK_COUNT"  value={stats?.simulationTick?.toString() || "..."} loading={statsLoading} />
        <StatCard title="POPULATION"  value={stats?.aliveAgents?.toString() || "..."} loading={statsLoading} />
        <StatCard title="AVG_HEALTH"  value={stats?.averageHealth ? `${stats.averageHealth.toFixed(1)}%` : "..."} loading={statsLoading} color={stats?.averageHealth && stats.averageHealth < 50 ? "red" : "green"} />
        <StatCard title="DISCOVERIES" value={stats?.totalDiscoveries?.toString() || "..."} loading={statsLoading} glow="cyan" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="border border-border bg-card p-4 flex flex-col">
            <h2 className="text-primary border-b border-border pb-2 mb-3 font-bold tracking-widest flex justify-between items-center">
              <span>WORLD_MAP // AETHON</span>
              <span className="text-xs font-mono opacity-40">{agents.length} AGENTS LIVE</span>
            </h2>
            {/* Fixed-height container — map can scroll/zoom inside it */}
            <div className="relative border border-border/50 overflow-hidden"
                 style={{ height: 320, background: "#000d00" }}>
              <AsciiWorldMap agents={agents} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 h-24">
            <StatCard title="AVG HAPPINESS" value={stats?.averageHappiness ? `${stats.averageHappiness.toFixed(1)}%` : "..."} loading={statsLoading} color="primary" />
            <StatCard title="TOTAL BIRTHS"  value={(stats as unknown as Record<string, number>)?.totalBirths?.toString() || "..."} loading={statsLoading} color="green" />
            <StatCard title="TOTAL DEATHS"  value={(stats as unknown as Record<string, number>)?.totalDeaths?.toString() || "..."} loading={statsLoading} color="red" />
          </div>
        </div>

        <div className="border border-border bg-card p-4 flex flex-col" style={{ minHeight: 420 }}>
          <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest flex justify-between">
            <span>LIVE_FEED</span>
            <span className="text-xs animate-pulse">● REC</span>
          </h2>
          <div className="flex-1 overflow-y-auto space-y-3 pr-2">
            {agentsLoading ? (
              <div className="text-muted-foreground text-sm">FETCHING AGENT DATA...</div>
            ) : recentAgents?.map(agent => (
              <Link key={agent.id} href={`/agent/${agent.id}`}>
                <div className="border border-border/50 p-2 text-sm hover:border-primary/50 hover:bg-primary/5 cursor-pointer group transition-colors">
                  <div className="flex justify-between items-start mb-1">
                    <span className="font-bold text-primary group-hover:text-secondary truncate">{agent.name}</span>
                    <span className="text-xs text-muted-foreground">ID:{agent.id}</span>
                  </div>
                  <div className="flex justify-between items-center mb-1">
                    <div className="text-muted-foreground text-xs truncate max-w-[60%]">ACT: <span className="text-foreground">{agent.status}</span></div>
                    <div className="text-xs text-[#00ff00] opacity-80 max-w-[35%] truncate">{agent.mood}</div>
                  </div>
                  <div className="mt-2 w-full bg-border h-1 flex">
                    <div className="bg-primary h-full" style={{ width: `${agent.health}%` }} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, loading, color = "primary", glow = "primary" }: {
  title: string; value: string; loading: boolean;
  color?: "primary" | "red" | "green"; glow?: "primary" | "cyan" | "red";
}) {
  const colorClass = color === "red" ? "text-destructive" : "text-primary";
  const glowClass  = glow === "cyan" ? "crt-glow-cyan" : glow === "red" ? "crt-glow-red" : "crt-glow";
  return (
    <div className="border border-border bg-card p-4 flex flex-col justify-between">
      <div className="text-xs text-muted-foreground tracking-widest mb-2">{title}</div>
      <div className={`text-3xl font-bold ${colorClass} ${glowClass} text-right`}>
        {loading ? "---" : value}
      </div>
    </div>
  );
}
