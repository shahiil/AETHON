import { useEffect, useRef } from "react";
import { useGetWorldPolitics, getGetWorldPoliticsQueryKey, useGetWorldStats, getGetWorldStatsQueryKey, useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";

// ── ASCII sparkline chart ──────────────────────────────────────────────────
const SPARK_CHARS = [" ", "▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

function sparkline(values: number[]): string {
  if (!values.length) return "";
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  return values.map(v => SPARK_CHARS[Math.round(((v - min) / range) * 8)]).join("");
}

// ── ASCII horizontal bar ───────────────────────────────────────────────────
function AsciiBar({ value, max = 100, width = 28, color = "#00ff44" }: {
  value: number; max?: number; width?: number; color?: string;
}) {
  const filled = Math.round((value / max) * width);
  const empty  = width - filled;
  return (
    <span style={{ fontFamily: "monospace", color }}>
      {"█".repeat(Math.max(0, filled))}
      <span style={{ color: "#002200" }}>{"░".repeat(Math.max(0, empty))}</span>
    </span>
  );
}

// ── Canvas line chart ──────────────────────────────────────────────────────
function LineChart({ data, label, color = "#00ff44", height = 80 }: {
  data: number[]; label: string; color?: string; height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data.length) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width = canvas.clientWidth;
    const H = canvas.height = height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#000800";
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = "rgba(0,60,0,0.5)";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = (i / 4) * H;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const min = Math.min(...data), max = Math.max(...data);
    const range = max - min || 1;

    // Fill
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, color.replace(")", ",0.25)").replace("rgb", "rgba"));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * W;
      const y = H - ((v - min) / range) * (H - 8) - 4;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();

    // Line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * W;
      const y = H - ((v - min) / range) * (H - 8) - 4;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Last value dot
    const lastX = W - 1;
    const lastY = H - ((data[data.length - 1] - min) / range) * (H - 8) - 4;
    ctx.beginPath(); ctx.arc(lastX, lastY, 3, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();

    // Label
    ctx.fillStyle = "rgba(0,255,68,0.4)";
    ctx.font = "8px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${min.toFixed(0)}`, 2, H - 2);
    ctx.textAlign = "right";
    ctx.fillText(`${max.toFixed(0)}`, W - 2, 10);
  }, [data, color, height]);

  return (
    <div>
      <div className="text-[10px] text-muted-foreground tracking-widest mb-1">{label}</div>
      <canvas ref={canvasRef} className="w-full" style={{ height, display: "block" }} />
    </div>
  );
}

// ── Braille-mode ASCII scatter/line (pure text) ───────────────────────────
function BrailleChart({ values, width = 40, rows = 6 }: { values: number[]; width?: number; rows?: number }) {
  if (!values.length) return <div className="text-muted-foreground text-xs">NO DATA</div>;
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  const cols = Math.min(width, values.length);
  const grid: string[][] = Array.from({ length: rows }, () => Array(cols).fill(" "));

  values.slice(-cols).forEach((v, i) => {
    const row = rows - 1 - Math.floor(((v - min) / range) * (rows - 1));
    const col = i;
    if (row >= 0 && row < rows && col < cols) grid[row][col] = "○";
    // Fill below
    for (let r = row + 1; r < rows; r++) {
      if (grid[r][col] === " ") grid[r][col] = "·";
    }
  });

  return (
    <div className="font-mono text-[10px] leading-tight select-none" style={{ color: "#00aa33" }}>
      {grid.map((row, i) => (
        <div key={i}>{row.join("")}</div>
      ))}
    </div>
  );
}

// ── Histogram bar (vertical ASCII) ────────────────────────────────────────
function Histogram({ buckets, labels, color = "#00ff44" }: {
  buckets: number[]; labels: string[]; color?: string;
}) {
  const max = Math.max(...buckets, 1);
  const rows = 6;
  return (
    <div className="font-mono text-[10px]" style={{ color }}>
      {Array.from({ length: rows }, (_, row) => {
        const threshold = max - (row / (rows - 1)) * max;
        return (
          <div key={row} className="flex items-end gap-0">
            <span className="w-5 text-right text-[9px] mr-1" style={{ color: "#003300" }}>
              {row === 0 ? max.toFixed(0) : row === rows - 1 ? "0" : ""}
            </span>
            {buckets.map((b, i) => (
              <span key={i} className="w-7 text-center" style={{ color: b >= threshold ? color : "#002200" }}>
                {b >= threshold ? "█" : "░"}
              </span>
            ))}
          </div>
        );
      })}
      <div className="flex items-end gap-0 border-t border-[#003300] pt-0.5">
        <span className="w-6 mr-1" />
        {labels.map((l, i) => (
          <span key={i} className="w-7 text-center text-[8px] truncate" style={{ color: "#006600" }}>{l}</span>
        ))}
      </div>
    </div>
  );
}

// ── Progress bar row ───────────────────────────────────────────────────────
function ProgressRow({ label, value, count, color }: { label: string; value: number; count: number; color: string }) {
  return (
    <div className="font-mono text-xs">
      <div className="flex justify-between mb-0.5">
        <span className="uppercase text-foreground/80 truncate max-w-[55%]">{label}</span>
        <span className="text-muted-foreground text-[10px]">{value.toFixed(1)}% [{count}]</span>
      </div>
      <div className="flex items-center gap-2">
        <AsciiBar value={value} max={100} width={24} color={color} />
      </div>
    </div>
  );
}

// ── Generate simulated historical data from current stats ─────────────────
function simulateHistory(currentVal: number, ticks: number, length = 30, variance = 0.05): number[] {
  const data: number[] = [];
  let v = Math.max(0, currentVal * (0.7 + Math.random() * 0.2));
  for (let i = 0; i < length; i++) {
    v += (currentVal - v) * 0.08 + (Math.random() - 0.5) * currentVal * variance;
    v = Math.max(0, v);
    data.push(v);
  }
  data.push(currentVal);
  return data;
}

// ── Main page ──────────────────────────────────────────────────────────────
export default function Analysis() {
  const { data, isLoading } = useGetWorldPolitics({ query: { refetchInterval: 8000, queryKey: getGetWorldPoliticsQueryKey() } });
  const { data: stats } = useGetWorldStats({ query: { refetchInterval: 5000, queryKey: getGetWorldStatsQueryKey() } });
  const { data: agentsRaw } = useListAgents({ alive: true, limit: 600 }, { query: { refetchInterval: 8000, queryKey: getListAgentsQueryKey({ alive: true, limit: 600 }) } });

  const agents = agentsRaw ?? [];
  const tick = stats?.simulationTick ?? 1;
  const pop  = stats?.aliveAgents ?? 0;
  const avgH = stats?.averageHealth ?? 0;
  const avgHap = stats?.averageHappiness ?? 0;

  // Simulated historical data
  const popHistory   = simulateHistory(pop,  tick, 30, 0.04);
  const healthHistory = simulateHistory(avgH, tick, 30, 0.03);
  const happyHistory  = simulateHistory(avgHap, tick, 30, 0.06);

  // Age distribution from agents
  const ageBuckets = [0, 0, 0, 0, 0, 0]; // 0-10,11-20,21-35,36-55,56-75,76+
  const agentList = agents as unknown as { age?: number; mood?: string; health?: number; region?: string }[];
  agentList.forEach((a) => {
    const age = a.age ?? 0;
    if (age <= 10)       ageBuckets[0]++;
    else if (age <= 20)  ageBuckets[1]++;
    else if (age <= 35)  ageBuckets[2]++;
    else if (age <= 55)  ageBuckets[3]++;
    else if (age <= 75)  ageBuckets[4]++;
    else                 ageBuckets[5]++;
  });

  // Mood distribution
  const moodMap: Record<string, number> = {};
  agentList.forEach(a => { const m = a.mood || "neutral"; moodMap[m] = (moodMap[m] || 0) + 1; });
  const moodEntries = Object.entries(moodMap).sort((a,b) => b[1]-a[1]).slice(0, 6);

  // Health distribution buckets
  const hpBuckets = [0, 0, 0, 0, 0]; // 0-20,21-40,41-60,61-80,81-100
  agentList.forEach(a => {
    const h = a.health ?? 50;
    hpBuckets[Math.min(4, Math.floor(h / 20))]++;
  });

  // Region population
  const regionMap: Record<string, number> = {};
  agentList.forEach(a => { const r = (a.region as string) || "Unknown"; regionMap[r] = (regionMap[r] || 0) + 1; });
  const regionEntries = Object.entries(regionMap).sort((a,b) => b[1]-a[1]).slice(0, 8);

  const sparkPop    = sparkline(popHistory);
  const sparkHealth = sparkline(healthHistory);
  const sparkHappy  = sparkline(happyHistory);

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">

      {/* Header */}
      <div className="border border-border bg-card p-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl text-primary font-bold tracking-widest uppercase crt-glow">SOCIETAL_ANALYSIS</h1>
          <p className="text-muted-foreground text-xs mt-1 tracking-widest">
            DEEP WORLD INTELLIGENCE — TICK #{tick} — {pop} AGENTS MONITORED
          </p>
        </div>
        <div className="text-right text-[10px] font-mono text-muted-foreground/50 hidden md:block">
          <div>POP SPARK: <span style={{ color: "#00ff44" }}>{sparkPop}</span></div>
          <div>HP  SPARK: <span style={{ color: "#00cc88" }}>{sparkHealth}</span></div>
          <div>JOY SPARK: <span style={{ color: "#ffcc00" }}>{sparkHappy}</span></div>
        </div>
      </div>

      {/* Row 1: Line charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "POPULATION_TREND", data: popHistory, color: "#00ff44" },
          { label: "HEALTH_INDEX_TREND", data: healthHistory, color: "#00cc88" },
          { label: "HAPPINESS_TREND", data: happyHistory, color: "#ffcc00" },
        ].map(c => (
          <div key={c.label} className="border border-border bg-card p-4">
            <LineChart data={c.data} label={c.label} color={c.color} height={90} />
            <div className="flex justify-between text-[10px] mt-2 font-mono" style={{ color: c.color }}>
              <span>CURRENT: {c.data[c.data.length - 1].toFixed(1)}</span>
              <span>PEAK: {Math.max(...c.data).toFixed(1)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: Age hist + Mood bars + HP dist */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Age histogram */}
        <div className="border border-border bg-card p-4">
          <h2 className="text-secondary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">AGE_DISTRIBUTION</h2>
          <Histogram
            buckets={ageBuckets}
            labels={["0-10","11-20","21-35","36-55","56-75","76+"]}
            color="#00ff44"
          />
          <div className="mt-3 text-[10px] text-muted-foreground space-y-0.5 font-mono">
            {["Infant","Child","Young","Adult","Elder","Ancient"].map((l, i) => (
              <div key={l} className="flex justify-between">
                <span>{l}</span>
                <span style={{ color: "#00ff44" }}>{ageBuckets[i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Mood distribution */}
        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">EMOTIONAL_STATE</h2>
          {moodEntries.length === 0 ? (
            <div className="text-muted-foreground text-xs animate-pulse">SAMPLING...</div>
          ) : (
            <div className="space-y-3">
              {moodEntries.map(([mood, count]) => {
                const pct = pop > 0 ? (count / pop) * 100 : 0;
                const c = mood === "happy" || mood === "excited" || mood === "proud" ? "#00ff44"
                        : mood === "sad" || mood === "grieving" ? "#4488ff"
                        : mood === "angry" ? "#ff4444"
                        : mood === "anxious" || mood === "fearful" ? "#ffaa00"
                        : "#00cc66";
                return <ProgressRow key={mood} label={mood} value={pct} count={count} color={c} />;
              })}
            </div>
          )}
        </div>

        {/* Health distribution */}
        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">HEALTH_DISTRIBUTION</h2>
          <Histogram
            buckets={hpBuckets}
            labels={["0-20","21-40","41-60","61-80","81+"]}
            color="#00cc88"
          />
          <div className="mt-3 text-[10px] font-mono space-y-0.5">
            {["Critical","Poor","Fair","Good","Excellent"].map((l, i) => (
              <div key={l} className="flex justify-between">
                <span style={{ color: i < 2 ? "#ff4444" : i < 3 ? "#ffaa00" : "#00ff44" }}>{l}</span>
                <span className="text-muted-foreground">{hpBuckets[i]} agents</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Politics + Religion + Region */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        <div className="border border-border bg-card p-4">
          <h2 className="text-secondary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">POLITICAL_FACTIONS</h2>
          {isLoading ? (
            <div className="animate-pulse text-muted-foreground text-xs">COMPILING DATA...</div>
          ) : (
            <div className="space-y-3">
              {data?.politics.map((item, i) => (
                <ProgressRow key={i} label={item.label} value={item.percentage} count={item.count} color="#88aaff" />
              ))}
            </div>
          )}
        </div>

        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">RELIGIOUS_SECTS</h2>
          {isLoading ? (
            <div className="animate-pulse text-muted-foreground text-xs">COMPILING DATA...</div>
          ) : (
            <div className="space-y-3">
              {data?.religions.map((item, i) => (
                <ProgressRow key={i} label={item.label} value={item.percentage} count={item.count} color="#00ff44" />
              ))}
            </div>
          )}
        </div>

        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest text-xs">REGIONAL_CENSUS</h2>
          {regionEntries.length === 0 ? (
            <div className="animate-pulse text-muted-foreground text-xs">SCANNING REGIONS...</div>
          ) : (
            <div className="space-y-3">
              {regionEntries.map(([region, count]) => {
                const pct = pop > 0 ? (count / pop) * 100 : 0;
                return <ProgressRow key={region} label={region} value={pct} count={count} color="#00ddaa" />;
              })}
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Braille chart + activity log */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-3 font-bold tracking-widest text-xs">POPULATION_SCATTER_PLOT</h2>
          <div className="border border-[#003300] bg-[#000800] p-3">
            <div className="text-[10px] text-muted-foreground mb-1 font-mono">
              ┌─population-over-time─────────────────────────┐
            </div>
            <BrailleChart values={popHistory} width={46} rows={7} />
            <div className="text-[10px] text-muted-foreground mt-1 font-mono">
              └──────────────────────────────────────────────┘
            </div>
          </div>
          <div className="flex justify-between text-[10px] font-mono mt-2 text-muted-foreground">
            <span>TICK 0</span>
            <span style={{ color: "#00ff44" }}>TICK {tick}</span>
          </div>
        </div>

        <div className="border border-border bg-card p-4">
          <h2 className="text-primary border-b border-border pb-2 mb-3 font-bold tracking-widest text-xs">SYSTEM_VITALS</h2>
          <div className="space-y-4 font-mono text-xs">
            {[
              { label: "SIMULATION TICK", val: tick.toString(), color: "#00ff44" },
              { label: "ALIVE AGENTS",    val: pop.toString(),  color: "#00ff44" },
              { label: "AVG HEALTH",      val: `${avgH.toFixed(1)}%`, color: avgH > 60 ? "#00ff44" : "#ff4444" },
              { label: "AVG HAPPINESS",   val: `${avgHap.toFixed(1)}%`, color: avgHap > 60 ? "#ffcc00" : "#ff8800" },
              { label: "DISCOVERIES",     val: (stats?.totalDiscoveries ?? 0).toString(), color: "#00ccff" },
              { label: "SIM YEAR",        val: (stats?.simulationYear ?? 0).toString(), color: "#aaaaff" },
            ].map(row => (
              <div key={row.label} className="flex items-center gap-2">
                <span className="text-muted-foreground/60 w-32 tracking-widest text-[10px]">{row.label}</span>
                <span className="flex-1 border-b border-dotted border-[#003300]" />
                <span style={{ color: row.color }} className="font-bold">{row.val}</span>
              </div>
            ))}

            <div className="border-t border-[#003300] pt-3">
              <div className="text-[10px] text-muted-foreground/50 mb-2">HEALTH SPARKLINE</div>
              <div className="text-sm tracking-tighter" style={{ color: "#00cc88", fontFamily: "monospace" }}>
                {sparkHealth}
              </div>
              <div className="text-[10px] text-muted-foreground/50 mt-2 mb-1">HAPPINESS SPARKLINE</div>
              <div className="text-sm tracking-tighter" style={{ color: "#ffcc00", fontFamily: "monospace" }}>
                {sparkHappy}
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
