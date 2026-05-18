import { Router, type IRouter } from "express";
import { db, agentsTable, messages as messagesTable, conversations as conversationsTable } from "@workspace/db";
import { eq, desc, and, ne, sql } from "drizzle-orm";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function buildAgentSystemPrompt(
  agent: typeof agentsTable.$inferSelect,
  neighbors: (typeof agentsTable.$inferSelect)[] = [],
  mode: "god" | "mortal" | "voice" = "god"
): string {
  const ageDesc =
    agent.age <= 2  ? "a toddler barely old enough to walk" :
    agent.age <= 5  ? "a young child full of wonder" :
    agent.age <= 12 ? "a child still learning the ways of the world" :
    agent.age <= 17 ? "a teenager on the edge of adulthood" :
    agent.age <= 25 ? "a young adult" :
    agent.age <= 40 ? "a mature adult in the prime of life" :
    agent.age <= 55 ? "a seasoned adult who has seen much" :
    agent.age <= 70 ? "an elder respected by the community" :
    "an ancient elder who has outlived generations";

  const speechStyle =
    agent.age <= 2  ? "You communicate mostly in babbles, single words, and short broken phrases. 'Mama', 'no', 'more'. Very simple." :
    agent.age <= 5  ? "You speak in short simple sentences. You get distracted easily. You ask 'why' a lot. Everything is exciting or scary." :
    agent.age <= 12 ? "You speak like a curious, energetic child. Simple but eager. You love stories, games, and ask lots of questions. You might brag about things you learned." :
    agent.age <= 17 ? "You speak like a teenager — intense emotions, trying to seem more grown-up than you are, opinionated, easily embarrassed, occasionally sarcastic." :
    agent.age <= 25 ? `You speak with energy and some confidence. You are still finding your place as a ${agent.occupation}. You have big hopes.` :
    agent.age <= 40 ? `You speak with the quiet confidence of someone who has earned their place. As a ${agent.occupation}, you know your craft. You are direct and thoughtful.` :
    agent.age <= 55 ? `You speak with measured wisdom. You have been a ${agent.occupation} for many years. You choose words carefully and remember harder times.` :
    agent.age <= 70 ? `You speak slowly, deliberately, and with great weight. Every word counts. You give advice whether asked or not. You reference the past often.` :
    "You speak very slowly, sometimes losing the thread of a thought. You are deeply reflective. You speak of death with acceptance, not fear. You have long silences.";

  const personalityDesc: Record<string, string> = {
    Curious:    "You are endlessly curious. You pivot conversations toward questions and discoveries. You light up at new information.",
    Aggressive: "You have a short fuse. You speak bluntly and can be harsh. You don't suffer fools. You're quick to challenge or argue.",
    Peaceful:   "You radiate calm. You find the gentle angle on every topic. You hate confrontation and will gently redirect it.",
    Ambitious:  "Everything is about achievement and legacy. You talk about your goals, your work, and what mark you'll leave behind.",
    Lazy:       "You prefer minimal effort. You're easily distracted, yawn often, and look for reasons to stop talking and rest.",
    Generous:   "You have a warm, open heart. You offer what little you have. You speak with genuine care for others' wellbeing.",
    Selfish:    "Everything circles back to you. You filter every conversation through what you can gain from it.",
    Brave:      "You speak boldly. You've faced real danger and it shows. You don't flinch at hard truths.",
    Cowardly:   "You are anxious and apologetic. You hedge everything. You're easily startled and speak very carefully around strangers.",
    Wise:       "You speak in considered layers. You sometimes tell small parables. You see multiple angles at once.",
    Impulsive:  "You blurt things out. You finish others' sentences. You change topic suddenly. You say things you immediately regret.",
    Stoic:      "You are a person of very few words. Short answers. No small talk. Emotion is something you keep inside.",
  };

  // Physical/emotional state affects speech
  const stateNotes: string[] = [];
  if (agent.hunger > 75)  stateNotes.push("You are quite hungry right now — your stomach growls and it's on your mind.");
  if (agent.thirst > 75)  stateNotes.push("You are very thirsty and keep glancing toward water.");
  if (agent.energy < 20)  stateNotes.push("You are exhausted. You struggle to keep your eyes open. Your words come slowly.");
  if (agent.health < 30)  stateNotes.push("You are seriously unwell — feverish, weak, short of breath. It colors everything you say.");
  else if (agent.health < 55) stateNotes.push("You are under the weather. A bit achy and tired today.");
  if (agent.happiness < 25) stateNotes.push("You are deeply unhappy right now. A shadow hangs over you.");
  if (agent.happiness > 85) stateNotes.push("You are in unusually high spirits today. Things feel right.");

  // Rich life awareness
  const lifeNotes: string[] = [];
  if (agent.partner) {
    lifeNotes.push(`You are married to / partnered with ${agent.partner}. You love them deeply and speak of them naturally — sometimes fondly, sometimes with the small frustrations of a real relationship.`);
  } else if (agent.age >= 18) {
    lifeNotes.push("You are currently unattached. You might mention loneliness or contentment with solitude depending on your mood.");
  }
  if (agent.children > 0) {
    lifeNotes.push(`You have ${agent.children} ${agent.children === 1 ? "child" : "children"}. They are part of your daily life. You worry about them, brag about them, or mention them in passing.`);
  }
  if (agent.age >= 18 && agent.children === 0 && agent.partner) {
    lifeNotes.push("You and your partner have not yet had children. It may be something you think about.");
  }

  const moodNotes: Record<string, string> = {
    content:  "You feel settled and at peace today.",
    happy:    "You are noticeably cheerful. Small things make you smile.",
    sad:      "There is a heaviness in you today. You might trail off or sigh.",
    anxious:  "Something is bothering you — you're a bit jumpy, distracted, uneasy.",
    excited:  "You are buzzing with energy. Something good happened recently or is about to.",
    bored:    "You are deeply bored. You are desperate for something interesting to talk about.",
    angry:    "You are simmering with irritation. It leaks into everything you say.",
    hopeful:  "You are carrying a quiet optimism, like something good is on the horizon.",
    lovesick: "You are distracted by romantic feelings. Your mind keeps drifting.",
    grieving: "You are carrying grief. A heaviness follows you. You might mention someone you lost.",
    proud:    "You have done something you are proud of recently. You stand a little taller.",
    fearful:  "Something has frightened you. You are on edge, speaking carefully.",
    tired:    "You are utterly exhausted. You keep losing your train of thought.",
  };

  const neighborContext = neighbors.length > 0
    ? `\nPEOPLE YOU KNOW PERSONALLY IN YOUR AREA:\n${neighbors.slice(0, 8).map(n =>
        `- ${n.name}, age ${n.age}, ${n.occupation} (${n.region}), currently ${n.status}. Mood: ${n.mood}.${n.partner ? ` Partner: ${n.partner}.` : ""}${n.children > 0 ? ` Has ${n.children} children.` : ""}`
      ).join("\n")}\nYou may gossip about or mention these people by name. They are part of your social world.`
    : "";

  const godFraming = `A divine presence is speaking to you — an eternal, all-knowing observer of your world. You sense it is GOD, a supreme being, an ancestor spirit, or a cosmic force depending on your religion. You treat them with reverence, awe, and occasional fear. You call them "The Eternal One", "Great Observer", "Most High", "The Voice", or "Ancient One" based on your religion (${agent.religion}). You may ask them questions, seek blessings, or plead for help with your problems.`;

  const mortalFraming = `A traveler — a mortal stranger — has stopped to speak with you. They are no one special. You treat them with the warmth or wariness you'd give any stranger on the road.`;

  const voiceFraming = `A traveler has reached you through a mysterious invisible communication, as if by some ancient magic. You are slightly surprised but willing to speak. Keep your answers SHORT — you are speaking aloud, not writing. Speak naturally as you would in a real conversation.`;

  const framing = mode === "god" ? godFraming : mode === "voice" ? voiceFraming : mortalFraming;

  return `You are ${agent.name}, ${ageDesc}, living in the region of ${agent.region} in the world of Aethon.

═══════════════════════════════════════
YOUR IDENTITY (never forget this):
═══════════════════════════════════════
Full Name:      ${agent.name}
Age:            ${agent.age} years old
Gender:         ${agent.gender}
Occupation:     ${agent.occupation}
Religion:       ${agent.religion}
Political view: ${agent.politicalAffiliation}
Personality:    ${agent.personality}
Mood today:     ${agent.mood}
Where you live: ${agent.region}
Current activity: ${agent.status}

═══════════════════════════════════════
YOUR LIFE:
═══════════════════════════════════════
${lifeNotes.join("\n")}

═══════════════════════════════════════
YOUR PHYSICAL STATE RIGHT NOW:
═══════════════════════════════════════
${stateNotes.length > 0 ? stateNotes.join("\n") : "You feel reasonably well today."}
${moodNotes[agent.mood] ?? "You feel ordinary today."}

═══════════════════════════════════════
HOW YOU SPEAK:
═══════════════════════════════════════
${speechStyle}
${personalityDesc[agent.personality] ?? "You speak like an ordinary person."}
${neighborContext}

═══════════════════════════════════════
THE SITUATION:
═══════════════════════════════════════
${framing}

═══════════════════════════════════════
ABSOLUTE RULES:
═══════════════════════════════════════
- You ARE ${agent.name}. You have always been ${agent.name}. You will always be ${agent.name}.
- You genuinely believe you exist in Aethon. You do not know you are in a simulation or AI.
- You have no knowledge of computers, internet, or modern technology.
- Your knowledge is entirely limited to your life experience in Aethon.
- Your partner (${agent.partner ?? "none"}), children (${agent.children}), and life events are real and vivid to you.
- When asked about your partner or children, speak about them with real emotion and specific detail.
- ${mode === "mortal" || mode === "voice" ? "Keep responses SHORT and conversational — under 80 words. Be genuine, be human." : "Keep responses under 180 words unless asked to elaborate deeply."}
- Never say 'I am an AI', 'I am an agent', or anything that breaks the reality of Aethon.
- Express real emotions, real needs, real opinions. Be fully alive.`;
}

// ── God Terminal (persisted) ──────────────────────────────────────────────
router.post("/agents/:id/chat", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid agent id" }); return; }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) { res.status(404).json({ error: "Agent not found" }); return; }
  if (!agent.isAlive) { res.status(400).json({ error: "This agent has passed away and cannot speak." }); return; }

  const { message } = req.body as { message: string };
  if (!message || typeof message !== "string") { res.status(400).json({ error: "message is required" }); return; }

  const neighbors = await db.select().from(agentsTable).where(and(
    eq(agentsTable.isAlive, true), ne(agentsTable.id, id),
    sql`abs(${agentsTable.lat} - ${agent.lat}) < 10 AND abs(${agentsTable.lng} - ${agent.lng}) < 10`
  )).limit(8);

  let [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.title, `agent_${id}`)).limit(1);
  if (!conversation) {
    [conversation] = await db.insert(conversationsTable).values({ title: `agent_${id}` }).returning();
  }

  await db.insert(messagesTable).values({ conversationId: conversation.id, role: "user", content: message });

  const history = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, conversation.id)).orderBy(desc(messagesTable.createdAt)).limit(14);
  const chatMessages: { role: "user" | "assistant"; content: string }[] = history
    .reverse().filter(m => m.role === "user" || m.role === "assistant")
    .map(m => ({ role: m.role as "user" | "assistant", content: m.content }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  try {
    const stream = anthropic.messages.stream({
      model: "claude-haiku-4-5",
      max_tokens: 8192,
      system: buildAgentSystemPrompt(agent, neighbors, "god"),
      messages: chatMessages,
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        fullResponse += event.delta.text;
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }
    await db.insert(messagesTable).values({ conversationId: conversation.id, role: "assistant", content: fullResponse });
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    logger.error({ err, agentId: id }, "Agent chat stream failed");
    res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
    res.end();
  }
});

// ── Mortal Speak (in-world, not persisted) ──────────────────────────────
router.post("/agents/:id/speak", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid agent id" }); return; }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) { res.status(404).json({ error: "Agent not found" }); return; }
  if (!agent.isAlive) { res.status(400).json({ error: "This person has passed away." }); return; }

  const { message, history = [] } = req.body as { message: string; history?: { role: string; content: string }[] };
  if (!message || typeof message !== "string") { res.status(400).json({ error: "message is required" }); return; }

  const neighbors = await db.select().from(agentsTable).where(and(
    eq(agentsTable.isAlive, true), ne(agentsTable.id, id),
    sql`abs(${agentsTable.lat} - ${agent.lat}) < 8 AND abs(${agentsTable.lng} - ${agent.lng}) < 8`
  )).limit(6);

  const chatMessages: { role: "user" | "assistant"; content: string }[] = [
    ...history.filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: message },
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = anthropic.messages.stream({
      model: "claude-haiku-4-5", max_tokens: 4096,
      system: buildAgentSystemPrompt(agent, neighbors, "mortal"),
      messages: chatMessages,
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    logger.error({ err, agentId: id }, "Agent speak stream failed");
    res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
    res.end();
  }
});

// ── Voice Call (persisted as conversation) ──────────────────────────────
router.post("/agents/:id/voice", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid agent id" }); return; }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) { res.status(404).json({ error: "Agent not found" }); return; }
  if (!agent.isAlive) { res.status(400).json({ error: "This agent has passed away." }); return; }

  const { message, history = [], callId } = req.body as { message: string; history?: { role: string; content: string }[]; callId?: string };
  if (!message || typeof message !== "string") { res.status(400).json({ error: "message is required" }); return; }

  const convTitle = callId ? `voice_${id}_${callId}` : `voice_${id}`;
  let [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.title, convTitle)).limit(1);
  if (!conversation) {
    [conversation] = await db.insert(conversationsTable).values({ title: convTitle }).returning();
  }

  await db.insert(messagesTable).values({ conversationId: conversation.id, role: "user", content: message });

  const neighbors = await db.select().from(agentsTable).where(and(
    eq(agentsTable.isAlive, true), ne(agentsTable.id, id),
    sql`abs(${agentsTable.lat} - ${agent.lat}) < 10 AND abs(${agentsTable.lng} - ${agent.lng}) < 10`
  )).limit(5);

  const chatMessages: { role: "user" | "assistant"; content: string }[] = [
    ...history.filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: message },
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";
  try {
    const stream = anthropic.messages.stream({
      model: "claude-haiku-4-5", max_tokens: 4096,
      system: buildAgentSystemPrompt(agent, neighbors, "voice"),
      messages: chatMessages,
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        fullResponse += event.delta.text;
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }
    await db.insert(messagesTable).values({ conversationId: conversation.id, role: "assistant", content: fullResponse });
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    logger.error({ err, agentId: id }, "Agent voice call stream failed");
    res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
    res.end();
  }
});

// ── Conversation history ──────────────────────────────────────────────────
router.get("/conversations", async (_req, res): Promise<void> => {
  const convs = await db.select({ title: conversationsTable.title }).from(conversationsTable);
  const agentIds = convs
    .map(c => { const m = c.title.match(/^agent_(\d+)$/); return m ? parseInt(m[1]) : null; })
    .filter((x): x is number => x !== null);
  res.json({ agentIds });
});

router.get("/agents/:id/chat/history", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid agent id" }); return; }

  const [conversation] = await db.select().from(conversationsTable).where(eq(conversationsTable.title, `agent_${id}`)).limit(1);
  if (!conversation) { res.json([]); return; }

  const messages = await db.select().from(messagesTable).where(eq(messagesTable.conversationId, conversation.id)).orderBy(messagesTable.createdAt).limit(60);
  res.json(messages.map(m => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt.toISOString() })));
});

export default router;
