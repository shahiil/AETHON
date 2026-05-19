import app from "./app";
import { logger } from "./lib/logger";
import { seedAgents, seedWorldState, runSimulationTick, initWorldNames } from "./lib/simulation";
import { db, agentsTable } from "@workspace/db";
import { count, eq } from "drizzle-orm";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function initialize() {
  await seedWorldState();
  await initWorldNames();

  const [aliveRow] = await db.select({ count: count() }).from(agentsTable).where(eq(agentsTable.isAlive, true));
  const aliveCount = aliveRow?.count ?? 0;
  if (aliveCount === 0) {
    logger.info("No alive agents found, seeding fresh population of 300...");
    await seedAgents(300);
  } else {
    logger.info({ alive: aliveCount }, "Agents alive, simulation continues");
  }

  // Simulation tick every ~667ms (1.5× real-time)
  setInterval(async () => {
    try {
      await runSimulationTick();
    } catch (err) {
      logger.error({ err }, "Simulation tick failed");
    }
  }, 667);

  logger.info("Simulation running — 1.5 ticks per second");
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  initialize().catch(err => {
    logger.error({ err }, "Initialization failed");
  });
});
