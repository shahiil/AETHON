import { Link, useLocation } from "wouter";
import { useSimulationTick, useGetWorldNames, getGetWorldNamesQueryKey } from "@workspace/api-client-react";
import { Terminal, Users, Database, Activity, BarChart2, Lightbulb, MessageSquare, Globe, Gamepad2, Phone, BookOpen } from "lucide-react";
import { useState } from "react";
import { isMuted, toggleMute } from "@/lib/sounds";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const tick = useSimulationTick();
  const [muted, setMutedState] = useState(isMuted);
  const { data: worldNames } = useGetWorldNames({
    query: { queryKey: getGetWorldNamesQueryKey() }
  });

  const handleToggleMute = () => {
    const nowMuted = toggleMute();
    setMutedState(nowMuted);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-mono relative">
      <div className="scanline" />

      <header className="border-b border-border bg-card p-3 md:p-4 flex items-center justify-between sticky top-0 z-10 shadow-md">
        <div className="flex items-center gap-2 text-primary crt-glow">
          <Terminal size={20} className="md:w-6 md:h-6" />
          <h1 className="text-base md:text-xl font-bold tracking-widest uppercase">
            AETHON_SIM<span className="blinking-cursor hidden sm:inline"></span>
          </h1>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <button
            onClick={() => tick.mutate()}
            disabled={tick.isPending}
            className="px-2 md:px-4 py-1 border border-primary text-primary hover:bg-primary/20 transition-colors uppercase text-xs md:text-sm disabled:opacity-50"
          >
            {tick.isPending ? "TICK..." : "FORCE_TICK"}
          </button>

          {/* Sound toggle — always visible */}
          <button
            onClick={handleToggleMute}
            title={muted ? "Unmute sounds" : "Mute sounds"}
            className="px-2 py-1 border border-border text-muted-foreground hover:text-primary hover:border-primary/60 transition-colors text-xs tracking-widest"
            style={{ fontFamily: "monospace", minWidth: 36 }}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-56 border-r border-border bg-card flex flex-col hidden md:flex h-[calc(100vh-57px)] sticky top-[57px]">
          <nav className="p-3 flex flex-col gap-1">
            <div className="text-muted-foreground text-xs uppercase tracking-widest mb-2 font-bold">Systems</div>
            <NavItem href="/"            icon={<Activity size={16} />}     label="DASHBOARD"    active={location === "/"} />
            <NavItem href="/agents"      icon={<Users size={16} />}         label="AGENT_DB"     active={location === "/agents"} />
            <NavItem href="/events"      icon={<Database size={16} />}      label="EVENT_LOG"    active={location === "/events"} />
            <NavItem href="/globe"       icon={<Globe size={16} />}         label="WORLD_MAP"    active={location === "/globe"} />
            <NavItem href="/world"       icon={<Gamepad2 size={16} />}      label="ENTER_WORLD"  active={location === "/world"} />
            <NavItem href="/discoveries" icon={<Lightbulb size={16} />}    label="DISCOVERIES"  active={location === "/discoveries"} />
            <NavItem href="/chat"        icon={<MessageSquare size={16} />} label="GOD_TERMINAL" active={location === "/chat"} />
            <NavItem href="/voice"       icon={<Phone size={16} />}         label="VOICE_CALL"   active={location === "/voice"} />
            <NavItem href="/politics"    icon={<BarChart2 size={16} />}     label="ANALYSIS"     active={location === "/politics"} />
            <NavItem href="/culture"     icon={<BookOpen size={16} />}      label="CULTURE"      active={location === "/culture"} />
          </nav>

          <div className="mt-auto p-4 border-t border-border">
            <div className="text-xs text-muted-foreground mb-1">SYSTEM_STATUS:</div>
            <div className="text-primary font-bold animate-pulse text-sm">ONLINE</div>
            <div className="text-xs text-muted-foreground mt-2">WORLD: {worldNames?.worldName || "AETHON"}</div>
            <div className="text-xs text-muted-foreground mt-1">UPTIME: 99.9%</div>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-3 md:p-6 pb-20 md:pb-6 relative">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-card flex items-center justify-around px-1 py-1 z-50">
        <MobileNavItem href="/"            icon={<Activity size={18} />}     label="DASH"    active={location === "/"} />
        <MobileNavItem href="/agents"      icon={<Users size={18} />}         label="AGENTS"  active={location === "/agents"} />
        <MobileNavItem href="/globe"       icon={<Globe size={18} />}         label="MAP"     active={location === "/globe"} />
        <MobileNavItem href="/world"       icon={<Gamepad2 size={18} />}      label="WORLD"   active={location === "/world"} />
        <MobileNavItem href="/chat"        icon={<MessageSquare size={18} />} label="GOD"     active={location === "/chat"} />
        <MobileNavItem href="/voice"       icon={<Phone size={18} />}         label="CALL"    active={location === "/voice"} />
        <MobileNavItem href="/culture"     icon={<BookOpen size={18} />}      label="CULTURE" active={location === "/culture"} />
        <MobileNavItem href="/events"      icon={<Database size={18} />}      label="EVENTS"  active={location === "/events"} />
      </div>
    </div>
  );
}

function NavItem({ href, icon, label, active }: { href: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href}>
      <div className={`flex items-center gap-2 px-3 py-2 cursor-pointer border-l-2 transition-all ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-transparent text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-primary/5"
      }`}>
        {icon}
        <span className="uppercase text-xs tracking-wider">{label}</span>
      </div>
    </Link>
  );
}

function MobileNavItem({ href, icon, label, active }: { href: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link href={href}>
      <div className={`flex flex-col items-center gap-0.5 px-1 py-1 rounded transition-all min-w-[36px] ${
        active ? "text-primary bg-primary/10" : "text-muted-foreground"
      }`}>
        {icon}
        <span className="text-[8px] uppercase tracking-tight leading-none">{label}</span>
      </div>
    </Link>
  );
}
