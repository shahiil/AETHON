import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { useListAgents } from "@workspace/api-client-react";
import { Phone, PhoneOff, Mic, MicOff, Search, Volume2 } from "lucide-react";

// Web Speech API type declarations (not all browsers include these in tslib)
interface SpeechRecognitionResult { readonly 0: { readonly transcript: string }; }
interface SpeechRecognitionResultList { readonly length: number; readonly [index: number]: SpeechRecognitionResult; }
interface SpeechRecognitionEventCompat extends Event { readonly results: SpeechRecognitionResultList; }
interface SpeechRecognitionCompat extends EventTarget {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onstart: (() => void) | null; onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventCompat) => void) | null;
  start(): void; stop(): void; abort(): void;
}

type Agent = {
  id: number; name: string; age: number; gender: string;
  occupation: string; mood: string; health: number;
  region: string; partner: string | null; children: number;
  personality: string; isAlive: boolean;
};
type CallMsg = { role: "user" | "agent"; text: string; ts: number };

function getVoiceParams(agent: Agent): { pitch: number; rate: number } {
  let pitch = 1.0, rate = 1.0;

  // Gender
  if (agent.gender === "Female")     { pitch += 0.35; }
  if (agent.gender === "Non-binary") { pitch += 0.12; }

  // Age
  if      (agent.age <= 5)  { pitch += 0.75; rate += 0.05; }
  else if (agent.age <= 12) { pitch += 0.5;  rate += 0.05; }
  else if (agent.age <= 17) { pitch += 0.25; rate += 0.04; }
  else if (agent.age >= 80) { pitch -= 0.32; rate -= 0.25; }
  else if (agent.age >= 65) { pitch -= 0.18; rate -= 0.14; }
  else if (agent.age >= 50) { pitch -= 0.06; rate -= 0.05; }

  // Mood
  if (agent.mood === "excited")                   rate += 0.2;
  if (agent.mood === "happy" || agent.mood === "proud") rate += 0.1;
  if (agent.mood === "sad" || agent.mood === "grieving") { rate -= 0.18; pitch -= 0.06; }
  if (agent.mood === "angry")                     { rate += 0.12; pitch -= 0.04; }
  if (agent.mood === "tired")                     rate -= 0.16;
  if (agent.mood === "anxious" || agent.mood === "fearful") { rate += 0.08; pitch += 0.06; }
  if (agent.mood === "bored")                     rate -= 0.1;

  // Health
  if (agent.health < 30) { rate -= 0.12; pitch -= 0.04; }

  return {
    pitch: Math.max(0.5, Math.min(2.0, pitch)),
    rate:  Math.max(0.5, Math.min(1.6, rate)),
  };
}

// Parse *action* markers: convert to natural speech pauses and return clean text
function processForTTS(rawText: string): { spoken: string; params?: { pitchMod: number; rateMod: number } } {
  let pitchMod = 0, rateMod = 0;

  const spoken = rawText
    .replace(/\*([^*]+)\*/g, (_, action: string) => {
      const a = action.toLowerCase();
      // Map actions to punctuation that creates natural pauses
      if (/sigh|exhale/.test(a))               { rateMod -= 0.05; return "... "; }
      if (/pause|hesitat|waits?/.test(a))       return "... ";
      if (/laugh|chuckl|giggl/.test(a))         { rateMod += 0.05; return ", heh, "; }
      if (/sob|cri|weep/.test(a))               { pitchMod += 0.05; rateMod -= 0.08; return "... "; }
      if (/groan|moan/.test(a))                 return "... ";
      if (/clears? throat|cough/.test(a))       return "mm, ";
      if (/whisper/.test(a))                    { pitchMod -= 0.1; rateMod -= 0.1; return ""; }
      if (/shout|yell|exclaim/.test(a))         { pitchMod += 0.1; rateMod += 0.1; return ""; }
      if (/nervous|fidget/.test(a))             return "um, ";
      if (/smile|grin/.test(a))                 return "";
      if (/frown|grimac/.test(a))               return "";
      if (/nod|shrug/.test(a))                  return "";
      if (/look|glance|stare|gaze/.test(a))     return "";
      return " ";  // strip all other actions silently
    })
    // Remove double spaces and trim
    .replace(/\s{2,}/g, " ")
    .replace(/\.\.\.\s*\.\.\./g, "...")
    .trim();

  return { spoken, params: (pitchMod || rateMod) ? { pitchMod, rateMod } : undefined };
}

// Render text with *action* markers shown as styled stage directions
function renderTextWithActions(text: string): ReactNode {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("*") && part.endsWith("*")) {
      const action = part.slice(1, -1);
      return (
        <em key={i} className="not-italic text-[#00884444] text-[9px] mx-0.5 opacity-70"
            style={{ color: "#008844", fontStyle: "italic" }}>
          [{action}]
        </em>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function pickVoice(agent: Agent): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const en = voices.filter(v => v.lang.startsWith("en"));
  if (!en.length) return voices[0];

  // Prefer local (non-network) voices for lower latency and more natural sound
  const local = en.filter(v => v.localService);
  const pool  = local.length ? local : en;

  if (agent.gender === "Female") {
    return (
      pool.find(v => /samantha|victoria|karen|moira|fiona|zira|hazel|susan|alice|female/i.test(v.name)) ||
      pool.find(v => /woman/i.test(v.name)) ||
      pool[0]
    );
  } else {
    return (
      pool.find(v => /daniel|david|alex|tom|george|lee|fred|ralph|aaron|male/i.test(v.name)) ||
      pool.find(v => /man/i.test(v.name)) ||
      (pool[1] ?? pool[0])
    );
  }
}

function speak(rawText: string, agent: Agent): SpeechSynthesisUtterance {
  window.speechSynthesis.cancel();
  const { spoken, params } = processForTTS(rawText);
  const utt = new SpeechSynthesisUtterance(spoken || rawText.replace(/\*[^*]+\*/g, "").trim());
  const base = getVoiceParams(agent);
  utt.pitch  = Math.max(0.5, Math.min(2.0, base.pitch  + (params?.pitchMod ?? 0)));
  utt.rate   = Math.max(0.5, Math.min(1.6, base.rate   + (params?.rateMod  ?? 0)));
  utt.volume = 1;
  const voice = pickVoice(agent);
  if (voice) utt.voice = voice;
  window.speechSynthesis.speak(utt);
  return utt;
}

const RING_DELAY = 2800;

export default function Voice() {
  const { data: allAgents = [] } = useListAgents({ alive: true, limit: 600 });
  const agents = (allAgents as Agent[]).filter(a => a.isAlive);

  const [search, setSearch]         = useState("");
  const [callAgent, setCallAgent]   = useState<Agent | null>(null);
  const [callState, setCallState]   = useState<"idle" | "ringing" | "connected" | "ended">("idle");
  const [transcript, setTranscript] = useState<CallMsg[]>([]);
  const [listening, setListening]   = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [callTime, setCallTime]     = useState(0);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [synthSupported, setSynthSupported] = useState(true);
  const [callId]                    = useState(() => Date.now().toString());

  const recogRef    = useRef<SpeechRecognitionCompat | null>(null);
  const timerRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringingRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptRef = useRef<CallMsg[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  transcriptRef.current = transcript;

  useEffect(() => {
    const SpeechRec = (window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) setVoiceSupported(false);
    if (!window.speechSynthesis) setSynthSupported(false);
    // Pre-load voices
    window.speechSynthesis?.getVoices();
    window.speechSynthesis?.addEventListener?.("voiceschanged", () => {});
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  // Call timer
  useEffect(() => {
    if (callState === "connected") {
      setCallTime(0);
      timerRef.current = setInterval(() => setCallTime(t => t + 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [callState]);

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const agentRespond = useCallback(async (userText: string, agent: Agent) => {
    setAgentSpeaking(true);
    const history = transcriptRef.current.map(m => ({ role: m.role === "user" ? "user" : "assistant" as "user" | "assistant", content: m.text }));
    try {
      const resp = await fetch(`/api/agents/${agent.id}/voice`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText, history, callId }),
      });
      const reader = resp.body?.getReader();
      if (!reader) throw new Error("no reader");
      const dec = new TextDecoder(); let buf = "", fullText = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const p = JSON.parse(line.slice(6));
            if (p.content) fullText += p.content;
            if (p.done) {
              setTranscript(prev => [...prev, { role: "agent", text: fullText, ts: Date.now() }]);
              if (synthSupported) {
                const utt = speak(fullText, agent);
                utt.onend = () => setAgentSpeaking(false);
                utt.onerror = () => setAgentSpeaking(false);
              } else setAgentSpeaking(false);
            }
          } catch { /* skip */ }
        }
      }
    } catch { setAgentSpeaking(false); }
  }, [callId, synthSupported]);

  const startListening = useCallback(() => {
    if (!voiceSupported || listening || agentSpeaking) return;
    const SpeechRec = (window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new (SpeechRec as new () => SpeechRecognitionCompat)();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend   = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e: SpeechRecognitionEventCompat) => {
      const text = e.results[0][0].transcript.trim();
      if (!text || !callAgent) return;
      setTranscript(prev => [...prev, { role: "user", text, ts: Date.now() }]);
      agentRespond(text, callAgent);
    };
    rec.start();
    recogRef.current = rec;
  }, [voiceSupported, listening, agentSpeaking, callAgent, agentRespond]);

  const initiateCall = (agent: Agent) => {
    setCallAgent(agent);
    setCallState("ringing");
    setTranscript([]);
    setCallTime(0);
    window.speechSynthesis?.cancel();

    ringingRef.current = setTimeout(async () => {
      setCallState("connected");
      // Agent answers with a greeting
      const greeting = `${agent.name.split(" ")[0]} speaking.`;
      setTranscript([{ role: "agent", text: greeting, ts: Date.now() }]);
      if (synthSupported) {
        const utt = speak(greeting, agent);
        utt.onend = () => setAgentSpeaking(false);
      }
      // Then agent says something based on their mood/state
      await agentRespond("Hello, who is this? How did you reach me?", agent);
    }, RING_DELAY);
  };

  const endCall = () => {
    ringingRef.current && clearTimeout(ringingRef.current);
    recogRef.current?.stop();
    window.speechSynthesis?.cancel();
    setListening(false);
    setAgentSpeaking(false);
    setCallState("ended");
    setTimeout(() => { setCallState("idle"); setCallAgent(null); }, 2000);
  };

  const filtered = agents.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.occupation.toLowerCase().includes(search.toLowerCase()) ||
    a.region.toLowerCase().includes(search.toLowerCase())
  );

  const moodColor = (m: string) => ({
    happy:"text-[#00ff44]", excited:"text-[#00ff44]", content:"text-[#00cc33]",
    proud:"text-[#00cc33]", sad:"text-[#00aa22]", grieving:"text-[#008811]",
    angry:"text-[#ff4444]", anxious:"text-[#ffaa00]", tired:"text-[#006611]",
  }[m] ?? "text-[#00aa33]");

  return (
    <div className="h-full flex flex-col md:flex-row gap-3 md:gap-4 font-mono" style={{ maxHeight: "calc(100vh - 57px - 24px)", overflow: "hidden" }}>

      {/* Agent list */}
      <div className={`${callState !== "idle" && callAgent ? "hidden md:flex" : "flex"} flex-col border border-border bg-card md:w-72 flex-shrink-0 overflow-hidden`}>
        <div className="p-3 border-b border-border">
          <div className="text-xs text-primary font-bold tracking-widest mb-2">VOICE_CALL // SELECT AGENT</div>
          <div className="flex items-center gap-2 border border-border px-2 py-1.5 bg-background">
            <Search size={12} className="text-muted-foreground" />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="search agents..."
              className="flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/50"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.slice(0, 120).map(agent => (
            <button key={agent.id}
              onClick={() => callState === "idle" && initiateCall(agent)}
              disabled={callState !== "idle"}
              className="w-full text-left px-3 py-2.5 border-b border-border/40 hover:bg-primary/5 transition-colors group disabled:opacity-50"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-primary truncate">{agent.name}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{agent.occupation} · age {agent.age} · {agent.gender}</div>
                  <div className={`text-[10px] ${moodColor(agent.mood)}`}>{agent.mood} · {agent.region.split(" ")[0]}</div>
                </div>
                <div className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="border border-primary/40 p-1">
                    <Phone size={10} className="text-primary" />
                  </div>
                </div>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="p-4 text-center text-xs text-muted-foreground">NO AGENTS FOUND</div>
          )}
        </div>
      </div>

      {/* Call screen */}
      <div className="flex-1 border border-border bg-card flex flex-col overflow-hidden">

        {callState === "idle" && !callAgent && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="border border-border p-8 max-w-sm w-full space-y-4">
              <div className="text-primary text-4xl opacity-20">
                <Phone className="mx-auto" size={48} />
              </div>
              <div className="text-primary font-bold tracking-widest text-sm">VOICE_CALL SYSTEM</div>
              <div className="text-xs text-muted-foreground leading-relaxed">
                Select an agent from the list to initiate a voice call. They will answer in their own voice, modulated by their age, gender, and emotional state.
              </div>
              {!voiceSupported && (
                <div className="text-xs text-yellow-500/80 border border-yellow-500/30 p-2">
                  ⚠ Speech recognition not supported in this browser. Use Chrome for full voice input.
                </div>
              )}
              {!synthSupported && (
                <div className="text-xs text-yellow-500/80 border border-yellow-500/30 p-2">
                  ⚠ Speech synthesis not supported. Agent responses will be text only.
                </div>
              )}
              <div className="text-[10px] text-muted-foreground/50">
                Voice is modulated by gender, age, mood, and health.
              </div>
            </div>
          </div>
        )}

        {callState === "ended" && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="text-primary/40 text-3xl">✕</div>
              <div className="text-primary font-bold tracking-widest text-sm">CALL ENDED</div>
              <div className="text-xs text-muted-foreground">This conversation has been saved to {callAgent?.name}&apos;s memory.</div>
            </div>
          </div>
        )}

        {(callState === "ringing" || callState === "connected") && callAgent && (
          <>
            {/* Agent info bar */}
            <div className="border-b border-border p-4 bg-[#000a00]">
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div className="relative flex-shrink-0">
                  <div className="w-14 h-14 border border-[#00ff44]/40 bg-[#001200] flex items-center justify-center relative overflow-hidden">
                    {/* Stick figure */}
                    <svg width="32" height="40" viewBox="0 0 32 40" className="text-[#00ff44]">
                      <circle cx="16" cy="7" r="5" stroke="currentColor" strokeWidth="1.5" fill="none" />
                      <line x1="16" y1="12" x2="16" y2="26" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="6" y1="17" x2="26" y2="17" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="16" y1="26" x2="9" y2="38" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="16" y1="26" x2="23" y2="38" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                    {agentSpeaking && (
                      <div className="absolute inset-0 border border-[#00ff44]/60 animate-ping" />
                    )}
                  </div>
                  {callState === "connected" && (
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#00ff44] rounded-full border-2 border-black" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-primary font-bold text-base tracking-wider">{callAgent.name.toUpperCase()}</div>
                  <div className="text-xs text-muted-foreground">{callAgent.occupation} · Age {callAgent.age} · {callAgent.gender}</div>
                  <div className="text-xs text-muted-foreground">{callAgent.region} · {callAgent.mood}</div>
                  {callAgent.partner && <div className="text-xs text-[#00aa33]/70">♥ {callAgent.partner}</div>}
                </div>

                <div className="text-right flex-shrink-0">
                  {callState === "ringing" && (
                    <div className="text-xs text-[#00ff44] animate-pulse font-bold tracking-widest">RINGING...</div>
                  )}
                  {callState === "connected" && (
                    <div className="text-xs text-[#00ff44] font-mono">{formatTime(callTime)}</div>
                  )}
                  <div className="flex items-center gap-1 mt-1 justify-end">
                    <Volume2 size={10} className="text-muted-foreground" />
                    <div className="text-[10px] text-muted-foreground">
                      p:{getVoiceParams(callAgent).pitch.toFixed(1)} r:{getVoiceParams(callAgent).rate.toFixed(1)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Ringing animation */}
              {callState === "ringing" && (
                <div className="mt-4 flex items-center justify-center gap-3">
                  {[0, 1, 2, 3, 4].map(i => (
                    <div key={i} className="w-2 h-2 bg-[#00ff44] rounded-full"
                         style={{ animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                  ))}
                  <style>{`@keyframes pulse{0%,100%{opacity:.2;transform:scale(.8)}50%{opacity:1;transform:scale(1.3)}}`}</style>
                </div>
              )}
            </div>

            {/* Transcript */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {callState === "ringing" && (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center space-y-3">
                    <div className="relative w-20 h-20 mx-auto">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="absolute inset-0 border-2 border-[#00ff44] rounded-full"
                             style={{ animation: `ping 1.8s ease-out ${i * 0.6}s infinite`, opacity: 0 }} />
                      ))}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Phone size={28} className="text-[#00ff44]" />
                      </div>
                      <style>{`@keyframes ping{0%{transform:scale(0.5);opacity:.8}100%{transform:scale(2);opacity:0}}`}</style>
                    </div>
                    <div className="text-xs text-[#00ff44] tracking-widest animate-pulse">CONNECTING...</div>
                  </div>
                </div>
              )}

              {callState === "connected" && transcript.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] px-3 py-2 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#001800] border border-[#00ff44]/40 text-[#00ff44]"
                      : "bg-[#000a00] border border-[#003300] text-[#00cc33]"
                  }`}>
                    <div className="text-[10px] text-muted-foreground mb-1">
                      {m.role === "user" ? "YOU" : callAgent.name.split(" ")[0].toUpperCase()}
                    </div>
                    {m.role === "agent" ? renderTextWithActions(m.text) : m.text}
                  </div>
                </div>
              ))}

              {agentSpeaking && callState === "connected" && (
                <div className="flex justify-start">
                  <div className="bg-[#000a00] border border-[#003300] px-3 py-2 text-xs">
                    <div className="text-[10px] text-muted-foreground mb-1">{callAgent.name.split(" ")[0].toUpperCase()}</div>
                    <span className="animate-pulse text-[#00cc33]">▋▋▋</span>
                  </div>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {/* Controls */}
            {callState === "connected" && (
              <div className="border-t border-border p-4 bg-[#000800]">
                <div className="flex items-center justify-center gap-6">
                  {/* Mic toggle */}
                  <button
                    onClick={startListening}
                    disabled={listening || agentSpeaking || !voiceSupported}
                    className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all ${
                      listening
                        ? "bg-[#00ff44]/20 border-[#00ff44] text-[#00ff44] animate-pulse"
                        : agentSpeaking
                        ? "border-border text-muted-foreground opacity-40"
                        : "border-[#00ff44]/50 text-[#00ff44]/70 hover:bg-[#00ff44]/10 hover:border-[#00ff44]"
                    }`}
                    title={voiceSupported ? (listening ? "Listening..." : "Press to speak") : "Voice input not supported"}
                  >
                    {listening ? <Mic size={22} /> : <MicOff size={22} />}
                  </button>

                  {/* End call */}
                  <button onClick={endCall}
                    className="w-16 h-16 rounded-full bg-red-900/40 border-2 border-red-500/60 text-red-400 hover:bg-red-900/60 hover:border-red-500 flex items-center justify-center transition-all">
                    <PhoneOff size={24} />
                  </button>
                </div>
                <div className="text-center mt-2 text-[10px] text-muted-foreground/50">
                  {!voiceSupported
                    ? "Chrome required for voice input"
                    : listening
                    ? "LISTENING — speak now"
                    : agentSpeaking
                    ? `${callAgent.name.split(" ")[0]} is speaking...`
                    : "Press MIC to speak"}
                </div>
              </div>
            )}

            {callState === "ringing" && (
              <div className="border-t border-border p-4 bg-[#000800] flex justify-center">
                <button onClick={endCall}
                  className="px-8 py-3 border border-red-500/60 text-red-400 hover:bg-red-900/20 transition-all font-bold tracking-widest text-sm flex items-center gap-2">
                  <PhoneOff size={16} />
                  DECLINE
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
