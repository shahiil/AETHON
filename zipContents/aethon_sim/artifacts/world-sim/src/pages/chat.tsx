import { useState, useEffect, useRef, useCallback } from "react";
import { useListAgents, getListAgentsQueryKey } from "@workspace/api-client-react";
import { Search, Filter, X, ChevronDown } from "lucide-react";

type Message = { id?: number; role: "user" | "agent"; content: string; createdAt?: string };
type Agent = { id: number; name: string; occupation: string; region: string; mood: string; age: number; health: number; happiness: number; hunger?: number; thirst?: number; energy?: number; status?: string };

const OCCUPATIONS = ["All","Farmer","Scholar","Soldier","Guard","Engineer","Merchant","Healer","Hunter","Craftsman","Shepherd","Priest","Cook","Builder","Blacksmith","Teacher","Doctor","Artist","Fisherman","Nomad","Miner","Sailor","Politician","Philosopher","Scribe","Trader"];
const MOODS = ["All","happy","content","neutral","sad","angry","anxious","excited","bored","hopeful","lovesick","grieving","proud","fearful","tired"];

// Typewriter hook: plays back text character by character
function useTypewriter(text: string, speed = 18) {
  const [displayed, setDisplayed] = useState("");
  const frameRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setDisplayed("");
    let i = 0;
    const tick = () => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i < text.length) frameRef.current = setTimeout(tick, speed);
    };
    if (text) frameRef.current = setTimeout(tick, speed);
    return () => { if (frameRef.current) clearTimeout(frameRef.current); };
  }, [text, speed]);
  return displayed;
}

// A single message bubble — typewriter for the latest agent message
function MessageBubble({ msg, agentName, isLatest }: { msg: Message; agentName: string; isLatest: boolean }) {
  const shouldType = isLatest && msg.role === "agent";
  const displayed = useTypewriter(shouldType ? msg.content : "", 14);
  const content = shouldType ? displayed : msg.content;
  const showCursor = shouldType && displayed.length < msg.content.length;

  return (
    <div className={`whitespace-pre-wrap leading-relaxed ${msg.role === "user" ? "text-cyan-400" : "text-[#00ff00]"}`}>
      <span className="font-bold opacity-60 text-[10px] tracking-widest">
        {msg.role === "user" ? "> GOD" : `> ${agentName.toUpperCase()}`}
      </span>
      <div className="mt-1 ml-2 text-sm">{content}{showCursor && <span className="animate-pulse">▋</span>}</div>
    </div>
  );
}

export default function Chat() {
  const searchParams = new URLSearchParams(window.location.search);
  const initialAgentId = searchParams.get("agentId") ? Number(searchParams.get("agentId")) : null;

  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(initialAgentId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOccupation, setFilterOccupation] = useState("All");
  const [filterMood, setFilterMood] = useState("All");
  const [showFilters, setShowFilters] = useState(false);
  const [contactedIds, setContactedIds] = useState<Set<number>>(new Set());
  const [showAllAgents, setShowAllAgents] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamAccRef = useRef("");

  const { data: agents } = useListAgents({ alive: true }, {
    query: { refetchInterval: 3000, queryKey: getListAgentsQueryKey({ alive: true }) }
  });
  const selectedAgent = (agents as Agent[] | undefined)?.find((a: Agent) => a.id === selectedAgentId);

  // Load which agents have prior conversations from the API
  useEffect(() => {
    fetch("/api/conversations")
      .then(r => r.json())
      .then((data: { agentIds: number[] }) => {
        if (data.agentIds?.length) {
          setContactedIds(new Set(data.agentIds));
        }
      })
      .catch(() => {});
  }, []);

  // Load history when agent selected
  useEffect(() => {
    if (!selectedAgentId) { setMessages([]); setHistoryLoaded(false); return; }
    setHistoryLoaded(false);
    fetch(`/api/agents/${selectedAgentId}/chat/history`)
      .then(r => r.json())
      .then((data: { role: string; content: string; id?: number; createdAt?: string }[]) => {
        if (Array.isArray(data)) {
          setMessages(data.map(m => ({
            id: m.id, role: m.role === "assistant" ? "agent" : "user" as "user" | "agent",
            content: m.content, createdAt: m.createdAt,
          })));
          if (data.length > 0) setContactedIds(prev => new Set([...prev, selectedAgentId]));
        }
        setHistoryLoaded(true);
      })
      .catch(() => setHistoryLoaded(true));
  }, [selectedAgentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  const handleSendMessage = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !selectedAgentId || isStreaming) return;
    const userMsg = inputMessage.trim();
    setInputMessage("");
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setIsStreaming(true);
    streamAccRef.current = "";

    try {
      const response = await fetch(`/api/agents/${selectedAgentId}/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.content) {
              streamAccRef.current += parsed.content;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.id === -1) return [...prev.slice(0, -1), { ...last, content: streamAccRef.current }];
                return [...prev, { role: "agent", content: streamAccRef.current, id: -1 }];
              });
            }
            if (parsed.done) {
              const final = streamAccRef.current;
              setMessages(prev => [...prev.filter(m => m.id !== -1), { role: "agent", content: final }]);
              setContactedIds(prev => new Set([...prev, selectedAgentId]));
              setIsStreaming(false);
              streamAccRef.current = "";
            }
          } catch { /* skip */ }
        }
      }
    } catch {
      setIsStreaming(false);
    }
  }, [inputMessage, selectedAgentId, isStreaming]);

  const filteredAgents = (agents as Agent[] | undefined)?.filter(a => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || a.name.toLowerCase().includes(q) || a.occupation.toLowerCase().includes(q) || a.region.toLowerCase().includes(q);
    const matchOcc = filterOccupation === "All" || a.occupation === filterOccupation;
    const matchMood = filterMood === "All" || a.mood === filterMood;
    return matchSearch && matchOcc && matchMood;
  }) ?? [];

  const contactedAgents = filteredAgents.filter(a => contactedIds.has(a.id));
  const displayedAgents = showAllAgents ? filteredAgents : contactedAgents;

  // Latest agent message index for typewriter
  const latestAgentMsgIdx = messages.map((m, i) => m.role === "agent" ? i : -1).filter(i => i >= 0).at(-1) ?? -1;

  return (
    <div className="flex h-[calc(100vh-120px)] border border-border bg-card overflow-hidden">
      {/* ── Sidebar ── */}
      <div className="w-80 border-r border-border flex flex-col h-full bg-background/50 shrink-0">
        <div className="p-3 border-b border-border bg-card space-y-2">
          <h2 className="text-primary font-bold tracking-widest text-sm crt-glow">GOD_TERMINAL</h2>
          <div className="relative">
            <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="SEARCH ENTITIES..." className="w-full bg-background border border-border text-xs text-primary pl-6 pr-6 py-1.5 outline-none placeholder:text-muted-foreground/40 focus:border-primary/60" />
            {searchQuery && <button onClick={() => setSearchQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"><X size={10} /></button>}
          </div>

          <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary transition-colors">
            <Filter size={9} /><span>FILTERS</span><ChevronDown size={9} className={`transition-transform ${showFilters ? "rotate-180" : ""}`} />
          </button>

          {showFilters && (
            <div className="space-y-1.5">
              <select value={filterOccupation} onChange={e => setFilterOccupation(e.target.value)}
                className="w-full bg-background border border-border text-[10px] text-primary py-1 px-2 outline-none focus:border-primary/60">
                {OCCUPATIONS.map(o => <option key={o} value={o}>{o.toUpperCase()}</option>)}
              </select>
              <select value={filterMood} onChange={e => setFilterMood(e.target.value)}
                className="w-full bg-background border border-border text-[10px] text-primary py-1 px-2 outline-none focus:border-primary/60">
                {MOODS.map(m => <option key={m} value={m}>{m.toUpperCase()}</option>)}
              </select>
              {(filterOccupation !== "All" || filterMood !== "All") && (
                <button onClick={() => { setFilterOccupation("All"); setFilterMood("All"); }} className="text-[10px] text-red-500/60 hover:text-red-400">CLEAR FILTERS</button>
              )}
            </div>
          )}

          <div className="flex gap-1 text-[10px]">
            <button onClick={() => setShowAllAgents(false)} className={`flex-1 py-1 border text-center transition-colors ${!showAllAgents ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}>
              CONTACTED ({contactedAgents.length})
            </button>
            <button onClick={() => setShowAllAgents(true)} className={`flex-1 py-1 border text-center transition-colors ${showAllAgents ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}>
              ALL ({filteredAgents.length})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {!showAllAgents && contactedAgents.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground leading-relaxed">
              <div className="opacity-40 mb-2">// NO PRIOR CONTACT //</div>
              <button onClick={() => setShowAllAgents(true)} className="text-primary hover:underline">BROWSE ALL ENTITIES</button>
            </div>
          ) : displayedAgents.map((agent: Agent) => (
            <div key={agent.id} onClick={() => setSelectedAgentId(agent.id)}
              className={`p-2 cursor-pointer border text-xs transition-colors ${selectedAgentId === agent.id ? "border-primary bg-primary/15 text-primary" : "border-transparent text-muted-foreground hover:border-primary/40 hover:bg-primary/5"}`}>
              <div className="flex justify-between font-bold">
                <span>{agent.name}</span>
                <span className="opacity-50 text-[9px]">ID:{agent.id}</span>
              </div>
              <div className="flex justify-between mt-0.5 opacity-70 text-[10px]">
                <span>{agent.occupation}</span>
                <span>AGE {agent.age}</span>
              </div>
              <div className="flex justify-between mt-0.5 text-[9px] opacity-50">
                <span>{agent.region}</span>
                <span className={agent.mood === "happy" || agent.mood === "excited" ? "text-green-400" : agent.mood === "sad" || agent.mood === "fearful" || agent.mood === "grieving" ? "text-red-400/70" : agent.mood === "angry" ? "text-orange-400" : ""}>{agent.mood?.toUpperCase()}</span>
              </div>
              {contactedIds.has(agent.id) && <div className="text-[8px] text-primary/40 mt-0.5 tracking-widest">● PRIOR CONTACT</div>}
            </div>
          ))}
        </div>
      </div>

      {/* ── Chat panel ── */}
      <div className="flex-1 flex flex-col h-full bg-black overflow-hidden">
        {selectedAgent ? (
          <>
            {/* Agent header with live biometrics */}
            <div className="p-3 border-b border-border bg-[#030f03] shrink-0">
              <div className="text-primary font-bold text-xs truncate uppercase tracking-widest crt-glow">
                [{selectedAgent.name} | AGE {selectedAgent.age} | {selectedAgent.occupation} | {selectedAgent.region}]
              </div>
              <div className="flex flex-wrap gap-3 mt-1.5 text-[10px] font-mono">
                {[
                  { label: "HEALTH", val: Math.round(selectedAgent.health), color: selectedAgent.health > 60 ? "#00ff68" : "#ff6040" },
                  { label: "MOOD", val: selectedAgent.mood?.toUpperCase(), color: "#00cc44" },
                  { label: "STATUS", val: selectedAgent.status?.toUpperCase() ?? "—", color: "#00aa44" },
                  { label: "HAPPINESS", val: `${Math.round(selectedAgent.happiness)}%`, color: "#00dd55" },
                ].map(({ label, val, color }) => (
                  <span key={label} className="text-muted-foreground">
                    {label}: <span style={{ color }}>{val}</span>
                  </span>
                ))}
              </div>
              <div className="text-muted-foreground/40 text-[9px] mt-1 tracking-widest">
                // DOES NOT KNOW THEY ARE IN A SIMULATION · SPEAKS AS A MORTAL · YOU ARE GOD
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5 font-mono">
              {!historyLoaded && (
                <div className="text-muted-foreground/40 text-xs text-center animate-pulse">LOADING COMMUNION HISTORY...</div>
              )}
              {historyLoaded && messages.length === 0 && !isStreaming && (
                <div className="text-muted-foreground/30 text-xs text-center mt-10 tracking-widest">
                  // CHANNEL OPEN — SPEAK TO ESTABLISH CONTACT //
                </div>
              )}
              {messages.map((msg, i) => (
                <MessageBubble key={`${msg.id}-${i}`} msg={msg} agentName={selectedAgent.name} isLatest={i === latestAgentMsgIdx && !isStreaming} />
              ))}
              {isStreaming && messages[messages.length - 1]?.id === -1 && (
                <div className="text-[#00ff00] text-sm whitespace-pre-wrap leading-relaxed">
                  <span className="font-bold opacity-60 text-[10px] tracking-widest">{`> ${selectedAgent.name.toUpperCase()}`}</span>
                  <div className="mt-1 ml-2">{messages[messages.length - 1].content}<span className="animate-pulse">▋</span></div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={handleSendMessage} className="p-3 border-t border-border bg-[#030f03] flex items-center gap-2 shrink-0">
              <span className="text-cyan-400 font-bold text-xs shrink-0 tracking-widest">GOD &gt;</span>
              <input type="text" value={inputMessage} onChange={e => setInputMessage(e.target.value)}
                disabled={isStreaming} autoFocus
                className="flex-1 bg-transparent border-none outline-none text-cyan-400 text-sm placeholder:text-muted-foreground/30 disabled:opacity-40"
                placeholder={isStreaming ? "AWAITING RESPONSE..." : "TRANSMIT MESSAGE TO MORTAL..."} />
              <button type="submit" disabled={isStreaming || !inputMessage.trim()}
                className="px-3 py-1 border border-primary/50 text-primary/70 hover:bg-primary/10 text-[10px] disabled:opacity-20 transition-colors">
                SEND
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground gap-3">
            <div className="text-5xl opacity-10">⊕</div>
            <div className="tracking-widest uppercase text-sm">// SELECT AN ENTITY TO ESTABLISH DIVINE CONTACT //</div>
            <div className="text-xs opacity-30">
              {contactedIds.size > 0 ? `${contactedIds.size} PRIOR CONTACT(S) IN DATABASE` : "NO PRIOR CONTACTS — USE THE ALL TAB TO FIND AN ENTITY"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
