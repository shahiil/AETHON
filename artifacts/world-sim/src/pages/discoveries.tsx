import { useListDiscoveries, getListDiscoveriesQueryKey } from "@workspace/api-client-react";

export default function Discoveries() {
  const { data: discoveries, isLoading } = useListDiscoveries({ limit: 100 }, {
    query: { refetchInterval: 3000, queryKey: getListDiscoveriesQueryKey({ limit: 100 }) }
  });

  const getCategoryColor = (category: string) => {
    switch (category.toLowerCase()) {
      case "agriculture": return "text-green-500 border-green-500";
      case "medicine": return "text-cyan-500 border-cyan-500";
      case "engineering": return "text-yellow-500 border-yellow-500";
      case "philosophy": return "text-magenta-500 border-magenta-500";
      default: return "text-primary border-primary";
    }
  };

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-120px)] flex flex-col">
      <div className="border border-border bg-card p-4 mb-4 flex justify-between items-center">
        <h1 className="text-xl text-primary font-bold tracking-widest uppercase">DISCOVERIES_LOG</h1>
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <span className="inline-block w-2 h-2 bg-primary rounded-full animate-pulse"></span>
          RECORDING
        </div>
      </div>

      <div className="flex-1 border border-border bg-card overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono flex flex-col">
          {isLoading ? (
            <div className="text-muted-foreground animate-pulse text-sm">AWAITING TRANSMISSION...</div>
          ) : discoveries?.length === 0 ? (
             <div className="text-muted-foreground text-sm">// NO DISCOVERIES RECORDED YET — CIVILIZATION IS STILL PRIMITIVE //</div>
          ) : (
            discoveries?.map((discovery) => (
              <div key={discovery.id} className="border border-border/50 p-3 hover:border-primary/50 transition-colors bg-background/50">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 text-[10px] uppercase font-bold border ${getCategoryColor(discovery.category)}`}>
                      {discovery.category}
                    </span>
                    <span className="text-white font-bold">{discovery.title}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">T-{discovery.simulationTick}</span>
                </div>
                <div className="text-sm text-[#00ff00] opacity-80 mb-2">
                  {discovery.description}
                </div>
                <div className="text-xs text-muted-foreground">
                  Discovered by <span className="text-primary">{discovery.discoveredBy}</span> in {discovery.region}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}