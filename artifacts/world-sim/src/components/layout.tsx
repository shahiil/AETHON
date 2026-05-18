import { Link, useLocation } from "wouter";
import { useSimulationTick, useGetWorldNames, getGetWorldNamesQueryKey } from "@workspace/api-client-react";
import { Terminal, Users, Database, Activity, BarChart2, Lightbulb, MessageSquare, Globe, Gamepad2 } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const tick = useSimulationTick();
  const { data: worldNames } = useGetWorldNames({
    query: { queryKey: getGetWorldNamesQueryKey() }
  });

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-mono relative">
      <div className="scanline" />
      
      <header className="border-b border-border bg-card p-4 flex items-center justify-between sticky top-0 z-10 shadow-md">
        <div className="flex items-center gap-2 text-primary crt-glow">
          <Terminal size={24} />
          <h1 className="text-xl font-bold tracking-widest uppercase">AETHON_SIM<span className="blinking-cursor"></span></h1>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => tick.mutate({})} 
            disabled={tick.isPending}
            className="px-4 py-1 border border-primary text-primary hover:bg-primary/20 transition-colors uppercase text-sm disabled:opacity-50"
          >
            {tick.isPending ? "PROCESSING..." : "FORCE_TICK"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 border-r border-border bg-card flex flex-col hidden md:flex h-[calc(100vh-73px)] sticky top-[73px]">
          <nav className="p-4 flex flex-col gap-2">
            <div className="text-muted-foreground text-xs uppercase tracking-widest mb-2 font-bold">Systems</div>
            <NavItem href="/" icon={<Activity size={18} />} label="DASHBOARD" active={location === "/"} />
            <NavItem href="/agents" icon={<Users size={18} />} label="AGENT_DB" active={location === "/agents"} />
            <NavItem href="/events" icon={<Database size={18} />} label="EVENT_LOG" active={location === "/events"} />
            <NavItem href="/globe" icon={<Globe size={18} />} label="WORLD_MAP" active={location === "/globe"} />
            <NavItem href="/world" icon={<Gamepad2 size={18} />} label="ENTER_WORLD" active={location === "/world"} />
            <NavItem href="/discoveries" icon={<Lightbulb size={18} />} label="DISCOVERIES" active={location === "/discoveries"} />
            <NavItem href="/chat" icon={<MessageSquare size={18} />} label="GOD_TERMINAL" active={location === "/chat"} />
            <NavItem href="/politics" icon={<BarChart2 size={18} />} label="ANALYSIS" active={location === "/politics"} />
          </nav>
          
          <div className="mt-auto p-4 border-t border-border">
            <div className="text-xs text-muted-foreground mb-1">SYSTEM_STATUS:</div>
            <div className="text-primary font-bold animate-pulse text-sm">ONLINE</div>
            <div className="text-xs text-muted-foreground mt-2">WORLD: {worldNames?.worldName || "AETHON"}</div>
            <div className="text-xs text-muted-foreground mt-1">UPTIME: 99.9%</div>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 relative">
          {children}
        </main>
      </div>
      
      {/* Mobile nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-card flex items-center justify-around p-2 z-50">
        <MobileNavItem href="/" icon={<Activity size={20} />} active={location === "/"} />
        <MobileNavItem href="/agents" icon={<Users size={20} />} active={location === "/agents"} />
        <MobileNavItem href="/events" icon={<Database size={20} />} active={location === "/events"} />
        <MobileNavItem href="/discoveries" icon={<Lightbulb size={20} />} active={location === "/discoveries"} />
        <MobileNavItem href="/chat" icon={<MessageSquare size={20} />} active={location === "/chat"} />
        <MobileNavItem href="/politics" icon={<BarChart2 size={20} />} active={location === "/politics"} />
      </div>
    </div>
  );
}

function NavItem({ href, icon, label, active }: { href: string, icon: React.ReactNode, label: string, active: boolean }) {
  return (
    <Link href={href}>
      <div className={`flex items-center gap-3 px-3 py-2 cursor-pointer border-l-2 transition-all ${
        active 
          ? "border-primary bg-primary/10 text-primary" 
          : "border-transparent text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-card-border"
      }`}>
        {icon}
        <span className="uppercase text-sm tracking-wider">{label}</span>
      </div>
    </Link>
  );
}

function MobileNavItem({ href, icon, active }: { href: string, icon: React.ReactNode, active: boolean }) {
  return (
    <Link href={href}>
      <div className={`p-3 rounded transition-all ${
        active ? "text-primary bg-primary/10" : "text-muted-foreground"
      }`}>
        {icon}
      </div>
    </Link>
  );
}