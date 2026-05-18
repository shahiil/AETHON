import { Router, type IRouter } from "express";
import { db, worldConfigTable, discoveriesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router: IRouter = Router();

const REGION_NATIVE_NAMES: Record<string, { nativeName: string; description: string }> = {
  "North America":     { nativeName: "Vorundal", description: "Land of the Morning Wind" },
  "South America":     { nativeName: "Kayamara", description: "The Verdant Heartlands" },
  "Western Europe":    { nativeName: "Sylveth", description: "The Old Stone Realm" },
  "Eastern Europe":    { nativeName: "Dravoss", description: "Plains of the Long Winter" },
  "Middle East":       { nativeName: "Kessahar", description: "The Burning Threshold" },
  "Sub-Saharan Africa":{ nativeName: "Umbara", description: "The Great Warm Basin" },
  "North Africa":      { nativeName: "Soleth", description: "Where the Sun was Born" },
  "South Asia":        { nativeName: "Indavar", description: "The River Cradle" },
  "East Asia":         { nativeName: "Zhenori", description: "Land of the Rising Depths" },
  "Southeast Asia":    { nativeName: "Seluna", description: "The Scattered Pearl Islands" },
  "Oceania":           { nativeName: "Thalvur", description: "The Distant Blue Reaches" },
  "Central Asia":      { nativeName: "Kordaan", description: "The Steppes of Silence" },
  "Siberia":           { nativeName: "Rimthar", description: "The Frozen White" },
  "Caribbean":         { nativeName: "Vhalossa", description: "Sea-Kissed Isles" },
  "Scandinavia":       { nativeName: "Nordveld", description: "Crown of the World" },
};

router.get("/world/names", async (_req, res): Promise<void> => {
  const [worldNameConfig] = await db.select()
    .from(worldConfigTable)
    .where(eq(worldConfigTable.key, "world_name"))
    .limit(1);

  const worldName = worldNameConfig?.value ?? "Aethon";

  const regions = Object.entries(REGION_NATIVE_NAMES).map(([key, val]) => ({
    key,
    nativeName: val.nativeName,
    description: val.description,
  }));

  res.json({ worldName, regions });
});

router.get("/world/discoveries", async (req, res): Promise<void> => {
  const limit = parseInt(String(req.query.limit ?? "50"), 10);
  const discoveries = await db.select()
    .from(discoveriesTable)
    .orderBy(desc(discoveriesTable.createdAt))
    .limit(limit);

  res.json(discoveries.map(d => ({
    id: d.id,
    title: d.title,
    description: d.description,
    category: d.category,
    discoveredBy: d.discoveredBy,
    region: d.region,
    simulationTick: d.simulationTick,
    createdAt: d.createdAt.toISOString(),
  })));
});

export default router;
