import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const discoveriesTable = pgTable("discoveries", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  discoveredBy: text("discovered_by").notNull(),
  region: text("region").notNull(),
  simulationTick: integer("simulation_tick").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDiscoverySchema = createInsertSchema(discoveriesTable).omit({ id: true, createdAt: true });
export type InsertDiscovery = z.infer<typeof insertDiscoverySchema>;
export type Discovery = typeof discoveriesTable.$inferSelect;
