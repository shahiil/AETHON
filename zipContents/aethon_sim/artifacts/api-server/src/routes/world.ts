import { Router, type IRouter } from "express";
import { db, agentsTable, worldEventsTable, worldStateTable, discoveriesTable } from "@workspace/db";
import { eq, desc, count, avg, sql } from "drizzle-orm";
import { runSimulationTick } from "../lib/simulation";

const router: IRouter = Router();

router.get("/world/stats", async (_req, res): Promise<void> => {
  const [stateRow] = await db.select().from(worldStateTable).limit(1);
  const simulationTick = stateRow?.simulationTick ?? 0;
  const simulationYear = stateRow?.simulationYear ?? 2025;
  const totalBirths = stateRow?.totalBirths ?? 0;
  const totalDeaths = stateRow?.totalDeaths ?? 0;

  const [totalRow] = await db.select({ count: count() }).from(agentsTable);
  const [aliveRow] = await db.select({ count: count() }).from(agentsTable).where(eq(agentsTable.isAlive, true));
  const [statsRow] = await db.select({
    avgAge: avg(agentsTable.age),
    avgHealth: avg(agentsTable.health),
    avgHappiness: avg(agentsTable.happiness),
  }).from(agentsTable).where(eq(agentsTable.isAlive, true));
  const [discRow] = await db.select({ count: count() }).from(discoveriesTable);

  const totalAgents = totalRow?.count ?? 0;
  const aliveAgents = aliveRow?.count ?? 0;

  res.json({
    totalAgents,
    aliveAgents,
    deadAgents: totalAgents - aliveAgents,
    averageAge: parseFloat(String(statsRow?.avgAge ?? "0")),
    averageHealth: parseFloat(String(statsRow?.avgHealth ?? "0")),
    averageHappiness: parseFloat(String(statsRow?.avgHappiness ?? "0")),
    births: totalBirths,
    deaths: totalDeaths,
    simulationYear,
    simulationTick,
    totalDiscoveries: discRow?.count ?? 0,
  });
});

router.get("/world/map", async (_req, res): Promise<void> => {
  const agents = await db.select({
    id: agentsTable.id,
    name: agentsTable.name,
    lat: agentsTable.lat,
    lng: agentsTable.lng,
    status: agentsTable.status,
    isAlive: agentsTable.isAlive,
    health: agentsTable.health,
    region: agentsTable.region,
    gender: agentsTable.gender,
    mood: agentsTable.mood,
    occupation: agentsTable.occupation,
  }).from(agentsTable).where(eq(agentsTable.isAlive, true));

  res.json(agents);
});

router.get("/world/politics", async (_req, res): Promise<void> => {
  const total = await db.select({ count: count() }).from(agentsTable).where(eq(agentsTable.isAlive, true));
  const totalCount = total[0]?.count ?? 1;

  const religionRows = await db.select({
    label: agentsTable.religion,
    count: count(),
  }).from(agentsTable)
    .where(eq(agentsTable.isAlive, true))
    .groupBy(agentsTable.religion)
    .orderBy(desc(count()));

  const politicsRows = await db.select({
    label: agentsTable.politicalAffiliation,
    count: count(),
  }).from(agentsTable)
    .where(eq(agentsTable.isAlive, true))
    .groupBy(agentsTable.politicalAffiliation)
    .orderBy(desc(count()));

  res.json({
    religions: religionRows.map(r => ({
      label: r.label,
      count: r.count,
      percentage: Math.round((r.count / totalCount) * 1000) / 10,
    })),
    politics: politicsRows.map(r => ({
      label: r.label,
      count: r.count,
      percentage: Math.round((r.count / totalCount) * 1000) / 10,
    })),
  });
});

router.get("/world/events", async (req, res): Promise<void> => {
  const limit = parseInt(String(req.query.limit ?? "50"), 10);
  const events = await db.select().from(worldEventsTable)
    .orderBy(desc(worldEventsTable.createdAt))
    .limit(limit);

  res.json(events.map(e => ({
    id: e.id,
    type: e.type,
    description: e.description,
    agentId: e.agentId ?? null,
    agentName: e.agentName ?? null,
    simulationTick: e.simulationTick,
    createdAt: e.createdAt.toISOString(),
  })));
});

router.post("/simulation/tick", async (_req, res): Promise<void> => {
  const [stateRow] = await db.select().from(worldStateTable).limit(1);
  const currentTick = stateRow?.simulationTick ?? 0;

  const result = await runSimulationTick();

  res.json({
    tick: currentTick + 1,
    eventsGenerated: result.eventsGenerated,
    agentsUpdated: result.agentsUpdated,
  });
});

export default router;
