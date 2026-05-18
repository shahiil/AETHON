import { pgTable, serial, text, real, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const agentsTable = pgTable("agents", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  age: integer("age").notNull().default(0),
  gender: text("gender").notNull(),
  hunger: real("hunger").notNull().default(50),
  thirst: real("thirst").notNull().default(50),
  health: real("health").notNull().default(100),
  energy: real("energy").notNull().default(100),
  happiness: real("happiness").notNull().default(70),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  status: text("status").notNull().default("idle"),
  occupation: text("occupation").notNull(),
  religion: text("religion").notNull(),
  politicalAffiliation: text("political_affiliation").notNull(),
  personality: text("personality").notNull(),
  isAlive: boolean("is_alive").notNull().default(true),
  birthYear: integer("birth_year").notNull().default(2000),
  region: text("region").notNull(),
  partner: text("partner"),
  children: integer("children").notNull().default(0),
  mood: text("mood").notNull().default("neutral"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAgentSchema = createInsertSchema(agentsTable).omit({ id: true, createdAt: true });
export type InsertAgent = z.infer<typeof insertAgentSchema>;
export type Agent = typeof agentsTable.$inferSelect;
