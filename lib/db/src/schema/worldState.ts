import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const worldStateTable = pgTable("world_state", {
  id: serial("id").primaryKey(),
  simulationTick: integer("simulation_tick").notNull().default(0),
  simulationYear: integer("simulation_year").notNull().default(2025),
  totalBirths: integer("total_births").notNull().default(0),
  totalDeaths: integer("total_deaths").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertWorldStateSchema = createInsertSchema(worldStateTable).omit({ id: true, updatedAt: true });
export type InsertWorldState = z.infer<typeof insertWorldStateSchema>;
export type WorldState = typeof worldStateTable.$inferSelect;
