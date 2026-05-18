import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const worldEventsTable = pgTable("world_events", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  agentId: integer("agent_id"),
  agentName: text("agent_name"),
  simulationTick: integer("simulation_tick").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWorldEventSchema = createInsertSchema(worldEventsTable).omit({ id: true, createdAt: true });
export type InsertWorldEvent = z.infer<typeof insertWorldEventSchema>;
export type WorldEvent = typeof worldEventsTable.$inferSelect;
