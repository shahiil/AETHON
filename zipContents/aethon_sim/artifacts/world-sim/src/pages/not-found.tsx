import { Link } from "wouter";
import { Terminal } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] border border-destructive bg-card p-8 text-center max-w-2xl mx-auto mt-10">
      <Terminal size={48} className="text-destructive mb-4" />
      <h1 className="text-4xl font-bold text-destructive mb-2 crt-glow-red">ERROR_404</h1>
      <div className="text-xl mb-6 text-foreground uppercase tracking-widest">Sector not found</div>
      
      <p className="text-muted-foreground mb-8 max-w-md font-mono text-sm">
        The requested coordinates do not exist within the current simulation boundaries. 
        Navigation aborted to prevent data corruption.
      </p>
      
      <Link href="/">
        <button className="px-6 py-2 border-2 border-primary text-primary hover:bg-primary hover:text-background font-bold uppercase transition-all tracking-widest">
          Return to Dashboard
        </button>
      </Link>
    </div>
  );
}