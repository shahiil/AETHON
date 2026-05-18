import { useGetWorldPolitics, getGetWorldPoliticsQueryKey } from "@workspace/api-client-react";

export default function Politics() {
  const { data, isLoading } = useGetWorldPolitics({
    query: { refetchInterval: 5000, queryKey: getGetWorldPoliticsQueryKey() }
  });

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6">
      <div className="border border-border bg-card p-4">
        <h1 className="text-xl text-primary font-bold tracking-widest uppercase">SOCIETAL_ANALYSIS</h1>
        <p className="text-muted-foreground text-xs mt-1">IDEOLOGICAL AND BELIEF DISTRIBUTION</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border bg-card p-6">
          <h2 className="text-secondary border-b border-border pb-2 mb-6 font-bold tracking-widest">POLITICAL_FACTIONS</h2>
          {isLoading ? (
            <div className="animate-pulse text-muted-foreground">COMPILING DATA...</div>
          ) : (
            <div className="space-y-4">
              {data?.politics.map((item, i) => (
                <BarChartItem key={i} label={item.label} value={item.percentage} count={item.count} color="hsl(var(--secondary))" />
              ))}
            </div>
          )}
        </div>

        <div className="border border-border bg-card p-6">
          <h2 className="text-primary border-b border-border pb-2 mb-6 font-bold tracking-widest">RELIGIOUS_SECTS</h2>
          {isLoading ? (
            <div className="animate-pulse text-muted-foreground">COMPILING DATA...</div>
          ) : (
            <div className="space-y-4">
              {data?.religions.map((item, i) => (
                <BarChartItem key={i} label={item.label} value={item.percentage} count={item.count} color="hsl(var(--primary))" />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BarChartItem({ label, value, count, color }: { label: string, value: number, count: number, color: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="uppercase text-foreground">{label}</span>
        <span className="text-muted-foreground">{value.toFixed(1)}% ({count})</span>
      </div>
      <div className="h-4 w-full bg-background border border-border relative">
        {/* Grid lines */}
        <div className="absolute inset-0 flex justify-between px-1 pointer-events-none opacity-20">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-full w-px bg-foreground" />
          ))}
        </div>
        <div 
          className="h-full relative overflow-hidden" 
          style={{ width: `${value}%`, backgroundColor: color }}
        >
          {/* Bar pattern overlay */}
          <div className="absolute inset-0 w-full h-full" style={{
            backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0.2) 4px)'
          }} />
        </div>
      </div>
    </div>
  );
}