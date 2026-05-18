import { useListWorldEvents, getListWorldEventsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";

export default function Events() {
  const { data: events, isLoading } = useListWorldEvents({ limit: 100 }, {
    query: { refetchInterval: 3000, queryKey: getListWorldEventsQueryKey({ limit: 100 }) }
  });

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-120px)] flex flex-col">
      <div className="border border-border bg-card p-4 mb-4 flex justify-between items-center">
        <h1 className="text-xl text-primary font-bold tracking-widest uppercase">GLOBAL_EVENT_LOG</h1>
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <span className="inline-block w-2 h-2 bg-primary rounded-full animate-pulse"></span>
          LISTENING
        </div>
      </div>

      <div className="flex-1 border border-border bg-card overflow-hidden flex flex-col">
        <div className="bg-background border-b border-border p-2 grid grid-cols-12 gap-2 text-xs text-muted-foreground">
          <div className="col-span-2">TICK</div>
          <div className="col-span-2">TYPE</div>
          <div className="col-span-2">ENTITY</div>
          <div className="col-span-6">DETAILS</div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1 font-mono flex flex-col-reverse">
          {isLoading ? (
            <div className="p-4 text-muted-foreground animate-pulse text-sm">AWAITING TRANSMISSION...</div>
          ) : events?.length === 0 ? (
             <div className="p-4 text-muted-foreground text-sm">NO EVENTS RECORDED IN CURRENT SESSION.</div>
          ) : (
            events?.map((event) => {
              let colorClass = "text-foreground";
              if (event.type === "DEATH") colorClass = "text-destructive";
              if (event.type === "BIRTH") colorClass = "text-primary";
              if (event.type === "RELATIONSHIP") colorClass = "text-[#00aaff]";
              if (event.type === "WORK") colorClass = "text-secondary";
              
              return (
                <div key={event.id} className="grid grid-cols-12 gap-2 text-sm hover:bg-primary/10 py-1 px-2 border-l-2 border-transparent hover:border-primary transition-colors">
                  <div className="col-span-2 text-muted-foreground">T-{event.simulationTick}</div>
                  <div className={`col-span-2 font-bold ${colorClass}`}>{event.type}</div>
                  <div className="col-span-2 truncate">
                    {event.agentId ? (
                      <Link href={`/agent/${event.agentId}`} className="hover:text-primary underline decoration-border underline-offset-2">
                        {event.agentName || `ID:${event.agentId}`}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">SYSTEM</span>
                    )}
                  </div>
                  <div className="col-span-6 text-muted-foreground truncate" title={event.description}>
                    {event.description}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}