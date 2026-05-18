import { useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { useState } from "react";
import { Search } from "lucide-react";

export default function Agents() {
  const [page, setPage] = useState(0);
  const [filterAlive, setFilterAlive] = useState<boolean | undefined>(undefined);
  const limit = 50;
  
  const { data: agents, isLoading } = useListAgents(
    { limit, offset: page * limit, alive: filterAlive }, 
    { query: { refetchInterval: 5000, queryKey: getListAgentsQueryKey({ limit, offset: page * limit, alive: filterAlive }) } }
  );

  return (
    <div className="max-w-7xl mx-auto flex flex-col h-full gap-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border border-border bg-card p-4">
        <div>
          <h1 className="text-xl text-primary font-bold tracking-widest uppercase">AGENT_DATABASE</h1>
          <p className="text-muted-foreground text-xs mt-1">QUERY_RESULTS: {agents?.length || 0} ENTITIES FOUND</p>
        </div>
        
        <div className="flex gap-4 w-full sm:w-auto">
          <div className="flex bg-background border border-border w-full sm:w-auto">
            <button 
              className={`px-3 py-1 text-sm ${filterAlive === undefined ? 'bg-primary text-background' : 'text-muted-foreground hover:text-primary'}`}
              onClick={() => setFilterAlive(undefined)}
            >
              ALL
            </button>
            <button 
              className={`px-3 py-1 text-sm ${filterAlive === true ? 'bg-primary text-background' : 'text-muted-foreground hover:text-primary'}`}
              onClick={() => setFilterAlive(true)}
            >
              ALIVE
            </button>
            <button 
              className={`px-3 py-1 text-sm ${filterAlive === false ? 'bg-primary text-background' : 'text-muted-foreground hover:text-primary'}`}
              onClick={() => setFilterAlive(false)}
            >
              DEAD
            </button>
          </div>
        </div>
      </div>

      <div className="border border-border bg-card flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-background border-b border-border text-muted-foreground">
              <tr>
                <th className="p-3 font-normal">ID</th>
                <th className="p-3 font-normal">NAME</th>
                <th className="p-3 font-normal">AGE</th>
                <th className="p-3 font-normal">STATUS</th>
                <th className="p-3 font-normal w-48">HEALTH</th>
                <th className="p-3 font-normal">STATE</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground animate-pulse">
                    RUNNING QUERY...
                  </td>
                </tr>
              ) : agents?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    NO RECORDS FOUND.
                  </td>
                </tr>
              ) : (
                agents?.map(agent => (
                  <tr key={agent.id} className="border-b border-border/50 hover:bg-primary/5 transition-colors">
                    <td className="p-3 text-muted-foreground">{agent.id}</td>
                    <td className="p-3">
                      <Link href={`/agent/${agent.id}`} className="text-primary hover:text-secondary underline decoration-primary/30 underline-offset-4">
                        {agent.name}
                      </Link>
                    </td>
                    <td className="p-3">{agent.age}</td>
                    <td className="p-3 truncate max-w-[200px]">{agent.status}</td>
                    <td className="p-3">
                      <div className="w-full bg-background border border-border h-2 flex mt-1">
                        <div 
                          className={`${agent.health > 50 ? 'bg-primary' : 'bg-destructive'}`} 
                          style={{width: `${Math.max(0, agent.health)}%`}} 
                        />
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 text-xs border ${agent.isAlive ? 'border-primary text-primary' : 'border-destructive text-destructive'}`}>
                        {agent.isAlive ? 'ALIVE' : 'DEAD'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        <div className="mt-auto border-t border-border p-3 flex justify-between items-center bg-background">
          <button 
            disabled={page === 0} 
            onClick={() => setPage(p => p - 1)}
            className="px-3 py-1 border border-border hover:border-primary disabled:opacity-50 text-sm"
          >
            &lt; PREV
          </button>
          <span className="text-sm text-muted-foreground">PAGE {page + 1}</span>
          <button 
            disabled={!agents || agents.length < limit}
            onClick={() => setPage(p => p + 1)}
            className="px-3 py-1 border border-border hover:border-primary disabled:opacity-50 text-sm"
          >
            NEXT &gt;
          </button>
        </div>
      </div>
    </div>
  );
}