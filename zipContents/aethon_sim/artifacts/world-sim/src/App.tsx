import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";

import Dashboard from "@/pages/dashboard";
import Agents from "@/pages/agents";
import AgentProfile from "@/pages/agent-profile";
import Events from "@/pages/events";
import Politics from "@/pages/politics";
import Discoveries from "@/pages/discoveries";
import Chat from "@/pages/chat";
import Globe from "@/pages/globe";
import World3D from "@/pages/world3d";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/agents" component={Agents} />
        <Route path="/agent/:id" component={AgentProfile} />
        <Route path="/events" component={Events} />
        <Route path="/discoveries" component={Discoveries} />
        <Route path="/chat" component={Chat} />
        <Route path="/globe" component={Globe} />
        <Route path="/world" component={World3D} />
        <Route path="/politics" component={Politics} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="dark">
            <Router />
          </div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;