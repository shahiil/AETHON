import { useGetWorldStats, getGetWorldStatsQueryKey, useGetWorldMap, getGetWorldMapQueryKey, useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";

const REGIONS = [
  { name: "Vorundal", lat: 40, lng: -95 },
  { name: "Kayamara", lat: -15, lng: -58 },
  { name: "Sylveth", lat: 48, lng: 5 },
  { name: "Kessahar", lat: 28, lng: 48 },
  { name: "Umbara", lat: -10, lng: 25 },
  { name: "Indavar", lat: 20, lng: 78 },
  { name: "Zhenori", lat: 35, lng: 120 },
];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetWorldStats({ 
    query: { refetchInterval: 3000, queryKey: getGetWorldStatsQueryKey() } 
  });
  
  const { data: mapData, isLoading: mapLoading } = useGetWorldMap({
    query: { refetchInterval: 3000, queryKey: getGetWorldMapQueryKey() }
  });

  const { data: recentAgents, isLoading: agentsLoading } = useListAgents({ limit: 10, alive: true }, {
    query: { refetchInterval: 3000, queryKey: getListAgentsQueryKey({ limit: 10, alive: true }) }
  });

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="SIM_YEAR" value={stats?.simulationYear?.toString() || "..."} loading={statsLoading} glow="cyan" />
        <StatCard title="TICK_COUNT" value={stats?.simulationTick?.toString() || "..."} loading={statsLoading} />
        <StatCard title="POPULATION" value={stats?.aliveAgents?.toString() || "..."} loading={statsLoading} />
        <StatCard title="AVG_HEALTH" value={stats?.averageHealth ? `${stats.averageHealth.toFixed(1)}%` : "..."} loading={statsLoading} color={stats?.averageHealth && stats.averageHealth < 50 ? "red" : "green"} />
        <StatCard title="DISCOVERIES" value={stats?.totalDiscoveries?.toString() || "..."} loading={statsLoading} glow="cyan" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[500px]">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="border border-border bg-card p-4 flex flex-col relative flex-1">
            <h2 className="text-primary border-b border-border pb-2 mb-4 font-bold tracking-widest flex justify-between items-center">
              <span>WORLD_MAP</span>
              <span className="text-sm font-mono opacity-50">WORLD: AETHON</span>
            </h2>
            <div className="flex-1 relative bg-[#051005] border border-border overflow-hidden group">
              {/* World Map SVG / Canvas approximation */}
              <svg width="100%" height="100%" viewBox="0 0 1000 500" preserveAspectRatio="none" className="absolute inset-0 opacity-20">
                <path d="M100 100 C 200 200, 300 0, 400 100 C 500 200, 600 0, 700 100 C 800 200, 900 0, 1000 100 L 1000 500 L 0 500 Z" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary" />
                <path d="M0 250 H 1000 M 500 0 V 500" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="text-primary/30" />
              </svg>
              
              {/* Region Labels */}
              {REGIONS.map(region => {
                const x = ((region.lng + 180) / 360) * 100;
                const y = ((90 - region.lat) / 180) * 100;
                return (
                  <div key={region.name} className="absolute text-[10px] text-primary/50 font-bold uppercase pointer-events-none transform -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
                    {region.name}
                  </div>
                );
              })}
              
              {mapLoading ? (
                <div className="absolute inset-0 flex items-center justify-center text-primary animate-pulse">
                  INITIALIZING MAP DATA...
                </div>
              ) : mapData?.map(agent => {
                const x = ((agent.lng + 180) / 360) * 100;
                const y = ((90 - agent.lat) / 180) * 100;
                const isHealthy = agent.health > 50;
                
                return (
                  <div key={agent.id} className="absolute group/dot" style={{ left: `${x}%`, top: `${y}%` }}>
                    <Link href={`/agent/${agent.id}`}>
                      <div 
                        className="w-2 h-2 rounded-full cursor-pointer hover:scale-150 transition-transform -ml-1 -mt-1"
                        style={{ 
                          backgroundColor: isHealthy ? 'hsl(var(--primary))' : 'hsl(var(--destructive))',
                          boxShadow: `0 0 6px 1px ${isHealthy ? 'hsl(var(--primary))' : 'hsl(var(--destructive))'}`
                        }}
                      />
                    </Link>
                    <div className="absolute hidden group-hover/dot:block bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-black border border-border text-xs w-max z-20 shadow-lg">
                      <div className="font-bold text-primary">{agent.name}</div>
                      <div className="text-muted-foreground">{agent.status}</div>
                      <div className="text-muted-foreground mt-1 pt-1 border-t border-border/50">REGION: {agent.region}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 h-24">
            <StatCard title="AVG HAPPINESS" value={stats?.averageHappiness ? `${stats.averageHappiness.toFixed(1)}%` : "..."} loading={statsLoading} color="primary" />
            <StatCard title="TOTAL BIRTHS" value={(stats as unknown as Record<string, number>)?.totalBirths?.toString() || "..."} loading={statsLoading} color="green" />
            <StatCard title="TOTAL DEATHS" value={(stats as unknown as Record<string, number>)?.totalDeaths?.toString() || "..."} loading={statsLoading} color="red" />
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
                    <div className="text-xs text-[#00ff00] opacity-80 max-w-[35%] truncate">
                      {agent.mood}
                    </div>
                  </div>
                  <div className="mt-2 w-full bg-border h-1 flex">
                    <div className="bg-primary h-full" style={{width: `${agent.health}%`}} />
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

function StatCard({ title, value, loading, color = "primary", glow = "primary" }: { title: string, value: string, loading: boolean, color?: "primary" | "red" | "green", glow?: "primary" | "cyan" | "red" }) {
  const colorClass = color === "red" ? "text-destructive" : color === "green" ? "text-primary" : "text-primary";
  const glowClass = glow === "cyan" ? "crt-glow-cyan" : glow === "red" ? "crt-glow-red" : "crt-glow";
  
  return (
    <div className="border border-border bg-card p-4 flex flex-col justify-between">
      <div className="text-xs text-muted-foreground tracking-widest mb-2">{title}</div>
      <div className={`text-3xl font-bold ${colorClass} ${glowClass} text-right`}>
        {loading ? "---" : value}
      </div>
    </div>
  );
}