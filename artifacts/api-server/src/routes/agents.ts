import { Router, type IRouter } from "express";
import { db, agentsTable } from "@workspace/db";
import { eq, and, asc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/agents", async (req, res): Promise<void> => {
  const limit = parseInt(String(req.query.limit ?? "100"), 10);
  const offset = parseInt(String(req.query.offset ?? "0"), 10);
  const aliveParam = req.query.alive;

  let query = db.select().from(agentsTable).$dynamic();

  if (aliveParam === "true") {
    query = query.where(eq(agentsTable.isAlive, true));
  } else if (aliveParam === "false") {
    query = query.where(eq(agentsTable.isAlive, false));
  }

  const agents = await query.orderBy(asc(agentsTable.id)).limit(limit).offset(offset);

  res.json(agents.map(a => ({
    id: a.id,
    name: a.name,
    age: a.age,
    gender: a.gender,
    hunger: a.hunger,
    thirst: a.thirst,
    health: a.health,
    energy: a.energy,
    happiness: a.happiness,
    lat: a.lat,
    lng: a.lng,
    status: a.status,
    occupation: a.occupation,
    religion: a.religion,
    politicalAffiliation: a.politicalAffiliation,
    personality: a.personality,
    isAlive: a.isAlive,
    birthYear: a.birthYear,
    region: a.region,
    partner: a.partner ?? null,
    children: a.children,
    createdAt: a.createdAt.toISOString(),
  })));
});

router.get("/agents/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [agent] = await db.select().from(agentsTable).where(eq(agentsTable.id, id));
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.json({
    id: agent.id,
    name: agent.name,
    age: agent.age,
    gender: agent.gender,
    hunger: agent.hunger,
    thirst: agent.thirst,
    health: agent.health,
    energy: agent.energy,
    happiness: agent.happiness,
    lat: agent.lat,
    lng: agent.lng,
    status: agent.status,
    occupation: agent.occupation,
    religion: agent.religion,
    politicalAffiliation: agent.politicalAffiliation,
    personality: agent.personality,
    isAlive: agent.isAlive,
    birthYear: agent.birthYear,
    region: agent.region,
    partner: agent.partner ?? null,
    children: agent.children,
    createdAt: agent.createdAt.toISOString(),
  });
});

export default router;
