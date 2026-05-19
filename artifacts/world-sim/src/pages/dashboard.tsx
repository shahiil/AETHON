import { useEffect, useRef, useState } from "react";
import { useGetWorldStats, getGetWorldStatsQueryKey, useGetWorldMap, getGetWorldMapQueryKey, useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";

// Simplified continent polygons [lng, lat]
const LAND_POLYS: [number, number][][] = [
  // North America
  [[-168,71],[-53,71],[-53,25],[-77,8],[-85,9],[-100,16],[-120,15],[-130,30],[-125,48],[-140,62],[-168,62]],
  // Greenland
  [[-73,83],[-12,83],[-12,71],[-45,60],[-73,71]],
  // South America
  [[-80,12],[-50,12],[-35,-3],[-35,-55],[-68,-56],[-80,-30],[-85,5]],
  // Western Europe + Scandinavia
  [[-10,36],[40,36],[40,72],[-5,72],[-10,36]],
  // British Isles
  [[-11,50],[2,50],[2,61],[-5,61],[-11,56]],
  // Africa
  [[-18,37],[52,37],[52,-35],[-18,-35]],
  // Middle East
  [[25,37],[75,37],[75,10],[25,10]],
  // South Asia
  [[60,10],[102,10],[102,38],[60,38]],
  // Central + East Asia + Siberia
  [[40,10],[148,10],[148,78],[40,78]],
  // SE Asia
  [[97,-10],[148,-10],[148,20],[97,20]],
  // Australia
  [[114,-44],[154,-44],[154,-10],[114,-10]],
  // New Zealand
  [[165,-48],[178,-48],[178,-34],[165,-34]],
  // Japan
  [[130,31],[145,31],[145,45],[130,45]],
  // Madagascar
  [[43,-26],[50,-26],[50,-12],[43,-12]],
  // Cuba/Caribbean
  [[-86,20],[-66,20],[-66,24],[-86,24]],
  // Iceland
  [[-25,63],[-13,63],[-13,66],[-25,66]],
];

function pointInPoly(lng: number, lat: number, poly: [number, number][]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function isLand(lng: number, lat: number) {
  for (const poly of LAND_POLYS) {
    if (pointInPoly(lng, lat, poly)) return true;
  }
  return false;
}

const GRID_COLS = 80;
const GRID_ROWS = 36;

// Pre-compute land grid once
let cachedLandGrid: boolean[] | null = null;
function getLandGrid() {
  if (cachedLandGrid) return cachedLandGrid;
  const grid: boolean[] = new Array(GRID_COLS * GRID_ROWS);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const lng = (col / GRID_COLS) * 360 - 180;
      const lat = 90 - (row / GRID_ROWS) * 180;
      grid[row * GRID_COLS + col] = isLand(lng, lat);
    }
  }
  cachedLandGrid = grid;
  return grid;
}

const REGION_LABELS = [
  { name: "VORUNDAL",  lat: 42, lng: -100 },
  { name: "KAYAMARA",  lat: -18, lng: -60 },
  { name: "SYLVETH",   lat: 48, lng: 8 },
  { name: "UMBARA",    lat: -10, lng: 22 },
  { name: "KESSAHAR",  lat: 28, lng: 50 },
  { name: "INDAVAR",   lat: 22, lng: 78 },
  { name: "ZHENORI",   lat: 36, lng: 118 },
  { name: "THALVUR",   lat: -28, lng: 135 },
];

type AgentDot = { id: number; name: string; lat: number; lng: number; health: number; status: string; region: string };

function AsciiWorldMap({ agents }: { agents: AgentDot[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const agentsRef = useRef<AgentDot[]>([]);
  agentsRef.current = agents;
  const rafRef = useRef<number>(0);
  const [hovered, setHovered] = useState<AgentDot | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const landGrid = getLandGrid();

    const resize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    let running = true;
    let tick = 0;

    const render = () => {
      if (!running) return;
      tick++;

      const W = canvas.width;
      const H = canvas.height;
      const cellW = W / GRID_COLS;
      const cellH = H / GRID_ROWS;
      const fontSize = Math.max(7, Math.min(cellW * 1.1, cellH * 0.85));

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#000d00";
      ctx.fillRect(0, 0, W, H);

      ctx.font = `${fontSize}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Draw ASCII grid
      for (let row = 0; row < GRID_ROWS; row++) {
        for (let col = 0; col < GRID_COLS; col++) {
          const land = landGrid[row * GRID_COLS + col];
          const cx = (col + 0.5) * cellW;
          const cy = (row + 0.5) * cellH;

          if (land) {
            const shimmer = 0.7 + 0.1 * Math.sin(tick * 0.015 + col * 0.3 + row * 0.2);
            ctx.fillStyle = `rgba(0,${Math.floor(90 * shimmer)},0,0.9)`;
            ctx.fillText("▓", cx, cy);
          } else {
            const flicker = Math.random() > 0.998 ? 0.25 : 0.12;
            ctx.fillStyle = `rgba(0,${Math.floor(180 * flicker)},0,${flicker})`;
            ctx.fillText("·", cx, cy);
          }
        }
      }

      // Equator line
      const eqY = (H / 2);
      ctx.strokeStyle = "rgba(0,255,68,0.18)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, eqY);
      ctx.lineTo(W, eqY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Region labels
      REGION_LABELS.forEach(r => {
        const x = ((r.lng + 180) / 360) * W;
        const y = ((90 - r.lat) / 180) * H;
        ctx.font = `bold ${Math.max(7, fontSize * 0.75)}px monospace`;
        ctx.fillStyle = "rgba(0,200,80,0.55)";
        ctx.fillText(r.name, x, y);
      });

      // Agent dots
      const pulse = 0.5 + 0.5 * Math.sin(tick * 0.06);
      agentsRef.current.forEach(a => {
        const x = ((a.lng + 180) / 360) * W;
        const y = ((90 - a.lat) / 180) * H;
        const r = 1.8 + pulse * 1.2;
        const g = Math.floor((a.health / 100) * 220);

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,${g},30,0.9)`;
        ctx.fill();

        if (r > 2.5) {
          ctx.beginPath();
          ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0,${g},30,0.25)`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    let best: AgentDot | null = null;
    let bestD = 12;
    agentsRef.current.forEach(a => {
      const x = ((a.lng + 180) / 360) * canvas.width;
      const y = ((90 - a.lat) / 180) * canvas.height;
      const d = Math.hypot(x - mx, y - my);
      if (d < bestD) { bestD = d; best = a; }
    });
    setHovered(best);
    setTooltipPos({ x: mx + 10, y: my + 10 });
  };

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null)}
      />
      {hovered && (
        <div className="absolute pointer-events-none border border-primary/60 bg-black/95 px-3 py-2 text-xs font-mono text-primary z-20"
             style={{ left: tooltipPos.x, top: tooltipPos.y }}>
          <div className="font-bold">{hovered.name}</div>
          <div className="text-muted-foreground">{hovered.region}</div>
          <div style={{ color: hovered.health > 50 ? "#00ff44" : "#ff4444" }}>
            HP: {Math.round(hovered.health)}%
          </div>
        </div>
      )}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" style={{ minHeight: 480 }}>
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="border border-border bg-card p-4 flex flex-col relative flex-1">
            <h2 className="text-primary border-b border-border pb-2 mb-3 font-bold tracking-widest flex justify-between items-center">
              <span>WORLD_MAP // AETHON</span>
              <span className="text-xs font-mono opacity-40">{agents.length} AGENTS LIVE</span>
            </h2>
            <div className="flex-1 relative overflow-hidden border border-border/50"
                 style={{ minHeight: 280, background: "#000d00" }}>
              <AsciiWorldMap agents={agents} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 h-24">
            <StatCard title="AVG HAPPINESS" value={stats?.averageHappiness ? `${stats.averageHappiness.toFixed(1)}%` : "..."} loading={statsLoading} color="primary" />
            <StatCard title="TOTAL BIRTHS"  value={(stats as unknown as Record<string, number>)?.totalBirths?.toString() || "..."} loading={statsLoading} color="green" />
            <StatCard title="TOTAL DEATHS"  value={(stats as unknown as Record<string, number>)?.totalDeaths?.toString() || "..."} loading={statsLoading} color="red" />
          </div>
        </div>

        <div className="border border-border bg-card p-4 flex flex-col h-full">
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
                    <div className="text-muted-foreground text-xs truncate max-w-[60%]">
                      ACT: <span className="text-foreground">{agent.status}</span>
                    </div>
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
