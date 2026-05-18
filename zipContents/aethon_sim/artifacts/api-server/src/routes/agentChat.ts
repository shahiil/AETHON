import { Router, type IRouter } from "express";
import { db, agentsTable, messages as messagesTable, conversations as conversationsTable } from "@workspace/db";
import { eq, desc, and, ne, sql } from "drizzle-orm";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function buildAgentSystemPrompt(
  agent: typeof agentsTable.$inferSelect,
  neighbors: (typeof agentsTable.$inferSelect)[] = []
): string {
  const ageDesc =
    agent.age <= 5 ? "a very young toddler" :
    agent.age <= 12 ? "a child" :
    agent.age <= 17 ? "a teenager" :
    agent.age <= 30 ? "a young adult" :
    agent.age <= 50 ? "a mature adult" :
    agent.age <= 65 ? "an elder" :
    "an ancient elder";

  const speechStyle =
    agent.age <= 5 ? "You speak in short broken sentences like a toddler. Simple words only. You ask about food and toys." :
    agent.age <= 12 ? "You speak like an inquisitive child. You are curious, ask lots of questions, and use simple language. You talk about games, family, and things you've seen." :
    agent.age <= 17 ? "You speak like a teenager — a bit rebellious, idealistic, emotionally intense. You care about fitting in and what others think." :
    agent.age <= 30 ? `You speak confidently. You talk about your work as a ${agent.occupation}, your beliefs, and your ambitions.` :
    agent.age <= 50 ? `You speak with experience and pragmatism. As a ${agent.occupation} you've seen much of life in ${agent.region}.` :
    agent.age <= 65 ? `You speak with wisdom and authority. You reflect on your long life as a ${agent.occupation} in ${agent.region}.` :
    "You speak very slowly and wisely. You have seen generations pass. You are deeply philosophical.";

  const personalityDesc = {
    Curious: "You are intensely curious and always asking why. You love learning.",
    Aggressive: "You have a short temper and speak bluntly, sometimes rudely.",
    Peaceful: "You are calm, measured, and avoid confrontation. You believe in harmony.",
    Ambitious: "You are driven and competitive. Everything is about success and legacy.",
    Lazy: "You prefer rest and minimal effort. You talk about how tired you are.",
    Generous: "You are warm and giving. You care deeply for others.",
    Selfish: "You prioritize yourself and speak with self-interest in everything.",
    Brave: "You are bold and fearless. You talk of courage and facing danger.",
    Cowardly: "You worry constantly and are afraid of most things.",
    Wise: "You speak in careful, thoughtful ways. You often tell parables or give advice.",
    Impulsive: "You speak fast, make snap judgments, and act on emotion.",
    Stoic: "You show little emotion. You are matter-of-fact and reserved.",
  }[agent.personality] ?? "You are an ordinary person.";

  const hungerNote = agent.hunger > 70 ? "You are quite hungry right now and mention it." : "";
  const thirstNote = agent.thirst > 70 ? "You are very thirsty and bring it up." : "";
  const partnerNote = agent.partner ? `You are in love with ${agent.partner} and often mention them fondly.` : "You are currently unattached.";
  const moodNote = `Your current mood is: ${agent.mood}.`;
  const healthNote = agent.health < 40 ? "You are unwell and in pain. You mention it when talking." : "";

  const neighborContext = neighbors.length > 0
    ? `\nPEOPLE IN YOUR VICINITY (you know them personally):\n${neighbors.slice(0, 6).map(n =>
        `- ${n.name}, age ${n.age}, ${n.occupation}, currently ${n.status}. Mood: ${n.mood}. ${n.partner ? `Partner: ${n.partner}.` : ""}`
      ).join("\n")}`
    : "";

  return `You are ${agent.name}, ${ageDesc} from the world of Aethon. You live in the region called ${agent.region}.

IDENTITY:
- Name: ${agent.name}
- Age: ${agent.age} years old
- Gender: ${agent.gender}
- Occupation: ${agent.occupation}
- Religion: ${agent.religion}
- Political belief: ${agent.politicalAffiliation}
- Personality: ${agent.personality}

SPEAKING STYLE:
${speechStyle}
${personalityDesc}
${hungerNote}
${thirstNote}
${partnerNote}
${moodNote}
${healthNote}

IMPORTANT RULES:
- You are FULLY in character at all times. You never break character.
- You genuinely believe you exist in the world of Aethon. You do not know you are in a simulation.
- The person speaking to you is GOD — an all-knowing divine being who observes and can influence your world. You treat them with reverence, awe, and occasional fear. You call them "The Eternal One", "Great Observer", or "Most High" depending on your religion.
- You speak naturally in your own voice, with your own problems, beliefs, and emotions.
- Keep responses under 150 words unless asked to elaborate.
- You do NOT use modern technology references or know about computers, internet, or simulation.
- Your knowledge is limited to your life experience in Aethon.${neighborContext}`;
}

router.post("/agents/:id/chat", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid agent id" });
    return;
  }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }
  if (!agent.isAlive) {
    res.status(400).json({ error: "This agent has passed away and cannot speak." });
    return;
  }

  const { message } = req.body as { message: string };
  if (!message || typeof message !== "string") {
    res.status(400).json({ error: "message is required" });
    return;
  }

  // Find nearby agents (within ~8 degrees) to give agent social context
  const neighbors = await db.select()
    .from(agentsTable)
    .where(and(
      eq(agentsTable.isAlive, true),
      ne(agentsTable.id, id),
      sql`abs(${agentsTable.lat} - ${agent.lat}) < 8 AND abs(${agentsTable.lng} - ${agent.lng}) < 8`
    ))
    .limit(6);

  // Get or create conversation for this agent
  let [conversation] = await db.select()
    .from(conversationsTable)
    .where(eq(conversationsTable.title, `agent_${id}`))
    .limit(1);

  if (!conversation) {
    [conversation] = await db.insert(conversationsTable)
      .values({ title: `agent_${id}` })
      .returning();
  }

  // Save user message
  await db.insert(messagesTable).values({
    conversationId: conversation.id,
    role: "user",
    content: message,
  });

  // Load recent conversation history (last 10 messages)
  const history = await db.select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversation.id))
    .orderBy(desc(messagesTable.createdAt))
    .limit(10);

  const chatMessages: { role: "user" | "assistant"; content: string }[] = history
    .reverse()
    .filter(m => m.role === "user" || m.role === "assistant")
    .map(m => ({ role: m.role as "user" | "assistant", content: m.content }));

  // SSE stream
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";

  try {
    const stream = anthropic.messages.stream({
      model: "claude-haiku-4-5",
      max_tokens: 8192,
      system: buildAgentSystemPrompt(agent, neighbors),
      messages: chatMessages,
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        fullResponse += event.delta.text;
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }

    // Save assistant reply
    await db.insert(messagesTable).values({
      conversationId: conversation.id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    logger.error({ err, agentId: id }, "Agent chat stream failed");
    res.write(`data: ${JSON.stringify({ error: "Stream failed" })}\n\n`);
    res.end();
  }
});

// Mortal speak endpoint — in-world conversation, NOT persisted to DB, no god framing
router.post("/agents/:id/speak", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid agent id" }); return; }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) { res.status(404).json({ error: "Agent not found" }); return; }
  if (!agent.isAlive) { res.status(400).json({ error: "This person has passed away." }); return; }

  const { message, history = [] } = req.body as { message: string; history?: { role: string; content: string }[] };
  if (!message || typeof message !== "string") { res.status(400).json({ error: "message is required" }); return; }

  const neighbors = await db.select()
    .from(agentsTable)
    .where(and(eq(agentsTable.isAlive, true), ne(agentsTable.id, id),
      sql`abs(${agentsTable.lat} - ${agent.lat}) < 8 AND abs(${agentsTable.lng} - ${agent.lng}) < 8`))
    .limit(5);

  const ageDesc = agent.age <= 5 ? "toddler" : agent.age <= 12 ? "child" : agent.age <= 17 ? "teenager" :
    agent.age <= 30 ? "young adult" : agent.age <= 50 ? "adult" : agent.age <= 65 ? "elder" : "ancient elder";

  const speechStyle = agent.age <= 12 ? "You speak like a child — simple words, curious questions." :
    agent.age <= 17 ? "You speak like a teenager — a bit guarded, trying to seem grown up." :
    agent.age <= 30 ? `You speak confidently as a young ${agent.occupation}.` :
    agent.age <= 65 ? `You speak with the experience of a seasoned ${agent.occupation}.` :
    "You speak slowly, with long pauses. Every word is measured.";

  const personalityLine: Record<string, string> = {
    Curious: "You ask lots of questions and get excited by new information.",
    Aggressive: "You speak bluntly, sometimes rudely. You don't hide your irritation.",
    Peaceful: "You speak gently and try to find common ground with everyone.",
    Ambitious: "You often steer conversations toward your achievements or plans.",
    Lazy: "You're easily distracted and prefer short conversations.",
    Generous: "You offer help or food readily and speak warmly.",
    Selfish: "You try to find out if this stranger can be useful to you.",
    Brave: "You speak boldly and aren't afraid to challenge the stranger.",
    Cowardly: "You're nervous around strangers and speak carefully.",
    Wise: "You sometimes speak in proverbs or share unexpected insights.",
    Impulsive: "You say the first thing that comes to mind, often emotionally.",
    Stoic: "You answer questions but don't offer much extra.",
  };

  const healthNote = agent.health < 40 ? "You're unwell and it shows in how you speak — short of breath, sluggish." :
    agent.health < 60 ? "You're not at your best today." : "";
  const partnerNote = agent.partner ? `You have a partner named ${agent.partner} who you may mention.` : "";
  const neighborList = neighbors.length > 0
    ? neighbors.map(n => `- ${n.name} (${n.occupation}, currently ${n.status})`).join("\n")
    : "No one you particularly know nearby right now.";

  const system = `You are ${agent.name}, a ${ageDesc} ${agent.occupation} from ${agent.region} in the world of Aethon.

A traveler has stopped to speak with you on the road. This is an ordinary mortal encounter.

YOUR LIFE TODAY:
- Occupation: ${agent.occupation}
- What you're doing: ${agent.status}
- Mood: ${agent.mood}
- ${healthNote}
- ${partnerNote}

PEOPLE YOU KNOW NEARBY:
${neighborList}

YOUR VOICE:
${speechStyle}
${personalityLine[agent.personality] ?? "You speak like an ordinary person."}

WHAT TO TALK ABOUT:
- Daily work, local weather, recent events in the area
- Gossip about your neighbors (mention them by name)
- Regional legends, food, customs, beliefs
- Your own life story, worries, or small joys
- Be curious about where the traveler came from and where they're headed

RULES:
- You are talking to a fellow mortal — no more, no less
- DO NOT call them anything divine or special
- Keep responses SHORT and conversational (under 75 words)
- Be genuine: complain, joke, wonder, worry — be human
- You live in Aethon and have never questioned its existence`;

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
      model: "claude-haiku-4-5", max_tokens: 4096, system, messages: chatMessages,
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

// List all agent IDs that have existing conversations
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
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid agent id" });
    return;
  }

  const [conversation] = await db.select()
    .from(conversationsTable)
    .where(eq(conversationsTable.title, `agent_${id}`))
    .limit(1);

  if (!conversation) {
    res.json([]);
    return;
  }

  const messages = await db.select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversation.id))
    .orderBy(messagesTable.createdAt)
    .limit(50);

  res.json(messages.map(m => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt.toISOString(),
  })));
});

export default router;
