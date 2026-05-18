import { useGetAgent, getGetAgentQueryKey } from "@workspace/api-client-react";
import { useParams, Link } from "wouter";
import { MessageSquare } from "lucide-react";

export default function AgentProfile() {
  const params = useParams();
  const id = Number(params.id);
  
  const { data: agent, isLoading } = useGetAgent(id, {
    query: { enabled: !!id && !isNaN(id), queryKey: getGetAgentQueryKey(id), refetchInterval: 3000 }
  });

  if (isLoading) {
    return <div className="text-primary animate-pulse p-8">FETCHING DOSSIER FOR ID: {id}...</div>;
  }

  if (!agent) {
    return <div className="text-destructive p-8">ERROR: ENTITY NOT FOUND.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/agents" className="text-muted-foreground hover:text-primary mb-4 inline-block text-sm">
        &lt; RETURN TO DATABASE
      </Link>
      
      <div className="border border-border bg-card p-6">
        <div className="flex justify-between items-start mb-6 pb-6 border-b border-border">
          <div>
            <h1 className="text-3xl text-primary font-bold uppercase tracking-widest crt-glow">{agent.name}</h1>
            <p className="text-muted-foreground mt-1">ID: {agent.id} | BORN: TICK {agent.birthYear}</p>
            <div className="mt-4">
              <Link href={`/chat?agentId=${agent.id}`}>
                <button className="flex items-center gap-2 px-4 py-2 border border-cyan-500 text-cyan-500 hover:bg-cyan-500/20 uppercase text-sm font-bold transition-colors">
                  <MessageSquare size={16} />
                  ESTABLISH DIVINE CONTACT
                </button>
              </Link>
            </div>
          </div>
          <div className={`px-4 py-1 border-2 text-lg font-bold uppercase ${agent.isAlive ? 'border-primary text-primary' : 'border-destructive text-destructive'}`}>
            {agent.isAlive ? 'ALIVE' : 'DECEASED'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h3 className="text-secondary font-bold mb-4 tracking-widest border-b border-border pb-1">BIOMETRICS</h3>
            <ProgressBar label="HEALTH" value={agent.health} color={agent.health > 30 ? "bg-primary" : "bg-destructive"} />
            <ProgressBar label="ENERGY" value={agent.energy} color="bg-secondary" />
            <ProgressBar label="HUNGER" value={agent.hunger} color="bg-[#ffaa00]" reverse />
            <ProgressBar label="THIRST" value={agent.thirst} color="bg-[#00aaff]" reverse />
            <ProgressBar label="HAPPINESS" value={agent.happiness} color="bg-[#ff00ff]" />
            
            <div className="mt-4 pt-4 border-t border-border border-dashed">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">MOOD</span>
                <span className="text-[#00ff00] font-bold opacity-80">{agent.mood}</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-secondary font-bold mb-4 tracking-widest border-b border-border pb-1">PROFILE</h3>
            
            <ProfileRow label="AGE" value={agent.age.toString()} />
            <ProfileRow label="GENDER" value={agent.gender} />
            <ProfileRow label="OCCUPATION" value={agent.occupation} />
            <ProfileRow label="PERSONALITY" value={agent.personality} />
            <ProfileRow label="POLITICS" value={agent.politicalAffiliation} />
            <ProfileRow label="RELIGION" value={agent.religion} />
            <ProfileRow label="REGION" value={agent.region} />
            
            <div className="pt-4 mt-4 border-t border-border border-dashed">
              <ProfileRow label="LOCATION" value={`[${agent.lat.toFixed(2)}, ${agent.lng.toFixed(2)}]`} />
              <ProfileRow label="CURRENT_ACTION" value={agent.status} highlight />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ label, value, color, reverse = false }: { label: string, value: number, color: string, reverse?: boolean }) {
  // If reverse is true, higher value means worse (e.g., hunger)
  const isDanger = reverse ? value > 70 : value < 30;
  const barColor = isDanger ? "bg-destructive" : color;
  const displayVal = Math.max(0, Math.min(100, value));
  
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span className={isDanger ? "text-destructive animate-pulse" : "text-foreground"}>
          {displayVal.toFixed(1)}%
        </span>
      </div>
      <div className="h-3 w-full bg-background border border-border">
        <div className={`h-full ${barColor}`} style={{ width: `${displayVal}%` }} />
      </div>
    </div>
  );
}

function ProfileRow({ label, value, highlight = false }: { label: string, value: string, highlight?: boolean }) {
  return (
    <div className="flex justify-between items-baseline py-1 border-b border-border/30 last:border-0">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className={`text-sm text-right max-w-[60%] ${highlight ? 'text-primary crt-glow' : 'text-foreground'}`}>
        {value}
      </span>
    </div>
  );
}