import { useEffect, useRef, useState, useCallback } from "react";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@workspace/api-client-react";

type AgentDot = { id: number; name: string; lat: number; lng: number; status: string; health: number; region: string };
type AreaStats = { name: string; nativeName: string; count: number; avgHealth: number; statuses: Record<string, number> };

const REGIONS = [
  { name: "North America", nativeName: "VORUNDAL",  lat: 42, lng: -100 },
  { name: "South America", nativeName: "KAYAMARA",  lat: -15, lng: -58 },
  { name: "Europe",        nativeName: "SYLVETH",   lat: 50, lng: 10 },
  { name: "Middle East",   nativeName: "KESSAHAR",  lat: 28, lng: 48 },
  { name: "Africa",        nativeName: "UMBARA",    lat: -5, lng: 20 },
  { name: "South Asia",    nativeName: "INDAVAR",   lat: 20, lng: 78 },
  { name: "East Asia",     nativeName: "ZHENORI",   lat: 35, lng: 120 },
  { name: "Oceania",       nativeName: "THALVUR",   lat: -25, lng: 135 },
];

// Detailed continent polygons [lng, lat] for proper sphere warping
const CONTINENTS: { name: string; color: string; fill: string; pts: [number, number][] }[] = [
  {
    name: "na", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[-168,71],[-145,60],[-140,62],[-130,54],[-125,48],[-120,32],[-117,16],[-105,16],[-100,18],[-85,10],[-82,10],[-80,25],[-66,45],[-53,47],[-53,72],[-168,71]],
  },
  {
    name: "greenland", color: "rgba(0,200,60,0.4)", fill: "rgba(0,60,0,0.25)",
    pts: [[-73,83],[-12,83],[-12,71],[-45,60],[-73,71]],
  },
  {
    name: "sa", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[-80,12],[-65,12],[-50,5],[-35,-5],[-35,-35],[-55,-56],[-68,-56],[-75,-40],[-80,-30],[-85,5],[-80,12]],
  },
  {
    name: "eu_af", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[-18,37],[37,37],[40,40],[42,42],[60,42],[65,38],[75,22],[75,10],[52,10],[52,-35],[-18,-35],[-18,0],[-5,5],[8,5],[16,12],[15,37],[-18,37]],
  },
  {
    name: "eu_north", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[-10,36],[40,36],[45,60],[40,72],[5,72],[-10,56],[-10,36]],
  },
  {
    name: "uk", color: "rgba(0,230,55,0.5)", fill: "rgba(0,80,0,0.3)",
    pts: [[-11,50],[2,50],[2,58],[-5,58],[-5,61],[-11,58]],
  },
  {
    name: "iceland", color: "rgba(0,200,55,0.5)", fill: "rgba(0,70,0,0.3)",
    pts: [[-25,63],[-13,63],[-13,66],[-25,66]],
  },
  {
    name: "as_main", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[25,37],[40,36],[40,72],[178,72],[178,55],[148,40],[148,20],[97,5],[60,5],[35,12],[25,37]],
  },
  {
    name: "india", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[60,22],[78,7],[82,7],[88,22],[100,22],[100,38],[60,38]],
  },
  {
    name: "sea_main", color: "rgba(0,230,55,0.5)", fill: "rgba(0,80,0,0.3)",
    pts: [[100,10],[115,5],[120,1],[125,5],[130,2],[135,-2],[135,-8],[120,-10],[97,-5],[97,10]],
  },
  {
    name: "borneo", color: "rgba(0,220,55,0.45)", fill: "rgba(0,75,0,0.28)",
    pts: [[108,1],[117,7],[118,1],[108,-4],[108,1]],
  },
  {
    name: "java", color: "rgba(0,210,55,0.45)", fill: "rgba(0,70,0,0.28)",
    pts: [[105,-6],[115,-7],[112,-8],[105,-7]],
  },
  {
    name: "sumatra", color: "rgba(0,215,55,0.45)", fill: "rgba(0,72,0,0.28)",
    pts: [[95,5],[105,1],[105,-5],[95,-5],[95,5]],
  },
  {
    name: "australia", color: "rgba(0,255,68,0.55)", fill: "rgba(0,100,0,0.35)",
    pts: [[114,-22],[121,-33],[129,-34],[135,-35],[140,-37],[148,-38],[154,-28],[152,-22],[148,-18],[143,-15],[137,-12],[132,-12],[125,-14],[118,-20],[114,-22]],
  },
  {
    name: "nz_n", color: "rgba(0,210,55,0.45)", fill: "rgba(0,70,0,0.28)",
    pts: [[172,-37],[178,-37],[178,-34],[172,-37]],
  },
  {
    name: "nz_s", color: "rgba(0,210,55,0.45)", fill: "rgba(0,70,0,0.28)",
    pts: [[166,-46],[172,-46],[172,-40],[168,-40],[166,-44]],
  },
  {
    name: "japan_h", color: "rgba(0,220,55,0.45)", fill: "rgba(0,72,0,0.28)",
    pts: [[130,32],[132,34],[136,36],[137,35],[139,40],[141,41],[141,44],[130,42]],
  },
  {
    name: "japan_n", color: "rgba(0,220,55,0.45)", fill: "rgba(0,72,0,0.28)",
    pts: [[140,42],[141,44],[143,44],[143,42],[140,42]],
  },
  {
    name: "madagascar", color: "rgba(0,210,55,0.45)", fill: "rgba(0,70,0,0.28)",
    pts: [[43,-14],[50,-16],[50,-25],[44,-26],[43,-20]],
  },
  {
    name: "cuba", color: "rgba(0,210,55,0.4)", fill: "rgba(0,65,0,0.25)",
    pts: [[-85,22],[-75,20],[-74,23],[-85,23]],
  },
  {
    name: "philippines", color: "rgba(0,210,55,0.4)", fill: "rgba(0,65,0,0.25)",
    pts: [[118,8],[122,16],[124,12],[122,8],[118,8]],
  },
  {
    name: "sri_lanka", color: "rgba(0,200,55,0.4)", fill: "rgba(0,65,0,0.25)",
    pts: [[79,6],[82,6],[82,9],[79,9]],
  },
];

// Small island dots [lng, lat]
const ISLANDS: [number, number][] = [
  [-160, 22], [-157, 21], [-155, 19], // Hawaii
  [-17, 15], [-15, 14], // Cape Verde
  [55, -21], [57, -20], // Mascarene
  [68, -12], [73, 7], // Maldives area
  [103, 1], // Singapore area
  [125, 0], [128, 1], // Sulawesi area
  [150, -6], [152, -5], // PNG
  [178, -18], [179, -16], // Fiji
  [-149, -17], [-152, -17], // Tahiti
  [-170, -14], [-171, -14], // Samoa
  [166, -22], // Vanuatu
  [-63, 18], [-65, 18], // Caribbean islands
  [-61, 15], [-62, 16],
  [25, 37], [26, 37], // Greek islands area
  [28, 36], [23, 38],
  [-16, 28], // Canaries area
];

function latLngToSphere(lat: number, lng: number, rotY: number, rotX: number, R: number) {
  const phi   = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  let x = R * Math.sin(phi) * Math.cos(theta);
  let y = R * Math.cos(phi);
  let z = R * Math.sin(phi) * Math.sin(theta);
  const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
  const x1 = x * cosY - z * sinY, z1 = x * sinY + z * cosY;
  x = x1; z = z1;
  const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
  const y1 = y * cosX - z * sinX, z2 = y * sinX + z * cosX;
  y = y1; z = z2;
  return { x, y, z };
}

function latLngToFlat(lat: number, lng: number, w: number, h: number) {
  return { x: ((lng + 180) / 360) * w, y: ((90 - lat) / 180) * h };
}

function findNearestRegion(lat: number, lng: number) {
  return REGIONS.reduce((best, r) => Math.hypot(r.lat - lat, r.lng - lng) < Math.hypot(best.lat - lat, best.lng - lng) ? r : best);
}

function getRegionStats(regionName: string, nativeName: string, agents: AgentDot[]): AreaStats {
  const ra = agents.filter(a => a.region === regionName);
  const statuses: Record<string, number> = {};
  ra.forEach(a => { statuses[a.status] = (statuses[a.status] || 0) + 1; });
  return { name: regionName, nativeName, count: ra.length, avgHealth: ra.length ? ra.reduce((s, a) => s + a.health, 0) / ra.length : 0, statuses };
}

const LAT_LINES = [-60, -30, 0, 30, 60];
const LNG_LINES = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];

export default function GlobePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef    = useRef<number>(0);
  const rotY      = useRef(0.4);
  const rotX      = useRef(0.3);
  const isDragging = useRef(false);
  const lastMouse  = useRef({ x: 0, y: 0 });
  const velY = useRef(0), velX = useRef(0);
  const pulseRef = useRef(0);

  const [isFlat, setIsFlat]   = useState(false);
  const [zoom, setZoom]       = useState(1);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; agent: AgentDot } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; area: AreaStats } | null>(null);
  const [flatOffset, setFlatOffset] = useState({ x: 0, y: 0 });
  const flatDragging  = useRef(false);
  const flatDragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const flatZoom = useRef(zoom);
  const hoveredAgent = useRef<AgentDot | null>(null);

  const { data: mapData } = useGetWorldMap({ query: { refetchInterval: 5000, queryKey: getGetWorldMapQueryKey() } });
  const agents: AgentDot[] = (mapData as AgentDot[] | undefined) ?? [];
  const agentsRef = useRef<AgentDot[]>([]);
  agentsRef.current = agents;

  // Globe render loop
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
      const W = canvas.width, H = canvas.height;
      const cx = W / 2, cy = H / 2;
      const R = Math.min(W, H) * 0.40 * zoom;

      ctx.clearRect(0, 0, W, H);

      // Starfield background
      if (!('_stars' in canvas)) {
        (canvas as unknown as Record<string, unknown>)['_stars'] = Array.from({ length: 160 }, () => ({
          x: Math.random() * 2000, y: Math.random() * 2000, r: Math.random() * 1.2 + 0.3, b: Math.random()
        }));
      }
      const stars = (canvas as unknown as Record<string, {x:number;y:number;r:number;b:number}[]>)['_stars'];
      stars.forEach(s => {
        const flicker = 0.4 + 0.3 * Math.sin(ts * 0.001 * (1 + s.b) + s.b * 20);
        ctx.beginPath();
        ctx.arc(s.x % W, s.y % H, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0,255,68,${flicker * 0.25})`;
        ctx.fill();
      });

      // Atmosphere outer glow
      const atmOuter = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.3);
      atmOuter.addColorStop(0, "rgba(0,80,20,0.25)");
      atmOuter.addColorStop(0.5, "rgba(0,40,10,0.10)");
      atmOuter.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2);
      ctx.fillStyle = atmOuter; ctx.fill();

      // Ocean fill (dark blue-green)
      const oceanGrad = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.05, cx, cy, R);
      oceanGrad.addColorStop(0, "#001a1a");
      oceanGrad.addColorStop(0.6, "#000d14");
      oceanGrad.addColorStop(1, "#000408");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = oceanGrad; ctx.fill();

      // Atmosphere inner ring
      const atmInner = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.02);
      atmInner.addColorStop(0, "rgba(0,100,40,0)");
      atmInner.addColorStop(0.7, "rgba(0,180,60,0.08)");
      atmInner.addColorStop(1, "rgba(0,220,80,0.18)");
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
      ctx.fillStyle = atmInner; ctx.fill();

      // Globe border
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0,255,68,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();

      // Grid lines
      ctx.strokeStyle = "rgba(0,180,40,0.08)"; ctx.lineWidth = 0.6;
      LAT_LINES.forEach(lat => {
        ctx.beginPath(); let first = true;
        for (let lng = -180; lng <= 180; lng += 3) {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          if (p.z < 0) { first = true; continue; }
          const px = cx + p.x, py = cy - p.y;
          if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
      LNG_LINES.forEach(lng => {
        ctx.beginPath(); let first = true;
        for (let lat = -88; lat <= 88; lat += 3) {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          if (p.z < 0) { first = true; continue; }
          const px = cx + p.x, py = cy - p.y;
          if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });

      // Continent fills — render back-to-front based on center Z
      const sortedConts = [...CONTINENTS].sort((a, b) => {
        const ca = a.pts[0], cb = b.pts[0];
        const pa = latLngToSphere(ca[1], ca[0], rotY.current, rotX.current, R);
        const pb = latLngToSphere(cb[1], cb[0], rotY.current, rotX.current, R);
        return pb.z - pa.z;
      });

      sortedConts.forEach(cont => {
        // Sample points densely along polygon edges for smooth sphere-wrapping fill
        const step = 2; // degrees between interpolated points
        const expandedPts: [number, number][] = [];
        for (let i = 0; i < cont.pts.length; i++) {
          const [lng0, lat0] = cont.pts[i];
          const [lng1, lat1] = cont.pts[(i + 1) % cont.pts.length];
          const dist = Math.hypot(lng1 - lng0, lat1 - lat0);
          const steps = Math.max(1, Math.ceil(dist / step));
          for (let s = 0; s < steps; s++) {
            expandedPts.push([lng0 + (lng1 - lng0) * s / steps, lat0 + (lat1 - lat0) * s / steps]);
          }
        }

        // Project all points, skip if mostly on back face
        const projected = expandedPts.map(([lng, lat]) => {
          const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
          return { ...p, px: cx + p.x, py: cy - p.y };
        });
        const visible = projected.filter(p => p.z > -R * 0.1);
        if (visible.length < 3) return;

        ctx.beginPath();
        let first = true;
        projected.forEach(p => {
          if (p.z < -R * 0.05) { first = true; return; }
          if (first) { ctx.moveTo(p.px, p.py); first = false; } else ctx.lineTo(p.px, p.py);
        });
        ctx.closePath();
        ctx.fillStyle = cont.fill;
        ctx.fill();
        ctx.strokeStyle = cont.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Small islands
      ISLANDS.forEach(([lng, lat]) => {
        const p = latLngToSphere(lat, lng, rotY.current, rotX.current, R);
        if (p.z < 0) return;
        ctx.beginPath();
        ctx.arc(cx + p.x, cy - p.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0,180,50,0.6)";
        ctx.fill();
      });

      // Region labels
      REGIONS.forEach(r => {
        const p = latLngToSphere(r.lat, r.lng, rotY.current, rotX.current, R);
        if (p.z < 0) return;
        const px = cx + p.x, py = cy - p.y;
        ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff88"; ctx.fill();
        ctx.font = "bold 8px monospace";
        ctx.fillStyle = "rgba(0,255,100,0.8)";
        ctx.textAlign = "left";
        ctx.fillText(r.nativeName, px + 4, py + 3);
      });

      // Agent dots
      const pulse = 0.5 + 0.5 * Math.sin(ts * 0.003);
      agentsRef.current.forEach(agent => {
        const p = latLngToSphere(agent.lat, agent.lng, rotY.current, rotX.current, R);
        if (p.z < 0) return;
        const px = cx + p.x, py = cy - p.y;
        const g = Math.round((agent.health / 100) * 220);
        const r_size = 1.8 + pulse * 0.8;
        ctx.beginPath(); ctx.arc(px, py, r_size, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(0,${g},30)`; ctx.fill();
        if (hoveredAgent.current?.id === agent.id) {
          ctx.beginPath(); ctx.arc(px, py, r_size + 3, 0, Math.PI * 2);
          ctx.strokeStyle = "#00ff88"; ctx.lineWidth = 1; ctx.stroke();
        }
      });

      // Specular highlight
      const specGrad = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.38, 0, cx - R * 0.3, cy - R * 0.3, R * 0.55);
      specGrad.addColorStop(0, "rgba(0,255,100,0.06)");
      specGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = specGrad; ctx.fill();

      if (!isDragging.current) {
        velY.current *= 0.95; velX.current *= 0.95;
        rotY.current += velY.current; rotX.current += velX.current;
        if (Math.abs(velY.current) < 0.0005) rotY.current += 0.0015;
        rotX.current = Math.max(-0.7, Math.min(0.7, rotX.current));
      }
      rafRef.current = requestAnimationFrame(render);
    };

    const resize = () => { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; };
    resize();
    window.addEventListener("resize", resize);
    rafRef.current = requestAnimationFrame(render);
    return () => { running = false; cancelAnimationFrame(rafRef.current); window.removeEventListener("resize", resize); };
  }, [isFlat, zoom]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isFlat || e.button === 2) return;
    isDragging.current = true;
    lastMouse.current = { x: e.clientX, y: e.clientY };
    velY.current = 0; velX.current = 0;
  };
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isFlat) return;
    if (isDragging.current) {
      const dx = e.clientX - lastMouse.current.x, dy = e.clientY - lastMouse.current.y;
      velY.current = dx * 0.006; velX.current = dy * 0.006;
      rotY.current += dx * 0.006; rotX.current += dy * 0.006;
      rotX.current = Math.max(-0.7, Math.min(0.7, rotX.current));
      lastMouse.current = { x: e.clientX, y: e.clientY };
      setTooltip(null); return;
    }
    const canvas = canvasRef.current; if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const R = Math.min(canvas.width, canvas.height) * 0.40 * zoom;
    let hit: AgentDot | null = null, minDist = 10;
    agentsRef.current.forEach(agent => {
      const p = latLngToSphere(agent.lat, agent.lng, rotY.current, rotX.current, R);
      if (p.z < 0) return;
      const d = Math.hypot(cx + p.x - mx, cy - p.y - my);
      if (d < minDist) { minDist = d; hit = agent; }
    });
    hoveredAgent.current = hit;
    if (hit) setTooltip({ x: mx, y: my, agent: hit }); else setTooltip(null);
  }, [isFlat, zoom]);

  const handleMouseUp = () => { isDragging.current = false; };
  const handleWheel   = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom(z => { const nz = Math.max(0.5, Math.min(3, z + (e.deltaY < 0 ? 0.15 : -0.15))); flatZoom.current = nz; return nz; });
  };

  const handleContextMenu3D = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current; if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const cx = canvas.width / 2, cy = canvas.height / 2;
    const R = Math.min(canvas.width, canvas.height) * 0.40 * zoom;
    if ((mx - cx) ** 2 + (my - cy) ** 2 > R * R) return;
    let bestRegion = REGIONS[0], bestD = Infinity;
    REGIONS.forEach(r => {
      const p = latLngToSphere(r.lat, r.lng, rotY.current, rotX.current, R);
      if (p.z < 0) return;
      const d = Math.hypot(cx + p.x - mx, cy - p.y - my);
      if (d < bestD) { bestD = d; bestRegion = r; }
    });
    setContextMenu({ x: mx, y: my, area: getRegionStats(bestRegion.name, bestRegion.nativeName, agentsRef.current) });
  }, [zoom]);

  // Flat map handlers
  const handleFlatMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) return;
    flatDragging.current = true;
    flatDragStart.current = { x: e.clientX, y: e.clientY, ox: flatOffset.x, oy: flatOffset.y };
  };
  const handleFlatMouseMove = (e: React.MouseEvent) => {
    if (!flatDragging.current) return;
    setFlatOffset({ x: flatDragStart.current.ox + (e.clientX - flatDragStart.current.x), y: flatDragStart.current.oy + (e.clientY - flatDragStart.current.y) });
  };
  const handleFlatMouseUp = () => { flatDragging.current = false; };
  const handleFlatContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const W = rect.width, H = rect.height;
    const relX = (e.clientX - rect.left - flatOffset.x - W / 2 * (1 - zoom)) / zoom;
    const relY = (e.clientY - rect.top  - flatOffset.y - H / 2 * (1 - zoom)) / zoom;
    const lng = (relX / W) * 360 - 180, lat = 90 - (relY / H) * 180;
    const r = findNearestRegion(lat, lng);
    setContextMenu({ x: e.clientX - rect.left, y: e.clientY - rect.top, area: getRegionStats(r.name, r.nativeName, agentsRef.current) });
  };

  const FLAT_W = 1000, FLAT_H = 500;

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] gap-2">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-primary font-bold tracking-widest text-sm crt-glow">WORLD_MAP // AETHON</h1>
        <div className="flex items-center gap-2 ml-auto text-xs">
          <button onClick={() => { setIsFlat(false); setZoom(1); }}
            className={`px-3 py-1 border transition-colors ${!isFlat ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50"}`}>
            ⊙ GLOBE
          </button>
          <button onClick={() => setIsFlat(true)}
            className={`px-3 py-1 border transition-colors ${isFlat ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground hover:border-primary/50"}`}>
            ▭ FLAT MAP
          </button>
          <div className="flex items-center gap-1 border border-border px-2 py-1">
            <button onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} className="text-primary hover:text-white w-5 text-center font-bold">−</button>
            <span className="w-10 text-center text-muted-foreground">{zoom.toFixed(1)}x</span>
            <button onClick={() => setZoom(z => Math.min(3, z + 0.25))} className="text-primary hover:text-white w-5 text-center font-bold">+</button>
          </div>
          <span className="text-muted-foreground/50">{agents.length} AGENTS</span>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap text-[10px]">
        {REGIONS.map(r => (
          <span key={r.nativeName}>
            <span className="text-primary/80">{r.nativeName}</span>
            <span className="text-muted-foreground/40 ml-1">({r.name})</span>
          </span>
        ))}
        <span className="ml-auto text-muted-foreground/30 hidden md:block">DRAG·SCROLL·RIGHT-CLICK</span>
      </div>

      <div className="flex-1 relative border border-border overflow-hidden bg-black cursor-crosshair select-none" onClick={() => setContextMenu(null)}>
        {!isFlat ? (
          <canvas ref={canvasRef} className="w-full h-full"
            onMouseDown={handleMouseDown} onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
            onWheel={handleWheel} onDoubleClick={() => setZoom(z => Math.min(3, z + 0.5))}
            onContextMenu={handleContextMenu3D}
            style={{ cursor: isDragging.current ? "grabbing" : "grab" }} />
        ) : (
          <div className="w-full h-full overflow-hidden relative"
            onMouseDown={handleFlatMouseDown} onMouseMove={handleFlatMouseMove}
            onMouseUp={handleFlatMouseUp} onMouseLeave={handleFlatMouseUp}
            onWheel={handleWheel} onContextMenu={handleFlatContextMenu}
            style={{ cursor: flatDragging.current ? "grabbing" : "grab" }}>
            <div style={{ width: "100%", height: "100%", transform: `translate(${flatOffset.x}px,${flatOffset.y}px) scale(${zoom})`, transformOrigin: "center center" }}>
              <svg viewBox={`0 0 ${FLAT_W} ${FLAT_H}`} className="w-full h-full" style={{ background: "#00050e" }}>
                {/* Ocean fill */}
                <rect x={0} y={0} width={FLAT_W} height={FLAT_H} fill="#00050e" />
                {/* Grid */}
                {Array.from({ length: 25 }, (_, i) => <line key={`v${i}`} x1={(i/24)*FLAT_W} y1={0} x2={(i/24)*FLAT_W} y2={FLAT_H} stroke="#001a2a" strokeWidth="0.5" />)}
                {Array.from({ length: 13 }, (_, i) => <line key={`h${i}`} x1={0} y1={(i/12)*FLAT_H} x2={FLAT_W} y2={(i/12)*FLAT_H} stroke="#001a2a" strokeWidth="0.5" />)}
                <line x1={0} y1={FLAT_H/2} x2={FLAT_W} y2={FLAT_H/2} stroke="#005500" strokeWidth="1.5" strokeDasharray="6 4" opacity="0.7" />
                {[23.5,-23.5].map(lat => { const y=((90-lat)/180)*FLAT_H; return <line key={lat} x1={0} y1={y} x2={FLAT_W} y2={y} stroke="#002200" strokeWidth="0.8" strokeDasharray="3 6" />; })}
                {/* Continent fills */}
                {CONTINENTS.map(cont => {
                  const pts = cont.pts.map(([lng,lat]) => { const {x,y}=latLngToFlat(lat,lng,FLAT_W,FLAT_H); return `${x},${y}`; }).join(" ");
                  return <polygon key={cont.name} points={pts} fill={cont.fill.replace("0.35","0.45")} stroke={cont.color} strokeWidth="0.8" strokeLinejoin="round" />;
                })}
                {/* Islands */}
                {ISLANDS.map(([lng,lat], i) => { const {x,y}=latLngToFlat(lat,lng,FLAT_W,FLAT_H); return <circle key={i} cx={x} cy={y} r={1.8} fill="rgba(0,180,50,0.6)" />; })}
                {/* Lat labels */}
                {[-60,-30,0,30,60].map(lat => { const y=((90-lat)/180)*FLAT_H; return <text key={lat} x={4} y={y-2} fill="rgba(0,255,68,0.25)" fontSize={8} fontFamily="monospace">{lat}°</text>; })}
                {/* Agent dots */}
                {agents.map(agent => { const {x,y}=latLngToFlat(agent.lat,agent.lng,FLAT_W,FLAT_H); const g=Math.round((agent.health/100)*220); return <circle key={agent.id} cx={x} cy={y} r={2.5} fill={`rgb(0,${g},30)`} opacity="0.9"><title>{agent.name} | {agent.status} | HP:{Math.round(agent.health)}%</title></circle>; })}
                {/* Region labels */}
                {REGIONS.map(r => { const {x,y}=latLngToFlat(r.lat,r.lng,FLAT_W,FLAT_H); return <g key={r.nativeName}><circle cx={x} cy={y} r={4} fill="rgba(0,255,68,0.7)" /><text x={x+6} y={y+4} fill="rgba(0,255,100,0.9)" fontSize={9} fontFamily="monospace" fontWeight="bold">{r.nativeName}</text></g>; })}
              </svg>
            </div>
          </div>
        )}

        {tooltip && !isFlat && (
          <div className="absolute pointer-events-none border border-primary/60 bg-black/95 px-3 py-2 text-xs font-mono text-primary z-20 min-w-[150px]"
               style={{ left: tooltip.x + 14, top: tooltip.y + 14 }}>
            <div className="font-bold mb-1">{tooltip.agent.name}</div>
            <div className="text-muted-foreground">REGION: <span className="text-primary">{tooltip.agent.region}</span></div>
            <div className="text-muted-foreground">STATUS: <span className="text-primary">{tooltip.agent.status?.toUpperCase()}</span></div>
            <div className={tooltip.agent.health > 60 ? "text-green-400" : "text-red-400"}>HP: {Math.round(tooltip.agent.health)}%</div>
          </div>
        )}

        {contextMenu && (
          <div className="absolute border border-primary bg-black/98 p-4 text-xs font-mono z-30 min-w-[220px] shadow-xl"
               style={{ left: Math.min(contextMenu.x, 600), top: Math.min(contextMenu.y, 400) }}
               onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3 border-b border-border pb-2">
              <div>
                <div className="text-primary font-bold tracking-widest">{contextMenu.area.nativeName}</div>
                <div className="text-muted-foreground text-[10px]">{contextMenu.area.name}</div>
              </div>
              <button className="text-muted-foreground hover:text-primary text-lg leading-none" onClick={() => setContextMenu(null)}>×</button>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between"><span className="text-muted-foreground">POPULATION:</span><span className="text-primary">{contextMenu.area.count}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">AVG HEALTH:</span><span className={contextMenu.area.avgHealth > 60 ? "text-green-400" : "text-red-400"}>{contextMenu.area.avgHealth.toFixed(1)}%</span></div>
            </div>
            {Object.keys(contextMenu.area.statuses).length > 0 && (
              <div className="mt-3 border-t border-border pt-2">
                <div className="text-muted-foreground text-[10px] mb-1">ACTIVITIES:</div>
                {Object.entries(contextMenu.area.statuses).slice(0, 5).map(([s, c]) => (
                  <div key={s} className="flex justify-between text-[10px]">
                    <span className="text-foreground/60 truncate max-w-[140px]">{s}</span>
                    <span className="text-primary/60">{c}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
